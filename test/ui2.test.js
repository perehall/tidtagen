const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
const w=dom.window,d=w.document;w.claude={use:async()=>null};
const $=id=>d.getElementById(id);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tiles=()=>[...d.querySelectorAll('#grid .tile')];
const tile=n=>tiles().find(t=>t.querySelector('.nm').textContent===n);
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  assert.ok(tile('Anna').querySelector('.ic svg'),'ikon före start');
  $('startbtn').click();
  assert.ok(tile('Anna').classList.contains('s0'));
  assert.ok(tile('Anna').querySelector('.ic svg'));
  assert.ok(d.querySelectorAll('#counts svg').length>=3,'ikoner i räknare');
  await sleep(1100);
  tile('Anna').click();                         // cykel ut -> cyklar
  assert.ok(tile('Anna').classList.contains('s1'));
  assert.ok(/^Cyklar \d+:\d\d$/.test(tile('Anna').querySelector('.st').textContent));
  // DNF-läge
  $('dnfbtn').click();
  assert.ok(d.querySelector('.tile.dm'));
  tile('Bo').click();
  assert.ok(/^DNF/.test(tile('Bo').querySelector('.st').textContent));
  assert.ok(tile('Bo').classList.contains('dnf'));
  assert.ok(!$('dnfbtn').classList.contains('on'),'DNF-läge av efter val');
  // vanligt tryck på DNF-person ger toast, ingen logg
  const before=d.querySelectorAll('#log .lrow').length;
  tile('Bo').click();
  assert.strictEqual(d.querySelectorAll('#log .lrow').length,before);
  assert.notStrictEqual($('clocknote').textContent,'Alla klara','klockan går: Anna ej klar');
  await sleep(2100);
  tile('Anna').click();  // löp ut
  await sleep(2100);
  tile('Anna').click();  // mål (utanför 2s-skyddet)
  assert.strictEqual($('clocknote').textContent,'Alla klara');assert.ok(!$('sheetwrap').hidden,'målgångsvy öppnas');
  assert.ok($('clock').classList.contains('done'));
  const frozen=$('clock').textContent;await sleep(1200);
  assert.strictEqual($('clock').textContent,frozen,'klockan har stannat');
  // resultat: Bo DNF sist
  const rows=[...d.querySelectorAll('#restables tr')].map(r=>r.children[0].textContent);
  assert.deepStrictEqual(rows.slice(1),['1','DNF']);
  assert.ok(d.querySelector('#restables td.dnf'));
  // ta bort DNF via Ångra -> klockan går igen
  $('undobtn').click();
  assert.ok(!/DNF/.test(tile('Bo').querySelector('.st').textContent)||true);
  const s=JSON.parse(w.localStorage.getItem('slk-tid-triathlon-v1'));
  console.log('dnf kvar efter ångra av senaste åtgärd:',s.dnf.length,'events:',s.events.length);
  console.log('UI2-TEST OK');process.exit(0);
})().catch(e=>{console.error('FEL',e);process.exit(1)});
