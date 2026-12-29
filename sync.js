import {defaults,normalize,mergeThree} from './core.js';
import {FIREBASE_CONFIG} from './firebase-config.js';
// A separate Firebase project is mandatory for this new repository.
const CONFIG=FIREBASE_CONFIG;
const PATH='gemba_zeitfresser_3/team';
export const teamConfigured=()=>!!(CONFIG?.apiKey&&CONFIG?.projectId&&CONFIG?.databaseURL&&CONFIG?.appId&&CONFIG.projectId!=='gemba-zeitfresser');
const loadScript=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(new Error('Firebase-Skript nicht erreichbar.'))};document.head.append(s)});
let sdkPromise;
async function sdk(){if(!teamConfigured()&&!globalThis.__GEMBA_TEST_SDK__)throw Error('Team-Sync ist nicht konfiguriert.');if(!sdkPromise)sdkPromise=(async()=>{if(!window.firebase){await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')}if(!firebase.auth)await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');if(!firebase.database)await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js');return firebase.apps.length?firebase.app():firebase.initializeApp(CONFIG)})().catch(e=>{sdkPromise=null;throw e});return sdkPromise}
function decode(v){
 if(v==null)return {revision:0,state:defaults()};
 if(!Number.isSafeInteger(v.revision)||v.revision<1||!v.data)throw Error('Ungültiger Team-Datenstand. Bitte Administrator kontaktieren.');
 return {revision:v.revision,state:normalize(v.data)};
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export async function connectTeam(email,password,callbacks){
 const app=await sdk(),auth=app.auth(),db=app.database();
 await auth.setPersistence(firebase.auth.Auth.Persistence.NONE);
 const credential=await auth.signInWithEmailAndPassword(email,password);
 const ref=db.ref(PATH),connectedRef=db.ref('.info/connected');
 let base,local,dirty=false,online=false,busy=false,closed=false,conflict=false,timer,listener,connListener,authOff,buffered;
 function status(text,kind='warn'){callbacks.status(text,kind,dirty)}
 async function close(){closed=true;clearTimeout(timer);if(listener)ref.off('value',listener);if(connListener)connectedRef.off('value',connListener);authOff?.();await auth.signOut()}
 try{
   base=decode((await ref.once('value')).val());local=base.state;
 }catch(e){await close();throw e}
 function schedule(){clearTimeout(timer);if(!closed&&online&&dirty&&!conflict)timer=setTimeout(()=>void flush(),350)}
 async function flush(){
   if(closed||busy||!online||!dirty||conflict)return;
   busy=true;status('Synchronisiere …');
   const startBase=base.state,sent=local;
   let mergeConflict=false;
   try{
     const tx=await ref.transaction(current=>{
       const remote=decode(current);const merged=mergeThree(startBase,sent,remote.state);
       if(merged.conflicts.length){mergeConflict=true;return undefined}
       mergeConflict=false;
       return {revision:remote.revision+1,data:merged.state};
     },undefined,false);
     if(closed)return;
     if(!tx.committed||mergeConflict){conflict=true;status('Konflikt · lokal sichern','error');callbacks.conflict();return}
     const remote=decode(tx.snapshot.val());
     const newer=mergeThree(sent,local,remote.state);
     base=remote;
     if(newer.conflicts.length){conflict=true;status('Konflikt · lokal sichern','error');callbacks.conflict();return}
     local=newer.state;dirty=!equal(local,base.state);callbacks.receive(local);
     status(dirty?'Änderungen ausstehend':'Team synchronisiert',dirty?'warn':'ok');
   }catch(e){if(!closed){status('Sync fehlgeschlagen · lokal ungesichert','error');callbacks.error(e)}}
   finally{busy=false;if(buffered){const pending=buffered;buffered=null;listener(pending)}if(!closed&&!conflict&&dirty&&online&&!equal(sent,local))schedule()}
 }
 listener=snap=>{
   if(closed)return;if(busy){buffered=snap;return}
   try{const remote=decode(snap.val());if(remote.revision<=base.revision)return;
     const merged=mergeThree(base.state,local,remote.state);
     if(merged.conflicts.length){conflict=true;status('Konflikt · lokal sichern','error');callbacks.conflict();return}
     base=remote;local=merged.state;dirty=!equal(local,base.state);callbacks.receive(local);status(dirty?'Änderungen ausstehend':'Team synchronisiert',dirty?'warn':'ok');schedule();
   }catch(e){status('Team-Daten ungültig','error');callbacks.error(e)}
 };
 ref.on('value',listener,e=>{status('Zugriff entzogen / Fehler','error');callbacks.error(e)});
 connListener=snap=>{online=snap.val()===true;status(conflict?'Konflikt · lokal sichern':online?(dirty?'Änderungen ausstehend':'Team verbunden'):'Offline · Team-Änderungen im Speicher',conflict?'error':online&&!dirty?'ok':'warn');schedule()};
 connectedRef.on('value',connListener);
 authOff=auth.onAuthStateChanged(u=>{if(!u&&!closed){online=false;status('Anmeldung abgelaufen','error')}});
 return {uid:credential.user.uid,state:()=>local,isDirty:()=>dirty,
   update(next){local=normalize(next);dirty=!equal(local,base.state);status(conflict?'Konflikt · lokal sichern':dirty?'Änderungen ausstehend':'Team verbunden',conflict?'error':dirty?'warn':'ok');schedule()},
   async flush(){await flush()},async reload(){if(busy)throw Error('Synchronisierung läuft noch. Bitte kurz warten.');const remote=decode((await ref.once('value')).val());base=remote;local=remote.state;dirty=false;conflict=false;callbacks.receive(local);status('Team synchronisiert','ok')},close};
}
