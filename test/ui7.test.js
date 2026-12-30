const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://klubb.example/'});
const w=dom.window,d=w.document;
const $=id=>d.getElementById(id);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
assert.strictEqual(typeof w.claude,'undefined','ingen Claude-global ska behövas');
const calls=[];let mode='ok',online=true;
w.fetch=async(url,opt)=>{
  const b=JSON.parse(opt.body);calls.push({url,b,method:opt.method});
  if(!online)throw new TypeError('Failed to fetch');
  if(mode==='token')return{json:async()=>({ok:false,error:'Fel arkivnyckel.'})};
  if(mode==='html')return{json:async()=>{throw new SyntaxError('Unexpected token <')}};
  if(b.test)return{json:async()=>({ok:true,fil:'SLK Resultatarkiv'})};
  return{json:async()=>({ok:true,added:b.rows.length,replaced:0,firstRow:2})};
};
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
const btn=t=>[...d.querySelectorAll('button')].find(b=>b.textContent===t);
const sheetBtn=t=>[...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent===t);
(async()=>{
  await sleep(60);
  // inte kopplat än
  assert.match($('arkstat').textContent,/inte kopplat/);
  assert.strictEqual($('arkbtn').textContent,'Koppla arkivet');
  assert.strictEqual($('dlbtn').hidden,false,'CSV-knappen ska alltid synas');
  // koppla
  $('arkset').click();await sleep(30);
  const ins=[...d.querySelectorAll('#sheetbody input')];
  ins[0].value='https://script.google.com/macros/s/AKx/exec';ins[1].value='hemlig';
  mode='html';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/publicerat för alla/);
  mode='token';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/Fel arkivnyckel/);
  mode='ok';sheetBtn('Testa anslutningen').click();await sleep(30);
  assert.match(d.querySelector('#sheetbody .hint:last-of-type').textContent,/SLK Resultatarkiv/);
  assert.strictEqual(calls[calls.length-1].b.token,'hemlig');assert.strictEqual(calls[calls.length-1].b.test,true);
  sheetBtn('Spara').click();await sleep(450);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('slk-arkiv-v1')).token,'hemlig');
  assert.strictEqual($('arkbtn').textContent,'Spara i arkivet');
  // en tävling med två personer, auto-spara när alla är i mål
  for(const n of['Anna','Bo']){$('newname').value=n;$('addbtn').click()}
  $('startbtn').click();await sleep(60);
  const before=calls.length;
  const tap=async n=>{tile(n).click();await sleep(2150)};
  await tap('Anna');await tap('Anna');await tap('Anna');
  assert.strictEqual(calls.length,before,'inget skickas innan alla är klara');
  await tap('Bo');await tap('Bo');
  online=false;await tap('Bo');           // sista målgången utan uppkoppling
  await sleep(100);
  assert.ok(calls.length>before,'auto-sparande försökte');
  assert.match($('arkstat').textContent,/Väntar på att sparas/);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('slk-arkiv-ko-v1')).length,1,'ligger i kön');
  // uppkoppling tillbaka -> kön töms
  online=true;w.dispatchEvent(new w.Event('online'));await sleep(100);
  assert.strictEqual(JSON.parse(w.localStorage.getItem('slk-arkiv-ko-v1')).length,0);
  assert.match($('arkstat').textContent,/Sparad i arkivet kl\./);
  const last=calls[calls.length-1].b;
  assert.strictEqual(last.rows.length,2);assert.strictEqual(last.rows[0][10],'Mål');assert.strictEqual(last.rows[0][1],'Supersprint');
  assert.strictEqual(last.id,String(JSON.parse(w.localStorage.getItem('slk-tid-triathlon-v1')).start));
  assert.strictEqual(calls[calls.length-1].url,'https://script.google.com/macros/s/AKx/exec');
  // manuell omsändning ersätter (samma id)
  const n0=calls.length;btn('Spara i arkivet').click();await sleep(100);
  assert.strictEqual(calls.length,n0+1);assert.strictEqual(calls[calls.length-1].b.id,last.id);
  console.log('UI7-TEST OK');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
