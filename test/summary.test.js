const assert=require('assert');
const {newState,recordAt,recordDnf,summary,shareText}=require('../app/logic.js');
const mk=(trans)=>({...newState(),names:[{n:'Anna',on:true,d:'d1'},{n:'Bo',on:true,d:'d1'},{n:'Cia',on:true,d:'d1'},{n:'Dan',on:false,d:'d1'}],start:1000,events:[],pending:[],dnf:[],trans,seq:0});
const T=ms=>1000+ms;
let S=mk(false);
recordAt(S,'Anna',T(600000));recordAt(S,'Bo',T(540000));
recordAt(S,'Anna',T(2400000));recordAt(S,'Bo',T(2500000));
recordAt(S,'Bo',T(3600000));recordAt(S,'Anna',T(3700000));
recordAt(S,'Cia',T(700000));recordDnf(S,'Cia',T(1000000));
const sm=summary(S);
assert.strictEqual(sm.total,3);assert.deepStrictEqual(sm.fin.map(r=>r.name),['Bo','Anna']);assert.deepStrictEqual(sm.dnf.map(r=>r.name),['Cia']);
assert.deepStrictEqual(sm.fastest.map(f=>[f.label,f.kind,f.name,f.ms]),[['Sim+T1','swim','Bo',540000],['Cykel+T2','bike','Anna',1800000],['Löp','run','Bo',1100000]]);
const txt=shareText(S,'30 december');

assert.ok(txt.startsWith('Resultat från träningstävlingen på Jogersö den 30 december:'));
assert.ok(/1\. Bo 1:00:00\n2\. Anna 1:01:40/.test(txt));
assert.ok(txt.includes('DNF: Cia'));
assert.ok(!/#|[\u{1F300}-\u{1FAFF}]/u.test(txt),'no hashtags/emojis');
// transitions: fastest swim/bike/run out of 5 legs
S=mk(true);
[['Anna',[480,540,2000,2060,3000]],['Bo',[420,470,1900,1950,2900]]].forEach(([n,a])=>a.forEach(s=>recordAt(S,n,T(s*1000))));
const f=summary(S).fastest;assert.deepStrictEqual(f.map(x=>x.label),['Sim','Cykel','Löp']);
// empty: nobody finished
S=mk(false);recordAt(S,'Anna',T(5));assert.strictEqual(summary(S).fin.length,0);
