const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
const w=dom.window,d=w.document;w.claude={use:async()=>null};
const $=id=>d.getElementById(id);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
(async()=>{
  await sleep(50);
  // Före start: START synlig, passage/dnf dolda, lägg-till synligt, ingen Mer
  assert.ok(!$('startbtn').hidden);assert.ok($('passbtn').hidden&&$('dnfbtn').hidden);
  assert.ok(!$('addrow').hidden);assert.ok($('morebtn').hidden);assert.ok(!$('transopt').hidden);
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  assert.strictEqual($('clocknote').textContent,'2 deltagare');
  // flikar (nedre raden) har ikon + etikett
  assert.strictEqual(d.querySelectorAll('#tabs button svg').length,3);
  $('startbtn').click();
  // Efter start: PASSAGE+DNF, START borta, lägg-till och växlingsval dolda, Mer syns
  assert.ok($('startbtn').hidden);assert.ok(!$('passbtn').hidden&&!$('dnfbtn').hidden);
  assert.ok($('addrow').hidden&&$('transopt').hidden);assert.ok(!$('morebtn').hidden);
  assert.strictEqual($('clocknote').textContent,'0 av 2 klara');
  // Mer-sheet: lägg till deltagare under loppet, ljud-switch
  $('morebtn').click();assert.ok(!$('sheetwrap').hidden);
  const inp=d.querySelector('#sheetbody input[type=text]');inp.value='Cia';
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Lägg till').click();
  assert.ok(tile('Cia'),'Cia tillagd under loppet');
  const sw=d.querySelector('#sheetbody input.sw');assert.ok(sw.checked);sw.checked=false;sw.dispatchEvent(new w.Event('change'));
  assert.strictEqual(JSON.parse(w.localStorage.getItem('slk-tid-triathlon-v1')).mute,true);
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Stäng').click();
  await sleep(350);assert.ok($('sheetwrap').hidden,'sheet stängd');
  // Animationsklasser: tryck -> pop + bock + morph
  await sleep(1000);
  tile('Anna').click();
  assert.ok(tile('Anna').classList.contains('pop'));assert.ok(tile('Anna').classList.contains('morph'));
  assert.ok(tile('Anna').querySelector('.okb svg'));
  assert.ok(!tile('Bo').classList.contains('pop'));
  // flikbyte: åtgärdsraden göms på Logg/Resultat
  d.querySelector('#tabs button[data-tab=l]').click();
  assert.ok($('actrow').hidden);assert.ok(!$('tab-l').hidden&&$('tab-t').hidden);
  d.querySelector('#tabs button[data-tab=t]').click();assert.ok(!$('actrow').hidden);
  // Dela-knapp utan någon i mål -> besked, ingenting kopierat
  d.querySelector('#tabs button[data-tab=r]').click();
  $('sharebtn').click();assert.ok(/Ingen är i mål/.test($('toast').textContent));
  // Slutför alla -> målgångsvy med pall, konfetti, "Visa resultat"
  d.querySelector('#tabs button[data-tab=t]').click();
  await sleep(2100);tile('Anna').click();await sleep(2100);tile('Anna').click();   // löp ut, mål
  for(const n of['Bo','Cia']){tile(n).click();await sleep(2100);tile(n).click();await sleep(2100);tile(n).click();await sleep(2100)}
  assert.strictEqual($('clocknote').textContent,'Alla klara');
  assert.ok(!$('sheetwrap').hidden,'målgångsvy öppen');
  assert.ok(d.querySelector('#sheetbody .podium .p1'));assert.ok(d.querySelectorAll('#sheetbody .fcard').length===3);
  assert.ok(!$('showresbtn').hidden);assert.ok($('passbtn').hidden);
  console.log('UI5-TEST OK');process.exit(0);
})().catch(e=>{console.error('FEL',e);process.exit(1)});
