const assert=require('assert');
const {openApp,sleep}=require('./helpers/app.js');
const {w,d,$,forward}=openApp();
const tiles=()=>[...d.querySelectorAll('#grid .tile')];
const tile=n=>tiles().find(t=>t.querySelector('.nm').textContent===n);
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  assert.ok(tile('Anna').querySelector('.ic svg'),'icon before the start');
  $('startbtn').click();
  assert.ok(tile('Anna').classList.contains('s0'));
  assert.ok(tile('Anna').querySelector('.ic svg'));
  assert.ok(d.querySelectorAll('#counts svg').length>=3,'icons in the counters');
  forward(1100);
  tile('Anna').click();                         // bike out -> cycling
  assert.ok(tile('Anna').classList.contains('s1'));
  assert.ok(/^Cyklar \d+:\d\d$/.test(tile('Anna').querySelector('.st').textContent));
  // DNF mode
  $('dnfbtn').click();
  assert.ok(d.querySelector('.tile.dm'));
  tile('Bo').click();
  assert.ok(/^DNF/.test(tile('Bo').querySelector('.st').textContent));
  assert.ok(tile('Bo').classList.contains('dnf'));
  assert.ok(!$('dnfbtn').classList.contains('on'),'DNF mode is off after a selection');
  // a normal tap on a DNF person gives a toast, no log entry
  const before=d.querySelectorAll('#log .lrow').length;
  tile('Bo').click();
  assert.strictEqual(d.querySelectorAll('#log .lrow').length,before);
  assert.notStrictEqual($('clocknote').textContent,'Alla klara','the clock is running: Anna is not done');
  forward(2100);
  tile('Anna').click();  // run out
  forward(2100);
  tile('Anna').click();  // finish (outside the 2 s guard)
  assert.strictEqual($('clocknote').textContent,'Alla klara');assert.ok(!$('sheetwrap').hidden,'the finish sheet opens');
  assert.ok($('clock').classList.contains('done'));
  const frozen=$('clock').textContent;forward(1200);
  assert.strictEqual($('clock').textContent,frozen,'the clock has stopped');
  // results: Bo DNF last
  const rows=[...d.querySelectorAll('#restables tr')].map(r=>r.children[0].textContent);
  assert.deepStrictEqual(rows.slice(1),['1','DNF']);
  assert.ok(d.querySelector('#restables td.dnf'));
  // Undo removes the latest action (Anna's finish), the DNF remains and the clock runs again
  $('undobtn').click();
  const s=JSON.parse(w.localStorage.getItem('tidtagen-race-v1'));
  assert.strictEqual(s.dnf.length,1);assert.strictEqual(s.events.length,2);
  assert.strictEqual($('clocknote').textContent,'1 av 2 klara');
  w.close();
})();
