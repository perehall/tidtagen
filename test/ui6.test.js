const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
const w=dom.window,d=w.document;w.claude={use:async()=>null};
const $=id=>d.getElementById(id);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
const pill=n=>tile(n).querySelector('.dpill');
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo','Cia']){$('newname').value=n;$('addbtn').click()}
  assert.strictEqual(pill('Anna').textContent,'Supersprint','standard = första distansen');
  assert.strictEqual($('distsum').textContent,'Supersprint 3 · Sprint 0');
  pill('Bo').click();pill('Cia').click();                // -> Sprint
  assert.strictEqual(pill('Bo').textContent,'Sprint');
  assert.strictEqual($('distsum').textContent,'Supersprint 1 · Sprint 2');
  // pillklick växlar distans men ändrar inte Med/Inte med
  assert.ok(!tile('Bo').classList.contains('off'));
  // ny distans via hantera-sheet; nya namn får senast använda distans
  $('distbtn').click();
  const ni=d.querySelector('#sheetbody input[placeholder^="Ny distans"]');ni.value='Olympisk';
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Lägg till').click();
  assert.strictEqual(d.querySelectorAll('#sheetbody .srow').length,4);   // 3 distanser + rad för ny
  [...d.querySelectorAll('#sheetbody button')].find(b=>b.textContent==='Klar').click();
  pill('Cia').click();assert.strictEqual(pill('Cia').textContent,'Olympisk');
  pill('Cia').click();assert.strictEqual(pill('Cia').textContent,'Supersprint','cyklar runt');
  pill('Cia').click();pill('Cia').click();pill('Cia').click(); // tillbaka till Supersprint, nu Sprint -> Olympisk -> SS
  $('newname').value='Dan';$('addbtn').click();
  assert.strictEqual(pill('Dan').textContent,'Supersprint','senast använda distans');
  // pall per distans ska tåla att bara en distans är i bruk: ställ Cia = Olympisk, Dan = Sprint
  while(pill('Cia').textContent!=='Olympisk')pill('Cia').click();
  while(pill('Dan').textContent!=='Sprint')pill('Dan').click();
  $('startbtn').click();
  // under loppet: koder och distansfilter
  assert.ok(tile('Anna').querySelector('.dcode'));
  assert.strictEqual(tile('Cia').querySelector('.dcode').textContent,'OLY');
  assert.ok(!$('dist').hidden);
  assert.ok(!tile('Anna').querySelector('.dpill'),'ingen pill under loppet');
  const chips=[...d.querySelectorAll('#dist .chip')].map(c=>c.textContent);
  assert.deepStrictEqual(chips,['Alla distanser','Supersprint 1','Sprint 2','Olympisk 1']);
  [...d.querySelectorAll('#dist .chip')][2].click();     // Sprint
  assert.deepStrictEqual([...d.querySelectorAll('#grid .tile .nm')].map(e=>e.textContent).sort(),['Bo','Dan']);
  assert.ok([...d.querySelectorAll('#counts .cnt')][0].textContent==='Alla 2','räknarna följer distansfiltret');
  [...d.querySelectorAll('#dist .chip')][0].click();
  assert.strictEqual(d.querySelectorAll('#grid .tile').length,4);
  // lopp: alla klara, resultat per distans
  for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  await sleep(2100);for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  await sleep(2100);for(const n of['Anna','Bo','Cia','Dan']){tile(n).click()}
  assert.strictEqual($('clocknote').textContent,'Alla klara');
  const heads=[...d.querySelectorAll('#sheetbody .dhead')].map(e=>e.textContent);
  assert.deepStrictEqual(heads,['Supersprint','Sprint','Olympisk'],'pall per distans i målgångsvyn');
  assert.strictEqual(d.querySelectorAll('#sheetbody .podium').length,3);
  const rh=[...d.querySelectorAll('#restables .dhead')].map(e=>e.textContent);
  assert.deepStrictEqual(rh,['Supersprint','Sprint','Olympisk']);
  assert.strictEqual(d.querySelectorAll('#restables table').length,3);
  console.log('UI6-TEST OK');process.exit(0);
})().catch(e=>{console.error('FEL',e);process.exit(1)});
