const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'..','archive-script','Code.gs'),'utf8').replace(/^const /gm,'var ');
// Fake spreadsheet: rows 1..1501, columns 1..24
const grid=Array.from({length:1502},()=>Array(26).fill(''));
grid[1][3]='Namn';
function range(r,c,nr,nc){nr=nr||1;nc=nc||1;return{
  getValues:()=>{const o=[];for(let i=0;i<nr;i++)o.push(grid[r+i].slice(c-1,c-1+nc));return o},
  setValues:v=>{v.forEach((row,i)=>row.forEach((x,j)=>{grid[r+i][c-1+j]=x}));return range(r,c,nr,nc)},
  setValue:v=>{grid[r][c-1]=v;return range(r,c,nr,nc)},
  clearContent:()=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)grid[r+i][c-1+j]='';return range(r,c,nr,nc)},
  setNumberFormat:()=>range(r,c,nr,nc)}}
const sheet={getRange:range};
const g={SpreadsheetApp:{getActive:()=>({getName:()=>'SLK Resultatarkiv',getSheetByName:n=>n==='Resultat'?sheet:null}),flush(){}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>({t,setMimeType(){return this}}),MimeType:{JSON:1}}};
let key=null;
const PropertiesService={getScriptProperties:()=>({getProperty:n=>n==='ACCESS_KEY'?key:null})};
const f=new Function('PropertiesService','SpreadsheetApp','LockService','ContentService',src+';return{doPost}')(PropertiesService,g.SpreadsheetApp,g.LockService,g.ContentService);
const post=o=>JSON.parse(f.doPost({postData:{contents:JSON.stringify(o)}}).t);
const R=(d,dist,pl,n,s,t1,c,t2,l,tot,st)=>[d,dist,pl,n,s,t1,c,t2,l,tot,st];
const rows1=[R('2027-06-09','Supersprint','1','Anna','0:05:30','','0:15:00','','0:10:20','0:30:50','Mål'),R('2027-06-09','Sprint','','Eva','0:08:20','','','','','','DNF')];
// without a key in the script properties nothing is accepted, not even an empty token
for(const token of['','null',undefined])assert.match(post({token,id:'1',rows:rows1}).error,/Arkivnyckel saknas/);
key='secret';
assert.deepStrictEqual(post({token:'wrong',id:'1',rows:rows1}),{ok:false,error:'Fel arkivnyckel.'});
assert.strictEqual(post({token:'secret',test:true}).file,'SLK Resultatarkiv');
let r=post({token:'secret',id:'111',rows:rows1});
assert.deepStrictEqual([r.ok,r.added,r.replaced,r.firstRow],[true,2,0,2]);
assert.strictEqual(grid[2][0],Math.round(Date.UTC(2027,5,9)/86400000)+25569);
assert.strictEqual(grid[2][2],1); assert.strictEqual(grid[3][2],''); assert.strictEqual(grid[2][3],'Anna');
assert.ok(Math.abs(grid[2][9]-(30*60+50)/86400)<1e-12); assert.strictEqual(grid[3][9],''); assert.strictEqual(grid[3][10],'DNF');
assert.strictEqual(grid[2][23],'111'); assert.strictEqual(grid[1][23],'Import-ID');
// a new race is placed after
r=post({token:'secret',id:'222',rows:[R('2027-06-16','Sprint','1','Bo','0:06:00','0:01:00','0:20:00','0:00:50','0:12:00','0:39:50','Mål')]});
assert.strictEqual(r.firstRow,4);
// the same id again replaces, the other race is untouched
r=post({token:'secret',id:'111',rows:rows1.concat([R('2027-06-09','Sprint','1','Cia','0:06:00','','0:20:00','','0:12:00','0:38:00','Mål')])});
assert.deepStrictEqual([r.ok,r.added,r.replaced,r.firstRow],[true,3,2,5]);
assert.strictEqual(grid[2][3],''); assert.strictEqual(grid[4][3],'Bo'); assert.strictEqual(grid[5][3],'Anna');
// bad input
assert.match(post({token:'secret',id:'3',rows:[R('9 juni','S','1','X','','','','','','','Mål')]}).error,/Ogiltigt datum/);
assert.match(post({token:'secret',id:'3',rows:[R('2027-06-09','S','1','X','12:34','','','','','','Mål')]}).error,/Ogiltig tid/);
assert.match(post({token:'secret',id:'3',rows:[R('2027-06-09','S','1','X','','','','','','','Klar')]}).error,/Okänd status/);
assert.match(post({token:'secret',rows:rows1}).error,/id saknas/);
assert.strictEqual(post({token:'secret',id:'3',rows:[]}).ok,false);
// full
for(let i=0;i<1499;i++)grid[2+i][3]='x';
assert.match(post({token:'secret',id:'9',rows:rows1}).error,/fullt/);
// if a resend does not fit, the old rows remain
grid.forEach((r,i)=>{if(i>1)r.fill('')});
assert.strictEqual(post({token:'secret',id:'1',rows:[rows1[0]]}).firstRow,2);
for(let i=3;i<=1500;i++)grid[i][3]='x';
assert.match(post({token:'secret',id:'1',rows:[rows1[0],rows1[0]]}).error,/fullt/);
assert.strictEqual(grid[2][3],'Anna');
// a changed key takes effect at once
key='changed';
assert.strictEqual(post({token:'secret',test:true}).ok,false);
assert.strictEqual(post({token:'changed',test:true}).ok,true);
