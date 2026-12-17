(() => {
  if (window.daybookPwa) return;
  window.daybookPwa = true;
  let promptEvent = null, registration = null, ready = false, updateRequested = false;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const $ = id => document.getElementById(id);
  const button = document.createElement('button');
  button.type='button'; button.id='db-pwa-open'; button.className='db-pwa-open';
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M12 6v9m-4-4 4 4 4-4M9 18h6"/></svg><span>Install Daybook</span>';
  const footer=document.querySelector('.sidefoot'); if(!footer)return;footer.prepend(button);
  const dialog=document.createElement('dialog');dialog.id='db-pwa-dialog';dialog.className='modal db-pwa-dialog';
  dialog.setAttribute('aria-labelledby','db-pwa-title');
  dialog.innerHTML=`<div class="db-dialog-head"><div class="db-pwa-brand"><img src="/icons/daybook-192.png" width="48" height="48" alt=""><div><h2 id="db-pwa-title">Daybook on your devices</h2><p class="muted">Open it directly from your home screen or desktop.</p></div></div><button type="button" id="db-pwa-close" aria-label="Close">×</button></div><div class="db-pwa-state"><span id="db-pwa-network"></span><span id="db-pwa-cache"></span></div><p id="db-pwa-help" class="db-pwa-help"></p><div class="db-pwa-guide"><b>Android / Chrome or Edge</b><p>Browser menu → Install app or Add to Home screen.</p><b>iPhone / iPad</b><p>Safari → Share → Add to Home Screen → Add.</p><b>Windows / Mac</b><p>Chrome or Edge → Install app from the address bar or browser menu.</p></div><p class="small muted">The app shell can open offline after a successful production load. Private cloud records still require a connection. Closed-app reminders are not enabled yet.</p><div class="actions"><button type="button" id="db-pwa-update" hidden>Apply app update</button><button type="button" class="primary" id="db-pwa-install" hidden>Install app</button></div>`;
  document.body.append(dialog);
  function paint(){
    const installed=standalone();button.querySelector('span').textContent=registration?.waiting?'App update available':installed?'App & connection':'Install Daybook';
    $('db-pwa-network').textContent=navigator.onLine?'Online':'Offline';
    $('db-pwa-cache').textContent=ready?'App shell ready offline':'Offline shell not ready';
    $('db-pwa-install').hidden=installed||!promptEvent;
    $('db-pwa-update').hidden=!registration?.waiting;
    $('db-pwa-help').textContent=installed?'Daybook is running as an installed app.':promptEvent?'Use Install app to add Daybook to this device.':!window.isSecureContext?'Open Daybook using HTTPS or localhost to install.':'Use your browser’s installation menu if an install button is not available.';
  }
  button.onclick=()=>{paint();if(!dialog.open)dialog.showModal()};$('db-pwa-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;paint()});
  window.addEventListener('appinstalled',()=>{promptEvent=null;paint()});
  $('db-pwa-install').onclick=async()=>{const current=promptEvent;if(!current)return;promptEvent=null;try{await current.prompt();await current.userChoice}catch{}paint()};
  $('db-pwa-update').onclick=()=>{if(!registration?.waiting)return;if(!confirm('Close other Daybook tabs and save or export unsynced edits first. Reload this tab to apply the update?'))return;updateRequested=true;registration.waiting.postMessage({type:'DAYBOOK_ACTIVATE_UPDATE'})};
  function workerStatus(){const worker=navigator.serviceWorker?.controller;if(!worker){ready=false;paint();return}const channel=new MessageChannel();channel.port1.onmessage=e=>{ready=e.data?.ready===true;paint();channel.port1.close()};worker.postMessage({type:'DAYBOOK_SHELL_STATUS'},[channel.port2]);}
  window.addEventListener('online',paint);window.addEventListener('offline',paint);matchMedia('(display-mode: standalone)').addEventListener?.('change',paint);
  if('serviceWorker' in navigator && window.isSecureContext && location.protocol!=='file:'){
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateRequested){location.reload();return}workerStatus()});
    // Next dev serves a notification-only worker. The production build injects a versioned shell.
    navigator.serviceWorker.register('/daybook-reminders-sw.js',{scope:'/',updateViaCache:'none'}).then(r=>{registration=r;paint();workerStatus();r.addEventListener('updatefound',()=>{const installing=r.installing;installing?.addEventListener('statechange',()=>{paint();workerStatus()})})}).catch(()=>paint());
  }
  paint();
})();
