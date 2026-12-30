const assert=require('assert');
const {newState,recordAt,recordDnf,undoLast,doneAt,stageOf,buildRows,toTable}=require('../app/logic.js');
const mk=(trans)=>({...newState(),names:[{n:'Anna',on:true,d:'d1'},{n:'Bo',on:true,d:'d1'},{n:'Cia',on:false,d:'d1'}],start:1000,events:[],pending:[],dnf:[],trans,seq:0});
const T=ms=>1000+ms;
let S=mk(false);
assert.strictEqual(doneAt(S),null);
recordAt(S,'Anna',T(600));recordAt(S,'Anna',T(2400));recordAt(S,'Anna',T(3700));
assert.strictEqual(doneAt(S),null,'Bo not done');
recordAt(S,'Bo',T(500));
let r=recordDnf(S,'Bo',T(1500));assert.ok(r.d);assert.strictEqual(r.d.k,'bike');
assert.strictEqual(doneAt(S),T(3700),'all done: latest finish');
assert.strictEqual(recordAt(S,'Bo',T(2000)).err,'dnf');
assert.strictEqual(recordDnf(S,'Bo',T(2000)).err,'dnf');
assert.strictEqual(recordDnf(S,'Anna',T(4000)).err,'done');
assert.strictEqual(recordDnf(S,'Cia',T(4000)).err,'inactive');
// DNF after the last finish: doneAt = max(finish, dnf)
S=mk(false);recordAt(S,'Anna',T(1));recordAt(S,'Anna',T(2));recordAt(S,'Anna',T(100));
recordDnf(S,'Bo',T(5000));assert.strictEqual(doneAt(S),T(5000));
// table
let t=toTable(S);assert.strictEqual(t[1][0],'1');assert.strictEqual(t[2][0],'DNF');assert.strictEqual(t[2][1],'Bo');
// DNF comes last even if others are not done
S=mk(false);S.names.push({n:'Dan',on:true,d:'d1'});recordDnf(S,'Anna',T(10));recordAt(S,'Bo',T(5));
assert.deepStrictEqual(buildRows(S).map(r=>r.name),['Bo','Dan','Anna']);
// undoing a DNF is its own action in chronological order
S=mk(false);recordAt(S,'Anna',T(5));recordDnf(S,'Bo',T(6));
let u=undoLast(S);assert.strictEqual(u.kind,'dnf');assert.strictEqual(S.dnf.length,0);
u=undoLast(S);assert.strictEqual(u.kind,'event');
// stageOf dnf
S=mk(false);recordDnf(S,'Anna',T(5));assert.strictEqual(stageOf(S,'Anna').kind,'dnf');
