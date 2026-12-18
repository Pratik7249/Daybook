import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {normalizePortfolioLead,normalizePortfolioSnapshot,PORTFOLIO_LIMIT} from '../lib/portfolio.mjs';
const id='c8f2ef9a-bec1-4b5c-8b71-765acb54cab1';
const record={name:'Example Client',email:'client@example.com',phone:'+919000000000',service:'Custom CRM',brief:'Need a custom CRM.',source:'PORTFOLIO',status:'NEW',consent:true,createdAt:{toMillis:()=>Date.parse('2026-12-18T04:30:00Z')},requestHash:'should-not-leak'};
const lead=normalizePortfolioLead(id,record);
test('normalizes Firestore enquiry into display model and deterministic CRM row',()=>{
 assert.equal(lead.id,id);assert.equal(lead.name,record.name);assert.equal(lead.pipeline.title,record.name);assert.equal(lead.pipeline.portfolioLeadId,id);
 assert.equal(lead.pipeline.id,'portfolio-'+id);assert.equal(lead.pipeline.status,'New');assert.equal(lead.pipeline.value,0);assert.equal(lead.pipeline.email,record.email);assert.match(lead.pipeline.detail,/Need a custom CRM/);
 assert.equal(lead.requestHash,undefined);assert.equal(lead.pipeline.requestHash,undefined);
});
test('rejects invalid IDs, unconsented and malformed submissions',()=>{
 for(const [docId,data] of [['invalid',record],[id,{...record,consent:false}],[id,{...record,source:'OTHER'}],[id,{...record,createdAt:null}],[id,{...record,brief:''}],[id,{...record,createdAt:{toMillis:()=>Infinity}}]])assert.equal(normalizePortfolioLead(docId,data),null);
});
test('snapshot sorts valid enquiries newest first, latest query limit is 100',()=>{
 const second='c8f2ef9a-bec1-4b5c-8b71-765acb54cab2';
 const rows=normalizePortfolioSnapshot({docs:[{id,data:()=>record},{id:'wrong',data:()=>record},{id:second,data:()=>({...record,createdAt:{toMillis:()=>record.createdAt.toMillis()+1000}})}]});
 assert.equal(rows.length,2);assert.equal(rows[0].id,second);assert.equal(PORTFOLIO_LIMIT,100);
});
const script=await readFile(new URL('../public/daybook.js',import.meta.url),'utf8');
const marker='// V7.4: owner-only live website inbox.';
const inboxScript=script.slice(script.indexOf(marker),script.lastIndexOf("window.dispatchEvent(new Event('daybook:ready'));"));
function harness({canImport=true,workspace='Personal',initialLeads=[],huge=false}={}){
 const messageEl={textContent:''};const target={html:'',handlers:new Map(),set innerHTML(value){this.html=value;this.handlers.clear();},get innerHTML(){return this.html;},querySelectorAll(selector){
  const m=selector.match(/^\[data-portfolio-(add|open|detail)\]$/);if(!m)return [];
  const type=m[1],matches=[...this.html.matchAll(new RegExp('data-portfolio-'+type+'="([^"]+)"','g'))];
  return matches.map(match=>({dataset:{['portfolio'+type[0].toUpperCase()+type.slice(1)]:match[1]},addEventListener:(event,fn)=>{this.handlers.set(type+':'+match[1],fn)}}));
 },querySelector(){return null}};
 const view={innerHTML:'',querySelector:()=>null,insertAdjacentHTML(){}};
 const state={workspace,workspaces:{Personal:{leads:[]},Freelancing:{leads:initialLeads}},...huge&&{payload:'x'.repeat(800000)}};
 let saves=0;const window={daybookBridge:{},daybookCloud:{active:true,loading:false,canImport:()=>canImport}};
 const ctx={window,state,page:'Analytics',today:'2026-12-18',render(){},nav(){},heading:(a,b)=>a+b,blank:()=>({leads:[]}),save:()=>saves++,go(){},detailLead(){},TextEncoder,Intl,Date,
  $:key=>key==='#portfolio-live-content'?target:key==='#view'?view:key==='#portfolio-inbox-message'?messageEl:null,
  esc:value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
 vm.runInNewContext(inboxScript,ctx);
 return {state,target,window,messageEl,get saves(){return saves},setFeed:(status,leads=[])=>window.daybookBridge.setPortfolio({status,leads})};
}
test('live inbox updates without writing state; successful import appears in Freelancing and never duplicates',()=>{
 const h=harness();h.setFeed('live',[lead]);assert.match(h.target.html,/Example Client/);assert.match(h.target.html,/Add to pipeline/);assert.equal(h.saves,0);
 const click=h.target.handlers.get('add:'+id);click();assert.equal(h.state.workspaces.Personal.leads.length,0);assert.equal(h.state.workspaces.Freelancing.leads.length,1);assert.equal(h.saves,1);assert.match(h.target.html,/Open in CRM/);
 click();assert.equal(h.state.workspaces.Freelancing.leads.length,1);assert.equal(h.saves,1);
 h.setFeed('live',[lead]);assert.match(h.target.html,/Open in CRM/);
});
test('sign-out, cache-only and permission denial clear raw PII',()=>{
 const h=harness();for(const status of ['signed-out','waiting','denied','error']){h.setFeed('live',[lead]);assert.match(h.target.html,/client@example.com/);h.setFeed(status,[lead]);assert.doesNotMatch(h.target.html,/client@example.com/);assert.doesNotMatch(h.target.html,/Add to pipeline/);}
});
test('import is disabled for blocked sync and preserves the snapshot limit',()=>{
 const blocked=harness({canImport:false});blocked.setFeed('live',[lead]);blocked.target.handlers.get('add:'+id)();assert.equal(blocked.state.workspaces.Freelancing.leads.length,0);
 const over=harness({huge:true});over.setFeed('live',[lead]);over.target.handlers.get('add:'+id)();assert.equal(over.state.workspaces.Freelancing.leads.length,0);assert.match(over.messageEl.textContent,/storage limit/);assert.equal(over.saves,0);
});
test('website-supplied strings are escaped and no script/event attributes are injected',()=>{
 const h=harness(),bad=normalizePortfolioLead(id,{...record,name:'<img src=x onerror=alert(1)>',brief:'<script>alert(1)</script>'});h.setFeed('live',[bad]);
 assert.doesNotMatch(h.target.html,/<img src=x|<script>/);assert.match(h.target.html,/&lt;script&gt;/);
});
test('rules patch retains owner-only read access and 100-row limit, CloudConnection guards cached / stale snapshots',async()=>{
 const rules=await readFile(new URL('../FIRESTORE-RULES-PATCH.txt',import.meta.url),'utf8');
 assert.match(rules,/verified email/);assert.match(rules,/match \/portfolio_leads\/\{leadId\}/);assert.match(rules,/allow list: if request.auth != null && owner\(request.auth.uid\) && request.query.limit <= 100/);
 assert.match(rules,/allow create, update, delete: if false/);assert.match(rules,/daybookUsers snapshot match/);
 const cloud=await readFile(new URL('../components/CloudConnection.jsx',import.meta.url),'utf8');
 assert.match(cloud,/generation===session&&attempt===portfolioGeneration/);assert.match(cloud,/snapshot.metadata.fromCache\|\|snapshot.metadata.hasPendingWrites/);assert.match(cloud,/stopPortfolio\?\.\(\)/);
});
