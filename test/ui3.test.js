const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'});
const w=dom.window,d=w.document;w.claude={use:async()=>null};
const $=id=>d.getElementById(id);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const names=()=>[...d.querySelectorAll('#grid .tile .nm')].map(e=>e.textContent);
const chip=t=>[...d.querySelectorAll('#counts .cnt')].find(c=>c.textContent.startsWith(t));
(async()=>{
  await sleep(50);
  for(const n of['Anna','Bo','Cia','Dan']){$('newname').value=n;$('addbtn').click()}
  $('startbtn').click();
  const tile=n=>[...d.querySelectorAll('#grid .tile')].find(t=>t.querySelector('.nm').textContent===n);
  tile('Anna').click();await sleep(10);       // Anna -> cyklar
  tile('Bo').click();                          // Bo -> cyklar
  assert.ok(chip('Alla 4'));assert.ok(chip('Simmar 2'));assert.ok(chip('Cyklar 2'));
  chip('Cyklar').click();
  assert.deepStrictEqual(names().sort(),['Anna','Bo']);
  assert.ok(chip('Cyklar').classList.contains('on'));
  chip('Simmar').click();                      // byter filter
  assert.deepStrictEqual(names().sort(),['Cia','Dan']);
  chip('Simmar').click();                      // andra klicket stänger av
  assert.strictEqual(names().length,4);
  chip('Springer').click();
  assert.ok(/Ingen i den gruppen/.test(d.querySelector('#grid').textContent));
  chip('Alla').click();
  assert.strictEqual(names().length,4);
  // filter + tryck: de som tappas ur gruppen försvinner direkt
  chip('Simmar').click();
  tile('Cia').click();
  assert.deepStrictEqual(names().sort(),['Dan'],'Cia har lämnat simgruppen');
  console.log('UI3-TEST OK');process.exit(0);
})().catch(e=>{console.error('FEL',e);process.exit(1)});
