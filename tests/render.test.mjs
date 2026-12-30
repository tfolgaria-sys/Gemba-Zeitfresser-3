import test from 'node:test';
import assert from 'node:assert/strict';
import {samples} from '../core.js';
// Minimal DOM harness intentionally checks JS rendering, not real browser layout.
const events={};
const els=new Map();
const make=()=>({innerHTML:'',textContent:'',className:'',dataset:{},isConnected:true,addEventListener(){},setAttribute(){},removeAttribute(){},querySelectorAll(){return []},contains(){return false},focus(){},showModal(){this.open=true},close(){this.open=false}});
for(const sel of ['#view','#dialog','#dialog-body','#page-title','#sync-pill','#notice','#toast','#celebration','#printSheet','#import-file','#dialog-title'])els.set(sel,make());
globalThis.document={querySelector:s=>els.get(s)||null,querySelectorAll:()=>[],getElementById:()=>null,addEventListener:(k,fn)=>events['doc:'+k]=fn,activeElement:null};
const data=samples();data.logs[0].taskDesc='<img onerror=alert(1)> Test';data.logs[0].kiSolution='<script>bad()</script>';
const localMap=new Map([['gemba-zf3-local',JSON.stringify(data)]]);
globalThis.localStorage={getItem:k=>localMap.get(k)||null,setItem:(k,v)=>localMap.set(k,v)};
globalThis.window={addEventListener:(k,fn)=>events[k]=fn,scrollTo(){}};
globalThis.location={hash:'#dashboard',protocol:'file:'};
const originalInterval=globalThis.setInterval;globalThis.setInterval=()=>{};
await import('../app.js');
globalThis.setInterval=originalInterval;
function route(tab){location.hash='#'+tab;events.hashchange();return els.get('#view').innerHTML}
test('app starts and renders dashboard with actual confirmed total',()=>{assert.match(route('dashboard'),/1 Std\. 45 Min\./);assert.match(els.get('#notice').innerHTML,/Öffentliche Testversion/)});
test('all main views render with seeded data',()=>{for(const r of ['board','meeting','bingo','library','tools','help','moderation','feedback','people'])assert.ok(route(r).length>350,r)});
test('malicious title and solution rendered as plain text in each view',()=>{for(const r of ['dashboard','board','library']){const html=route(r);assert.doesNotMatch(html,/<img onerror=|<script>bad/);assert.match(html,/&lt;img onerror=alert\(1\)&gt;/)}});
test('bingo auto category counted',()=>assert.match(route('bingo'),/1 \/ 12 geschafft/));
test('meeting agenda excludes already-solved unplanned task',()=>assert.doesNotMatch(route('meeting'),/onerror=alert/));
test('tools offer backup and login without automatic network',()=>{const html=route('tools');assert.match(html,/JSON sichern/);assert.match(html,/Mit Team-Passwort anmelden/);assert.equal(localMap.get('gemba-zf3-local'),JSON.stringify(data))});
test('new entry form opens and supports quick input',async()=>{await events['doc:click']({target:{closest:()=>({dataset:{action:'new'},disabled:false})}});assert.equal(els.get('#dialog').open,true);assert.match(els.get('#dialog-body').innerHTML,/name="taskDesc"/);assert.match(els.get('#dialog-body').innerHTML,/name="actualMins"/)});

test('person form handles hidden id input without navigation',async()=>{
 route('people');const NativeFormData=globalThis.FormData;
 const data=new NativeFormData();data.set('name','Fiktive Kollegin');data.set('site','Mannheim');data.set('active','on');
 const button={disabled:false};const form={id:{value:''},getAttribute:key=>key==='id'?'person-form':null,querySelector:()=>button};
 let prevented=false;
 globalThis.FormData=class {constructor(){return data}};
 try{await events['doc:submit']({target:form,preventDefault:()=>{prevented=true}})}
 finally{globalThis.FormData=NativeFormData}
 assert.equal(prevented,true);assert.match(route('people'),/Fiktive Kollegin/);
});
