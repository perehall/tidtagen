const assert=require('assert');
const {openApp,sleep}=require('./helpers/app.js');
const {w,d,$,forward}=openApp();
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
(async()=>{
  await sleep(50);
  // Before the start: START visible, passage/DNF hidden, add row visible, no More button
  assert.ok(!$('startbtn').hidden);assert.ok($('passbtn').hidden&&$('dnfbtn').hidden);
  assert.ok(!$('addrow').hidden);assert.ok($('morebtn').hidden);assert.ok(!$('transopt').hidden);
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  assert.strictEqual($('clocknote').textContent,'2 deltagare');
  // tabs (bottom bar) have an icon + label
  assert.strictEqual(d.querySelectorAll('#tabs button svg').length,3);
  $('startbtn').click();
  // After the start: PASSAGE+DNF, START gone, add row and transition option hidden, More visible
  assert.ok($('startbtn').hidden);assert.ok(!$('passbtn').hidden&&!$('dnfbtn').hidden);
  assert.ok($('addrow').hidden&&$('transopt').hidden);assert.ok(!$('morebtn').hidden);
  assert.strictEqual($('clocknote').textContent,'0 av 2 klara');
  // More sheet: add a participant during the race, sound switch
  $('morebtn').click();assert.ok(!$('sheetwrap').hidden);
  const inp=d.querySelector('#sheetbody input[type=text]');inp.value='Cia';
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Lägg till').click();
  assert.ok(tile('Cia'),'Cia added during the race');
  const sw=d.querySelector('#sheetbody input.sw');assert.ok(sw.checked);sw.checked=false;sw.dispatchEvent(new w.Event('change'));
  assert.strictEqual(JSON.parse(w.localStorage.getItem('tidtagen-race-v1')).mute,true);
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Stäng').click();
  await sleep(350);assert.ok($('sheetwrap').hidden,'sheet closed');
  // Animation classes: tap -> pop + check mark + morph
  forward(1000);
  tile('Anna').click();
  assert.ok(tile('Anna').classList.contains('pop'));assert.ok(tile('Anna').classList.contains('morph'));
  assert.ok(tile('Anna').querySelector('.okb svg'));
  assert.ok(!tile('Bo').classList.contains('pop'));
  // tab change: the action row is hidden on Log/Results
  d.querySelector('#tabs button[data-tab=l]').click();
  assert.ok($('actrow').hidden);assert.ok(!$('tab-l').hidden&&$('tab-t').hidden);
  d.querySelector('#tabs button[data-tab=t]').click();assert.ok(!$('actrow').hidden);
  // Share button with nobody finished -> message, nothing copied
  d.querySelector('#tabs button[data-tab=r]').click();
  $('sharebtn').click();assert.ok(/Ingen är i mål/.test($('toast').textContent));
  // Finish everyone -> finish sheet with podium, confetti, results button
  d.querySelector('#tabs button[data-tab=t]').click();
  forward(2100);tile('Anna').click();forward(2100);tile('Anna').click();   // run out, finish
  for(const n of['Bo','Cia']){tile(n).click();forward(2100);tile(n).click();forward(2100);tile(n).click();forward(2100)}
  assert.strictEqual($('clocknote').textContent,'Alla klara');
  assert.ok(!$('sheetwrap').hidden,'finish sheet open');
  assert.ok(d.querySelector('#sheetbody .podium .p1'));assert.ok(d.querySelectorAll('#sheetbody .fcard').length===3);
  assert.ok(!$('showresbtn').hidden);assert.ok($('passbtn').hidden);
  w.close();
})();
