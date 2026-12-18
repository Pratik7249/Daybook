'use client';
import {useEffect} from 'react';
import {initializeApp,getApps,getApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut,signInWithEmailAndPassword,sendPasswordResetEmail,EmailAuthProvider,linkWithCredential,sendEmailVerification} from 'firebase/auth';
import {getFirestore,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp,collection,query,orderBy,limit} from 'firebase/firestore';
import {validatePayload,nextRevision} from '../lib/snapshot.mjs';
import {PORTFOLIO_LIMIT,normalizePortfolioSnapshot} from '../lib/portfolio.mjs';
const ownerAlias=process.env.NEXT_PUBLIC_DAYBOOK_USER_ID||'';
const ownerEmail=process.env.NEXT_PUBLIC_DAYBOOK_LOGIN_EMAIL||'';
const resolveLogin=(value)=>{const id=value.trim();if(id.includes('@'))return id;if(ownerAlias&&ownerEmail&&id.toLowerCase()===ownerAlias.toLowerCase())return ownerEmail;throw Error('Enter your email or configured user ID.')};
const config={apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID};
export default function CloudConnection(){
 useEffect(()=>{
  let stopAuth,stopSnapshot,stopPortfolio,portfolioGeneration=0,timer,reference=null,rev=0,dirty=false,busy=false,blocked=false,disposed=false,session=0,localCopy=null,bridge,auth,db,seenPayload=null,started=false;
  const el=id=>document.getElementById(id), status=t=>{if(el('cloud-status'))el('cloud-status').textContent=t};
  const show=(id,visible)=>{const e=el(id);if(e)e.hidden=!visible};
  // Keep navigation, theme and account actions reachable during cloud recovery.
  // Only data editing/capture is disabled until an authorized snapshot is loaded.
  let recovery=null, locked=false;
  function lock(value){locked=value;for(const selector of ['#view','.workspace','.searchbtn','.topright > button','#detail','.sidefoot > .textbtn'])for(const target of document.querySelectorAll(selector))target.inert=value;}
  function guardShortcut(e){if(locked&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopImmediatePropagation();}}
  function recoveryPanel(kind,message,user){
   if(!recovery){recovery=document.createElement('section');recovery.className='db-cloud-recovery';recovery.setAttribute('aria-live','polite');el('view').before(recovery);}
   recovery.replaceChildren();recovery.hidden=!kind;if(!kind)return;
   const title=document.createElement('strong');title.textContent=kind==='loading'?'Opening your private workspace…':'Cloud workspace unavailable';
   const description=document.createElement('p');description.textContent=message;
   const actions=document.createElement('div');actions.className='db-cloud-recovery-actions';
   const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b);return b;};
   if(kind==='error'){
    button('Retry cloud connection',async()=>{const current=auth.currentUser;if(!current)return;recoveryPanel('loading','Refreshing your account and reconnecting…',current);try{await current.reload();await current.getIdToken(true);if(auth.currentUser?.uid===current.uid)await onUser(auth.currentUser);}catch(e){if(auth.currentUser?.uid===current.uid)recoveryPanel('error','Retry failed: '+(e.code||e.message),current);}});
    if(user&&!user.emailVerified)button('Send verification email',async e=>{const b=e.currentTarget;b.disabled=true;try{await sendEmailVerification(user);description.textContent='Verification email sent. Open the link, then click Retry cloud connection.';}catch(err){description.textContent='Verification email failed: '+(err.code||err.message);}finally{b.disabled=false;}});
   }
   button('Sign out',()=>el('cloud-logout')?.click());recovery.append(title,description,actions);
  }
  async function initialRead(ref){let timeout;try{return await Promise.race([getDocFromServer(ref),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Object.assign(Error('Cloud connection timed out'),{code:'deadline-exceeded'})),12000);})]);}finally{clearTimeout(timeout);}}
  function cloudError(e,user){if(!user.emailVerified)return 'Your email is not verified. Verify your email, then retry. Your Firestore data is still protected.';if(e.code==='permission-denied')return 'Firestore denied access. Check that the published rules contain your exact signed-in Google email ('+(user.email||'unknown')+'). Then retry.';return 'Cloud load failed: '+(e.code||e.message)+'. Check your connection and Firebase configuration, then retry.';}

  function controls(logged){show('cloud-login',!logged);show('cloud-sync',logged);show('cloud-reload',logged);show('cloud-logout',logged);show('cloud-password',logged);}
  function noteChange(){dirty=true;status('Changes pending · cloud sync queued');clearTimeout(timer);timer=setTimeout(flush,1200)}
  function publishPortfolio(status, leads=[], extra={}){bridge?.setPortfolio?.({status,leads,...extra});}
  function detachPortfolio(){portfolioGeneration++;stopPortfolio?.();stopPortfolio=null;publishPortfolio('signed-out');}
  function connectPortfolio(){
   if(disposed||!reference||!auth.currentUser||window.daybookCloud?.account!==auth.currentUser.uid)return;
   stopPortfolio?.();stopPortfolio=null;
   const generation=session,attempt=++portfolioGeneration,uid=auth.currentUser.uid;
   const current=()=>!disposed&&generation===session&&attempt===portfolioGeneration&&auth.currentUser?.uid===uid;
   publishPortfolio('loading');
   try{
    const inbox=query(collection(db,'portfolio_leads'),orderBy('createdAt','desc'),limit(PORTFOLIO_LIMIT));
    stopPortfolio=onSnapshot(inbox,{includeMetadataChanges:true},snapshot=>{
     if(!current())return;
     // No cached PII is rendered, even during reconnect or account transitions.
     if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){publishPortfolio('waiting');return;}
     publishPortfolio('live',normalizePortfolioSnapshot(snapshot),{limited:snapshot.size===PORTFOLIO_LIMIT});
    },e=>{if(current())publishPortfolio(e.code==='permission-denied'?'denied':'error',[],{code:e.code||'unavailable'});});
   }catch(e){if(current())publishPortfolio('error',[],{code:e.code||'unavailable'});}
  }
  function detach(){detachPortfolio();clearTimeout(timer);stopSnapshot?.();stopSnapshot=null;reference=null;rev=0;dirty=false;busy=false;blocked=false;seenPayload=null;window.daybookCloud={active:false};}
  function apply(snapshot){const payload=snapshot.exists()?snapshot.data().payload:bridge.empty();validatePayload(payload);bridge.replace(payload);rev=snapshot.exists()?snapshot.data().revision:0;seenPayload=payload;dirty=false;blocked=false;status(snapshot.exists()?'Cloud synced · revision '+rev:'Private workspace ready · empty');}
  async function flush(){
   clearTimeout(timer);if(!reference||busy||blocked||!dirty)return;
   const generation=session,ref=reference,expected=rev;busy=true;let payload;
   try{payload=validatePayload(bridge.snapshot());if(payload===seenPayload){dirty=false;status('Cloud synced · revision '+rev);return}status('Syncing…');
    const n=await runTransaction(db,async tx=>{const current=await tx.get(ref),actual=current.exists()?current.data().revision:0;const next=nextRevision(expected,actual);tx.set(ref,{payload,revision:next,updatedAt:serverTimestamp()});return next});
    if(disposed||generation!==session)return;rev=n;seenPayload=payload;dirty=bridge.snapshot()!==payload;status(dirty?'Changes pending':'Cloud synced · revision '+rev);
   }catch(e){if(!disposed&&generation===session){dirty=true;blocked=e.message?.startsWith('Cloud version changed');status(blocked?'Conflict: export local data, then load cloud copy.':'Sync failed: '+(e.code||e.message)+' · Retry Sync now.');}}
   finally{if(generation===session){busy=false;if(dirty&&!blocked&&payload===seenPayload)timer=setTimeout(flush,1200);else if(dirty&&!blocked&&seenPayload&&rev>expected)timer=setTimeout(flush,1200)}}
  }
  async function loadCloud(){if(!reference||busy)return;if(dirty&&!confirm('Discard unsynced changes in this tab? Export your data first if needed.'))return;const generation=session,ref=reference;clearTimeout(timer);busy=true;try{const snapshot=await getDocFromServer(ref);if(generation===session&&!disposed)apply(snapshot)}catch(e){status('Cloud load failed: '+(e.code||e.message))}finally{if(generation===session)busy=false}}
  async function onUser(user){const generation=++session;detach();if(disposed)return;if(!user){lock(false);recoveryPanel(null);if(localCopy!==null){bridge.replace(localCopy);localCopy=null}controls(false);status('Local preview · sign in to sync');return}
   localCopy??=bridge.snapshot();publishPortfolio('loading');window.daybookCloud={active:true,loading:true,account:user.uid,changed:()=>{}};bridge.replace(bridge.empty());controls(true);show('cloud-sync',false);show('cloud-reload',false);lock(true);recoveryPanel('loading','Connecting to Firestore. Navigation remains available while your records load.',user);status('Loading private workspace…');
   const ref=doc(db,'daybookUsers',user.uid,'snapshots','main');try{const snapshot=await initialRead(ref);if(disposed||generation!==session)return;apply(snapshot);reference=ref;lock(false);recoveryPanel(null);show('cloud-sync',true);show('cloud-reload',true);window.daybookCloud={active:true,account:user.uid,changed:noteChange,canImport:()=>!!reference&&!blocked&&!locked};
    connectPortfolio();
    stopSnapshot=onSnapshot(ref,{includeMetadataChanges:true},s=>{if(disposed||generation!==session||s.metadata.hasPendingWrites||s.metadata.fromCache||busy)return;const n=s.exists()?s.data().revision:0;if(n===rev)return;if(dirty||bridge.editing()){blocked=true;status(dirty?'Cloud changed: export local data, then load cloud copy.':'New cloud version available · Load cloud copy');return}try{apply(s)}catch(e){status('Cloud data could not be loaded.')}} ,e=>status('Cloud listener: '+e.code));
   }catch(e){if(!disposed&&generation===session){lock(true);recoveryPanel('error',cloudError(e,user),user);status('Cloud unavailable · '+(e.code||e.message));publishPortfolio('workspace-error');show('cloud-sync',false);show('cloud-reload',false)}}
  }
  function unload(e){if(dirty||busy){e.preventDefault();e.returnValue=''}}
  function start(){if(started||disposed||!window.daybookBridge)return;started=true;bridge=window.daybookBridge;
   if(!Object.values(config).every(Boolean)){status('Local preview · Firebase not configured');publishPortfolio('unconfigured');return}
   try{const app=getApps().length?getApp():initializeApp(config);auth=getAuth(app);db=getFirestore(app);controls(false);status('Connecting…');window.daybookPortfolioRetry=connectPortfolio;
    const authMessage=t=>{if(el('db-auth-message'))el('db-auth-message').textContent=t};
    const authBusy=v=>{for(const b of el('db-auth-dialog').querySelectorAll('button,input'))if(b.dataset.close!=='true')b.disabled=v};
    const failure=e=>e.code==='auth/requires-recent-login'?'Sign out and sign in again with Google before setting a password.':e.code==='auth/provider-already-linked'?'A password is already linked. Use Forgot password to reset it.':e.code==='auth/operation-not-allowed'?'Enable Email/Password in Firebase Authentication.':e.code==='auth/weak-password'?'Choose a stronger password.':e.code==='auth/too-many-requests'?'Too many attempts. Try again later.':e.code?'Authentication failed. Check your credentials and Firebase configuration.':e.message;
    el('cloud-login').onclick=()=>window.daybookAuthDialog('login');
    el('cloud-password').onclick=()=>window.daybookAuthDialog('link');
    window.daybookAuthAction=async(action,id,password)=>{authBusy(true);authMessage('Please wait…');try{
      if(action==='google')await signInWithPopup(auth,new GoogleAuthProvider());
      else if(action==='login')await signInWithEmailAndPassword(auth,resolveLogin(id),password);
      else if(action==='reset'){await sendPasswordResetEmail(auth,resolveLogin(id));authMessage('If the account is eligible, a password reset email will arrive.');return;}
      else if(action==='link'){const user=auth.currentUser;if(!user?.email||!user.emailVerified)throw Error('Sign in with your verified Google account first.');if(password.length<6)throw Error('Use at least 6 characters.');await linkWithCredential(user,EmailAuthProvider.credential(user.email,password));await user.getIdToken(true);status('Password linked to your existing account.');}
      else return;
      el('db-auth-form').reset();el('db-auth-dialog').close();
    }catch(e){authMessage(failure(e))}finally{authBusy(false)}};
    el('cloud-sync').onclick=()=>{if(blocked){status('Load the cloud copy to resolve the conflict. Export first.');return}if(!dirty){status('No pending changes · revision '+rev);return}flush()};
    el('cloud-reload').onclick=loadCloud;
    el('cloud-logout').onclick=async()=>{if(busy){status('Sync is in progress; try sign-out again after it completes.');return}if(dirty&&!confirm('Sign out and discard unsynced changes? Export your data first.'))return;try{await signOut(auth)}catch(e){status('Sign-out failed: '+(e.code||e.message))}};
    stopAuth=onAuthStateChanged(auth,onUser,e=>status('Authentication error: '+e.code));window.addEventListener('beforeunload',unload);document.addEventListener('keydown',guardShortcut,true);
   }catch(e){status('Firebase initialization failed: '+e.message)}
  }
  window.addEventListener('daybook:ready',start);start();return()=>{disposed=true;session++;detach();stopAuth?.();delete window.daybookPortfolioRetry;window.removeEventListener('daybook:ready',start);window.removeEventListener('beforeunload',unload);document.removeEventListener('keydown',guardShortcut,true);recovery?.remove();lock(false)};
 },[]);return null;
}
