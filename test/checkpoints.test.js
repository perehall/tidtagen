const assert=require('assert');
const {newState,recordAt,addPending,assignPending,undoLast,stageOf,nextIdx,legStartT,toTable,toCSV,fmt}=require('../app/logic.js');
const mk=(trans)=>({...newState(),names:[{n:'Anna',on:true,d:'d1'},{n:'Bo',on:true,d:'d1'},{n:'Cia',on:false,d:'d1'}],start:1000,events:[],pending:[],trans,seq:0});
const T=(ms)=>1000+ms;

// ---- Basic course (3 checkpoints)
let S=mk(false);
assert.strictEqual(recordAt(S,'Cia',T(5)).err,'inactive');
assert.strictEqual(recordAt({...S,start:null},'Anna',T(5)).err,'notstarted');
recordAt(S,'Anna',T(600000));recordAt(S,'Bo',T(540000));
recordAt(S,'Anna',T(2400000));recordAt(S,'Bo',T(2500000));
recordAt(S,'Bo',T(3600000));recordAt(S,'Anna',T(3700000));
assert.strictEqual(recordAt(S,'Anna',T(9e9)).err,'done');
let t=toTable(S);
assert.deepStrictEqual(t[0],['Plac','Namn','Distans','Cykel ut','Löp ut','Mål','Sim+T1','Cykel+T2','Löp']);
assert.deepStrictEqual(t[1],['1','Bo','Supersprint','0:09:00','0:41:40','1:00:00','0:09:00','0:32:40','0:18:20']);
assert.deepStrictEqual(t[2],['2','Anna','Supersprint','0:10:00','0:40:00','1:01:40','0:10:00','0:30:00','0:21:40']);
assert.strictEqual(t.length,3);

// ---- With transitions (5 checkpoints)
S=mk(true);
[['Anna',[480,540,2000,2060,3000]],['Bo',[420,470,1900,1950,2900]]].forEach(([n,a])=>a.forEach(s=>assert.ok(recordAt(S,n,T(s*1000)).ev)));
t=toTable(S);
assert.deepStrictEqual(t[0],['Plac','Namn','Distans','Sim ut','Cykel ut','Cykel in','Löp ut','Mål','Sim','T1','Cykel','T2','Löp']);
assert.deepStrictEqual(t[1],['1','Bo','Supersprint','0:07:00','0:07:50','0:31:40','0:32:30','0:48:20','0:07:00','0:00:50','0:23:50','0:00:50','0:15:50']);
assert.strictEqual(stageOf(mk(true),'Anna').kind,'swim');
let M=mk(true);recordAt(M,'Anna',T(1));assert.strictEqual(stageOf(M,'Anna').kind,'transition');
recordAt(M,'Anna',T(2));assert.strictEqual(stageOf(M,'Anna').kind,'bike');
recordAt(M,'Anna',T(3));assert.strictEqual(stageOf(M,'Anna').kind,'transition');
recordAt(M,'Anna',T(4));assert.strictEqual(stageOf(M,'Anna').kind,'run');
assert.strictEqual(legStartT(M,'Anna'),T(4));

// ---- Passage, name later, undo
S=mk(false);
const p1=addPending(S,T(100000)),p2=addPending(S,T(105000));
assert.strictEqual(S.pending.length,2);
let r=assignPending(S,p1.id,'Bo');assert.ok(r.ev);assert.strictEqual(r.ev.t,T(100000));assert.strictEqual(r.ev.p,'bikeOut');
assert.strictEqual(S.pending.length,1);
r=assignPending(S,p2.id,'Anna');assert.strictEqual(r.ev.t,T(105000));
// a time before the person's previous checkpoint is rejected
const p3=addPending(S,T(50000));r=assignPending(S,p3.id,'Bo');assert.strictEqual(r.err,'early');assert.strictEqual(S.pending.length,1);
// undo: latest action first (the passage), then the naming -> back to a passage
let u=undoLast(S);assert.strictEqual(u.kind,'pending');assert.strictEqual(S.pending.length,0);
u=undoLast(S);assert.strictEqual(u.kind,'event');assert.strictEqual(u.ev.n,'Anna');
assert.strictEqual(S.pending.length,1,'a named time is restored as a passage');
assert.strictEqual(S.pending[0].t,T(105000));
assert.strictEqual(nextIdx(S,'Anna'),0);
// undo a normal tap
recordAt(S,'Anna',T(200000));u=undoLast(S);
assert.strictEqual(u.kind,'event');assert.strictEqual(nextIdx(S,'Anna'),0);

// ---- Removed intermediate event
const S2=mk(false);recordAt(S2,'Anna',T(5));recordAt(S2,'Anna',T(9));S2.events.splice(0,1);
assert.strictEqual(nextIdx(S2,'Anna'),0);

// ---- Formatting / CSV
assert.strictEqual(fmt(3723000),'1:02:03');
assert.ok(toCSV(S).startsWith('\ufeffPlac;Namn'));
