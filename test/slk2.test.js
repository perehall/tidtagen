const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
new Function(html.match(/<script id="ui">([\s\S]*?)<\/script>/)[1]); // syntax
const logic=html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
eval(logic+`
const assert=require('assert');
const mk=(trans)=>({names:[{n:'Anna',on:true},{n:'Bo',on:true},{n:'Cia',on:false}],start:1000,events:[],pending:[],trans,seq:0});
const T=(ms)=>1000+ms;

// ---- Grundläge (3 punkter)
let S=mk(false);
assert.strictEqual(recordAt(S,'Cia',T(5)).err,'inactive');
assert.strictEqual(recordAt({...S,start:null},'Anna',T(5)).err,'notstarted');
recordAt(S,'Anna',T(600000));recordAt(S,'Bo',T(540000));
recordAt(S,'Anna',T(2400000));recordAt(S,'Bo',T(2500000));
recordAt(S,'Bo',T(3600000));recordAt(S,'Anna',T(3700000));
assert.strictEqual(recordAt(S,'Anna',T(9e9)).err,'done');
let t=toTable(S);
assert.deepStrictEqual(t[0],['Plac','Namn','Distans','Cykel ut','Löp ut','Mål','Sim+T1','Cykel+T2','Löp']);
assert.deepStrictEqual(t[1],['1','Bo','','0:09:00','0:41:40','1:00:00','0:09:00','0:32:40','0:18:20']);
assert.deepStrictEqual(t[2],['2','Anna','','0:10:00','0:40:00','1:01:40','0:10:00','0:30:00','0:21:40']);
assert.strictEqual(t.length,3);

// ---- Med växlingar (5 punkter)
S=mk(true);
[['Anna',[480,540,2000,2060,3000]],['Bo',[420,470,1900,1950,2900]]].forEach(([n,a])=>a.forEach(s=>assert.ok(recordAt(S,n,T(s*1000)).ev)));
t=toTable(S);
assert.deepStrictEqual(t[0],['Plac','Namn','Distans','Sim ut','Cykel ut','Cykel in','Löp ut','Mål','Sim','T1','Cykel','T2','Löp']);
assert.deepStrictEqual(t[1],['1','Bo','','0:07:00','0:07:50','0:31:40','0:32:30','0:48:20','0:07:00','0:00:50','0:23:50','0:00:50','0:15:50']);
assert.strictEqual(stageOf(mk(true),'Anna').kind,'sim');
let M=mk(true);recordAt(M,'Anna',T(1));assert.strictEqual(stageOf(M,'Anna').kind,'t');
recordAt(M,'Anna',T(2));assert.strictEqual(stageOf(M,'Anna').kind,'bike');
recordAt(M,'Anna',T(3));assert.strictEqual(stageOf(M,'Anna').kind,'t');
recordAt(M,'Anna',T(4));assert.strictEqual(stageOf(M,'Anna').kind,'run');
assert.strictEqual(legStartT(M,'Anna'),T(4));

// ---- Passage, namnge senare, ångra
S=mk(false);
const p1=addPending(S,T(100000)),p2=addPending(S,T(105000));
assert.strictEqual(S.pending.length,2);
let r=assignPending(S,p1.id,'Bo');assert.ok(r.ev);assert.strictEqual(r.ev.t,T(100000));assert.strictEqual(r.ev.p,'cykelut');
assert.strictEqual(S.pending.length,1);
r=assignPending(S,p2.id,'Anna');assert.strictEqual(r.ev.t,T(105000));
// tid före personens förra mätpunkt avvisas
const p3=addPending(S,T(50000));r=assignPending(S,p3.id,'Bo');assert.strictEqual(r.err,'early');assert.strictEqual(S.pending.length,1);
// ångra: senaste åtgärd först (passagen), sedan namngivning -> tillbaka som passage
let u=undoLast(S);assert.strictEqual(u.kind,'pending');assert.strictEqual(S.pending.length,0);
u=undoLast(S);assert.strictEqual(u.kind,'event');assert.strictEqual(u.ev.n,'Anna');
assert.strictEqual(S.pending.length,1,'namngiven tid återställs som passage');
assert.strictEqual(S.pending[0].t,T(105000));
assert.strictEqual(nextIdx(S,'Anna'),0);
// ångra vanligt tryck
recordAt(S,'Anna',T(200000));u=undoLast(S);
assert.strictEqual(u.kind,'event');assert.strictEqual(nextIdx(S,'Anna'),0);

// ---- Avmarkerad mellanhändelse
const S2=mk(false);recordAt(S2,'Anna',T(5));recordAt(S2,'Anna',T(9));S2.events.splice(0,1);
assert.strictEqual(nextIdx(S2,'Anna'),0);

// ---- Formatering / CSV
assert.strictEqual(fmt(3723000),'1:02:03');
assert.ok(toCSV(S).startsWith('\\ufeffPlac;Namn'));
console.log(toTSV(mk(true)).split('\\n')[0]);
console.log('ALLA TESTER OK');
`);
