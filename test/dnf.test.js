const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1]+`
const mk=(trans)=>({names:[{n:'Anna',on:true},{n:'Bo',on:true},{n:'Cia',on:false}],start:1000,events:[],pending:[],dnf:[],trans,seq:0});
const T=ms=>1000+ms;
let S=mk(false);
assert.strictEqual(doneAt(S),null);
recordAt(S,'Anna',T(600));recordAt(S,'Anna',T(2400));recordAt(S,'Anna',T(3700));
assert.strictEqual(doneAt(S),null,'Bo ej klar');
recordAt(S,'Bo',T(500));
let r=recordDnf(S,'Bo',T(1500));assert.ok(r.d);assert.strictEqual(r.d.k,'bike');
assert.strictEqual(doneAt(S),T(3700),'alla klara: senaste mål');
assert.strictEqual(recordAt(S,'Bo',T(2000)).err,'dnf');
assert.strictEqual(recordDnf(S,'Bo',T(2000)).err,'dnf');
assert.strictEqual(recordDnf(S,'Anna',T(4000)).err,'done');
assert.strictEqual(recordDnf(S,'Cia',T(4000)).err,'inactive');
// DNF efter målgång för sista: doneAt = max(mål, dnf)
S=mk(false);recordAt(S,'Anna',T(1));recordAt(S,'Anna',T(2));recordAt(S,'Anna',T(100));
recordDnf(S,'Bo',T(5000));assert.strictEqual(doneAt(S),T(5000));
// tabell
let t=toTable(S);assert.strictEqual(t[1][0],'1');assert.strictEqual(t[2][0],'DNF');assert.strictEqual(t[2][1],'Bo');
// DNF hamnar sist även om andra inte är klara
S=mk(false);S.names.push({n:'Dan',on:true});recordDnf(S,'Anna',T(10));recordAt(S,'Bo',T(5));
assert.deepStrictEqual(buildRows(S).map(r=>r.name),['Bo','Dan','Anna']);
// ångra DNF är en egen åtgärd i tidsordning
S=mk(false);recordAt(S,'Anna',T(5));recordDnf(S,'Bo',T(6));
let u=undoLast(S);assert.strictEqual(u.kind,'dnf');assert.strictEqual(S.dnf.length,0);
u=undoLast(S);assert.strictEqual(u.kind,'event');
// stageOf dnf
S=mk(false);recordDnf(S,'Anna',T(5));assert.strictEqual(stageOf(S,'Anna').kind,'dnf');
console.log('DNF-TESTER OK');
`);
