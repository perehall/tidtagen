const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1]+`
const mk=()=>({names:[
 {n:'Anna',on:true,d:'d1'},{n:'Bo',on:true,d:'d2'},{n:'Cia',on:true,d:'d2'},{n:'Dan',on:true,d:'d1'},{n:'Eva',on:true,d:'d3'},{n:'Fre',on:false,d:'d1'}],
 dists:[{id:'d1',name:'Supersprint'},{id:'d2',name:'Sprint'},{id:'d3',name:'Olympisk distans'}],
 start:1000,events:[],pending:[],dnf:[],trans:false,seq:0});
const T=ms=>1000+ms;
const S=mk();
const fin=(n,a)=>a.forEach(ms=>assert.ok(recordAt(S,n,T(ms)).ev));
fin('Anna',[300000,900000,1200000]);      // SS 20:00
fin('Dan',[320000,1000000,1300000]);      // SS 21:40
fin('Bo',[600000,1800000,2400000]);       // S 40:00
fin('Cia',[500000,1700000,2200000]);      // S 36:40 -> vinner Sprint trots senare än Anna
recordAt(S,'Eva',T(900000));recordDnf(S,'Eva',T(1000000));
assert.deepStrictEqual(activeDists(S),['d1','d2','d3'],'Fre är inte med men d1 används ändå');
assert.deepStrictEqual(shortOf('Supersprint'),'SUP');assert.strictEqual(shortOf('Olympisk distans'),'OD');
// Placering räknas per distans
const t=toTable(S);
assert.deepStrictEqual(t[0].slice(0,3),['Plac','Namn','Distans']);
const body=t.slice(1).map(r=>r.slice(0,3).join('|'));
assert.deepStrictEqual(body,['1|Anna|Supersprint','2|Dan|Supersprint','1|Cia|Sprint','2|Bo|Sprint','DNF|Eva|Olympisk distans']);
assert.strictEqual(toTable(S,'d2').length,3);
// sammanfattning per distans
assert.deepStrictEqual(summary(S,'d1').fin.map(r=>r.name),['Anna','Dan']);
assert.deepStrictEqual(summary(S,'d2').fin.map(r=>r.name),['Cia','Bo']);
assert.strictEqual(summary(S,'d3').fin.length,0);
assert.strictEqual(summary(S,'d3').dnf.length,1);
// delningstext med flera distanser
const txt=shareText(S,'30 december');console.log(txt);
assert.ok(txt.includes('Supersprint\\n1. Anna 0:20:00\\n2. Dan 0:21:40'));
assert.ok(txt.includes('Sprint\\n1. Cia 0:36:40\\n2. Bo 0:40:00'));
assert.ok(txt.includes('Olympisk distans\\nDNF: Eva'));
assert.ok(/Snabbast: Sim\\+T1 /.test(txt));
// klockan stannar när alla (alla distanser) är klara
assert.strictEqual(doneAt(S),T(2400000));
// en enda distans i bruk => gamla formatet utan rubrik
const S1=mk();S1.names=S1.names.filter(x=>x.d==='d1'&&x.on);
recordAt(S1,'Anna',T(1));recordAt(S1,'Anna',T(2));recordAt(S1,'Anna',T(3));
assert.ok(shareText(S1,'x').includes('1. Anna'));assert.ok(!shareText(S1,'x').includes('Supersprint'));
console.log('DIST-TESTER OK');
`);
