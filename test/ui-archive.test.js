const assert=require('assert');
const {openApp,sleep}=require('./helpers/app.js');
const {w,d,$,forward}=openApp();
const calls=[];let mode='ok',online=true;
w.fetch=async(url,opt)=>{
  const b=JSON.parse(opt.body);calls.push({url,b,method:opt.method});
  if(!online)throw new TypeError('Failed to fetch');
  if(mode==='token')return{json:async()=>({ok:false,error:'Fel arkivnyckel.'})};
  if(mode==='html')return{json:async()=>{throw new SyntaxError('Unexpected token <')}};
  if(b.test)return{json:async()=>({ok:true,file:'SLK Resultatarkiv'})};
  return{json:async()=>({ok:true,added:b.rows.length,replaced:0,firstRow:2})};
};
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
const btn=t=>[...d.querySelectorAll('button')].find(b=>b.textContent===t);
const sheetBtn=t=>[...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent===t);
(async()=>{
  await sleep(60);
  // not connected yet
  assert.match($('archivestatus').textContent,/inte kopplat/);
  assert.strictEqual($('archivebtn').textContent,'Koppla arkivet');
  assert.strictEqual($('dlbtn').hidden,false,'the CSV button should always be visible');
  // connect
  $('archivesettings').click();await sleep(30);
  const ins=[...d.querySelectorAll('#sheetbody input')];
  ins[0].value='https://script.google.com/macros/s/AKx/exec';ins[1].value='secret';
  mode='html';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/publicerat för alla/);
  mode='token';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/Fel arkivnyckel/);
  mode='ok';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/SLK Resultatarkiv/);
  assert.strictEqual(calls[calls.length-1].b.token,'secret');assert.strictEqual(calls[calls.length-1].b.test,true);
  sheetBtn('Spara').click();await sleep(450);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('tidtagen-archive-v1')).token,'secret');
  assert.strictEqual($('archivebtn').textContent,'Spara i arkivet');
  // a race with two people, auto-save when everyone has finished
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  $('startbtn').click();await sleep(60);
  const before=calls.length;
  const tap=async n=>{tile(n).click();forward(2150)};
  await tap('Anna');await tap('Anna');await tap('Anna');
  assert.strictEqual(calls.length,before,'nothing is sent before everyone is done');
  await tap('Bo');await tap('Bo');
  online=false;await tap('Bo');           // last finish while offline
  await sleep(100);
  assert.ok(calls.length>before,'auto-save was attempted');
  assert.match($('archivestatus').textContent,/Väntar på att sparas/);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('tidtagen-archive-queue-v1')).length,1,'is in the queue');
  // back online -> the queue is emptied
  online=true;w.dispatchEvent(new w.Event('online'));await sleep(100);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('tidtagen-archive-queue-v1')).length,0);
  assert.match($('archivestatus').textContent,/Sparad i arkivet kl\./);
  const last=calls[calls.length-1].b;
  assert.strictEqual(last.rows.length,2);assert.strictEqual(last.rows[0][10],'Mål');assert.strictEqual(last.rows[0][1],'Supersprint');
  assert.strictEqual(last.id,String(JSON.parse(w.localStorage.getItem('tidtagen-race-v1')).start));
  assert.strictEqual(calls[calls.length-1].url,'https://script.google.com/macros/s/AKx/exec');
  // a manual resend replaces (same id)
  const n0=calls.length;btn('Spara i arkivet').click();await sleep(100);
  assert.strictEqual(calls.length,n0+1);assert.strictEqual(calls[calls.length-1].b.id,last.id);
  w.close();
})();
