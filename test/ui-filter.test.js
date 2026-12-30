const assert=require('assert');
const {openApp,sleep}=require('./helpers/app.js');
const {w,d,$,forward}=openApp();
const names=()=>[...d.querySelectorAll('#grid .tile .nm')].map(e=>e.textContent);
const chip=t=>[...d.querySelectorAll('#counts .cnt')].find(c=>c.textContent.startsWith(t));
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo','Cia','Dan']){$('newname').value=n;$('addbtn').click()}
  $('startbtn').click();
  const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
  tile('Anna').click();await sleep(10);       // Anna -> cycling
  tile('Bo').click();                          // Bo -> cycling
  assert.ok(chip('Alla 4'));assert.ok(chip('Simmar 2'));assert.ok(chip('Cyklar 2'));
  chip('Cyklar').click();
  assert.deepStrictEqual(names().sort(),['Anna','Bo']);
  assert.ok(chip('Cyklar').classList.contains('on'));
  chip('Simmar').click();                      // switches filter
  assert.deepStrictEqual(names().sort(),['Cia','Dan']);
  chip('Simmar').click();                      // a second click turns it off
  assert.strictEqual(names().length,4);
  chip('Springer').click();
  assert.ok(/Ingen i den gruppen/.test(d.querySelector('#grid').textContent));
  chip('Alla').click();
  assert.strictEqual(names().length,4);
  // filter + tap: anyone leaving the group disappears at once
  chip('Simmar').click();
  tile('Cia').click();
  assert.deepStrictEqual(names().sort(),['Dan'],'Cia has left the swim group');
  w.close();
})();
