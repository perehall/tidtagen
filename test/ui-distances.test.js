const assert=require('assert');
const {openApp,sleep}=require('./helpers/app.js');
const {w,d,$,forward}=openApp();
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
const pill=n=>tile(n).querySelector('.dpill');
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo','Cia']){$('newname').value=n;$('addbtn').click()}
  assert.strictEqual(pill('Anna').textContent,'Supersprint','default = first distance');
  assert.strictEqual($('distsum').textContent,'Supersprint 3 · Sprint 0');
  pill('Bo').click();pill('Cia').click();                // -> Sprint
  assert.strictEqual(pill('Bo').textContent,'Sprint');
  assert.strictEqual($('distsum').textContent,'Supersprint 1 · Sprint 2');
  // tapping the pill changes distance but not whether the person takes part
  assert.ok(!tile('Bo').classList.contains('off'));
  // new distance via the sheet; new names get the most recently used distance
  $('distbtn').click();
  const ni=d.querySelector('#sheetbody input[placeholder^="Ny distans"]');ni.value='Olympisk';
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Lägg till').click();
  assert.strictEqual(d.querySelectorAll('#sheetbody .srow').length,4);   // 3 distances + a row for a new one
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Klar').click();
  pill('Cia').click();assert.strictEqual(pill('Cia').textContent,'Olympisk');
  pill('Cia').click();assert.strictEqual(pill('Cia').textContent,'Supersprint','cycles around');
  pill('Cia').click();pill('Cia').click();pill('Cia').click(); // full cycle: Sprint -> Olympisk -> Supersprint
  $('newname').value='Dan';$('addbtn').click();
  assert.strictEqual(pill('Dan').textContent,'Supersprint','most recently used distance');
  // use all three distances: set Cia = Olympisk, Dan = Sprint
  while(pill('Cia').textContent!=='Olympisk')pill('Cia').click();
  while(pill('Dan').textContent!=='Sprint')pill('Dan').click();
  $('startbtn').click();
  // during the race: codes and distance filter
  assert.ok(tile('Anna').querySelector('.dcode'));
  assert.strictEqual(tile('Cia').querySelector('.dcode').textContent,'OLY');
  assert.ok(!$('dist').hidden);
  assert.ok(!tile('Anna').querySelector('.dpill'),'no pill during the race');
  const chips=[...d.querySelectorAll('#dist .chip')].map(c=>c.textContent);
  assert.deepStrictEqual(chips,['Alla distanser','Supersprint 1','Sprint 2','Olympisk 1']);
  [...d.querySelectorAll('#dist .chip')][2].click();     // Sprint
  assert.deepStrictEqual([...d.querySelectorAll('#grid .tile .nm')].map(e=>e.textContent).sort(),['Bo','Dan']);
  assert.ok([...d.querySelectorAll('#counts .cnt')][0].textContent==='Alla 2','the counters follow the distance filter');
  [...d.querySelectorAll('#dist .chip')][0].click();
  assert.strictEqual(d.querySelectorAll('#grid .tile').length,4);
  // race: everyone done, results per distance
  for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  forward(2100);for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  forward(2100);for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  assert.strictEqual($('clocknote').textContent,'Alla klara');
  const heads=[...d.querySelectorAll('#sheetbody .dhead')].map(e=>e.textContent);
  assert.deepStrictEqual(heads,['Supersprint','Sprint','Olympisk'],'podium per distance in the finish sheet');
  assert.strictEqual(d.querySelectorAll('#sheetbody .podium').length,3);
  const rh=[...d.querySelectorAll('#restables .dhead')].map(e=>e.textContent);
  assert.deepStrictEqual(rh,['Supersprint','Sprint','Olympisk']);
  assert.strictEqual(d.querySelectorAll('#restables table').length,3);
  w.close();
})();
