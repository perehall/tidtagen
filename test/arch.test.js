const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1]+`
const base=()=>({names:[{n:'Anna',on:true,d:'d1'},{n:'Bo',on:true,d:'d2'},{n:'Cia',on:true,d:'d2'},{n:'Dan',on:true,d:'d1'},{n:'Eva',on:true,d:'d2'}],
 dists:[{id:'d1',name:'Supersprint'},{id:'d2',name:'Sprint'}],start:new Date(2027,5,9,18,0,0).getTime(),events:[],pending:[],dnf:[],trans:false,seq:0});
const T=(S,ms)=>S.start+ms;
// utan växlingar
let S=base();
const rec=(n,a)=>a.forEach(ms=>assert.ok(recordAt(S,n,T(S,ms)).ev));
rec('Anna',[330000,1230000,1850000]);
rec('Dan',[360000,1300000,1900000]);
rec('Bo',[700000,2500000,3700000]);
rec('Cia',[650000,2400000,3500000]);
recordAt(S,'Eva',T(S,500000));recordDnf(S,'Eva',T(S,900000));
let a=toArchive(S);
assert.strictEqual(a.skipped,0);
assert.deepStrictEqual(a.rows[0],['2027-06-09','Supersprint','1','Anna','0:05:30','','0:15:00','','0:10:20','0:30:50','Mål']);
assert.deepStrictEqual(a.rows.map(r=>r[1]+'|'+r[2]+'|'+r[3]+'|'+r[10]),['Supersprint|1|Anna|Mål','Supersprint|2|Dan|Mål','Sprint|1|Cia|Mål','Sprint|2|Bo|Mål','Sprint||Eva|DNF']);
assert.strictEqual(a.rows[4][9],'');           // DNF saknar totaltid
assert.strictEqual(a.rows[4][4],'0:08:20');    // avklarad del finns kvar
assert.strictEqual(a.tsv.split('\\n').length,5);
assert.ok(a.tsv.split('\\n').every(l=>l.split('\\t').length===11),'11 kolumner');
// med växlingar
S=base();S.trans=true;
const r2=(n,a)=>a.forEach(ms=>assert.ok(recordAt(S,n,T(S,ms)).ev));
r2('Anna',[300000,360000,1260000,1300000,1900000]);
const b=toArchive(S);
assert.strictEqual(b.skipped,4,'övriga är inte klara');
assert.deepStrictEqual(b.rows[0].slice(4),['0:05:00','0:01:00','0:15:00','0:00:40','0:10:00','0:31:40','Mål']);
// ingen i mål -> tomt
S=base();assert.strictEqual(toArchive(S).rows.length,0);assert.strictEqual(toArchive(S).skipped,5);
console.log('ARKIV-TESTER OK');
`);
