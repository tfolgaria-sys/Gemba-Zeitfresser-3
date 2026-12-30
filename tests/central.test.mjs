import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,normalize,mergeImport,stats,csv,TODAY} from '../core.js';
import {quickForm,quickEntry,launchpad,rosterView} from '../central.js';
const person={id:'p-test',name:'Test Kollegin',site:'Mannheim',active:true};
const fd=o=>{const f=new FormData();for(const [k,v] of Object.entries(o))f.set(k,v);return f};
test('Mobile quick capture requires title & person, chooses stable roster identity',()=>{
 assert.throws(()=>quickEntry(fd({taskDesc:'Test',colleague:'  '}),[]));
 const e=quickEntry(fd({taskDesc:'Test',participantId:person.id,colleague:'falsch',site:'Mannheim'}),[person]);
 assert.equal(e.colleague,person.name);assert.equal(e.participantId,person.id);assert.equal(e.status,'offen');
 assert.throws(()=>quickEntry(fd({taskDesc:'Test',participantId:person.id}),[{...person,active:false}]));
});
test('External completed GEMBA credits chosen colleague without inventing measured minutes',()=>{
 const e=quickEntry(fd({done:'1',taskDesc:'Fiktive Lösung',participantId:person.id,completedOn:TODAY(),kiSolution:'Liste vereinfacht'}),[person]);
 const state=normalize({...defaults(),logs:[e],participants:[person]});
 assert.equal(e.status,'geloest');assert.equal(e.source,'nachtrag');assert.equal(e.completedOn,TODAY());assert.equal(stats(state).solved,1);assert.equal(stats(state).confirmed,0);assert.match(csv(state),/Extern nachgetragen/);
 assert.equal(mergeImport(defaults(),state).state.participants.length,1);
 assert.throws(()=>quickEntry(fd({done:'1',taskDesc:'Test',colleague:'Test',completedOn:TODAY()}),[]));
});
test('Measurement only counts if explicitly confirmed and valid',()=>{
 const args={done:'1',taskDesc:'Test',colleague:'Test',completedOn:TODAY(),kiSolution:'Test',confirmed:'on'};
 assert.throws(()=>quickEntry(fd(args),[]));assert.throws(()=>quickEntry(fd({...args,actualMins:'-1'}),[]));
 const e=quickEntry(fd({...args,actualMins:'42'}),[]);assert.equal(stats(normalize({...defaults(),logs:[e]})).confirmed,42);
});
test('Roster rendering escapes names, hides management without admin, keeps inactive names',()=>{
 const evil={...person,name:'<script>test</script>'};
 assert.doesNotMatch(rosterView([evil],[],false,'team'),/data-action="person-add"|<script>/);
 assert.match(rosterView([evil],[],true,'team'),/data-action="person-edit"/);
 assert.doesNotMatch(quickForm([{...person,active:false}],{}),/Test Kollegin/);
 assert.match(launchpad({mode:'team',configured:true,admin:false,stats:{open:0,work:0}}),/Gelöstes GEMBA nachtragen/);
});
