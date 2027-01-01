const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'..','archive-script','Code.gs'),'utf8').replace(/^const /gm,'var ');
// Fake spreadsheet: rows 1..1501, columns 1..24
const grid=Array.from({length:1502},()=>Array(26).fill(''));
grid[1][3]='Namn';
function range(r,c,nr,nc){nr=nr||1;nc=nc||1;return{
  getValues:()=>{const o=[];for(let i=0;i<nr;i++)o.push(grid[r+i].slice(c-1,c-1+nc));return o},
  getDisplayValues:()=>range(r,c,nr,nc).getValues().map(row=>row.map((v,j)=>display(v,c+j))),
  getSheet:()=>sheet,getColumn:()=>c,getRow:()=>r,getLastRow:()=>r+nr-1,
  setValues:v=>{v.forEach((row,i)=>row.forEach((x,j)=>{grid[r+i][c-1+j]=x}));return range(r,c,nr,nc)},
  setValue:v=>{grid[r][c-1]=v;return range(r,c,nr,nc)},
  clearContent:()=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)grid[r+i][c-1+j]='';return range(r,c,nr,nc)},
  setNumberFormat:()=>range(r,c,nr,nc)}}
// dates and times are stored as numbers and shown as text, as in the real sheet
const hms=v=>{const s=Math.round(v*86400),p=n=>String(n).padStart(2,'0');return Math.floor(s/3600)+':'+p(Math.floor(s%3600/60))+':'+p(s%60)};
const display=(v,col)=>typeof v!=='number'?String(v):col===1?new Date((v-25569)*86400000).toISOString().slice(0,10):col>=5&&col<=10?hms(v):String(v);
const sheet={getRange:range,getName:()=>'Resultat'};
const g={SpreadsheetApp:{getActive:()=>({getName:()=>'SLK Resultatarkiv',getSheetByName:n=>n==='Resultat'?sheet:n==='Klubbmästare'?championSheet:null}),flush(){}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>({t,setMimeType(){return this}}),MimeType:{JSON:1}}};
let championSheet=null;
let key=null,member=null;
const PropertiesService={getScriptProperties:()=>({getProperty:n=>n==='ACCESS_KEY'?key:n==='MEMBER_CODE'?member:null})};
const f=new Function('PropertiesService','SpreadsheetApp','LockService','ContentService',src+';return{doPost,doGet,onEdit}')(PropertiesService,g.SpreadsheetApp,g.LockService,g.ContentService);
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

// ---- Public results
key='secret';grid.forEach((r,i)=>{if(i>1)r.fill('')});
const race=[R('2027-06-09','Sprint','1','Anna','0:05:00','','0:15:00','','0:10:00','0:30:00','Mål'),
 R('2027-06-09','Sprint','2','Bo','0:05:00','','0:16:00','','0:10:00','0:31:00','Mål'),
 R('2027-06-09','Sprint','','Eva','0:05:00','','','','','','DNF')];
post({token:'secret',id:'7',rows:race});
grid[2][12]=13;
let pub=JSON.parse(f.doGet().t);
assert.strictEqual(pub.ok,true);assert.strictEqual(pub.unreadable,0);
assert.deepStrictEqual(pub.results[0],{date:'2027-06-09',distance:'Sprint',place:1,name:'Anna',splits:['0:05:00','','0:15:00','','0:10:00'],total:'0:30:00',status:'Mål',points:13});
assert.deepStrictEqual([pub.results.length,pub.results[2].place,pub.results[2].total],[3,null,'']);
assert.deepStrictEqual(pub.champions,[],'the champions sheet is optional');
const list=[['2027','Sprint','Dam',' Anna ','0:30:00'],['','','','',''],['2027','Olympisk','','','']];
championSheet={getLastRow:()=>1+list.length,getRange:(r,c,nr,nc)=>({getDisplayValues:()=>list.slice(r-2,r-2+nr).map(x=>x.slice(c-1,c-1+nc))})};
assert.deepStrictEqual(JSON.parse(f.doGet().t).champions,[{year:2027,distance:'Sprint',category:'Dam',name:'Anna',time:'0:30:00'}]);
championSheet={getLastRow:()=>1};assert.deepStrictEqual(JSON.parse(f.doGet().t).champions,[],'only headings');
assert.ok(!f.doGet().t.includes('secret'),'the key is never returned');

// ---- Corrections by hand
const edit=(row,col,v)=>{grid[row][col-1]=v;f.onEdit({range:range(row,col)})};
edit(3,10,(29*60)/86400);                       // Bo's total corrected to 0:29:00
assert.deepStrictEqual([grid[2][2],grid[3][2],grid[4][2]],[2,1,''],'places follow the corrected time');
assert.deepStrictEqual([grid[2][23],grid[3][23]],['7','7 rättad']);
edit(3,10,(28*60)/86400);assert.strictEqual(grid[3][23],'7 rättad','marked only once');
let refused=post({token:'secret',id:'7',rows:race});
assert.deepStrictEqual([refused.ok,refused.locked],[false,true]);
assert.strictEqual(display(grid[3][9],10),'0:28:00','the correction is kept');
edit(4,11,'Mål');assert.strictEqual(grid[4][2],'','no place without a total time');
edit(2,10,(28*60)/86400);assert.deepStrictEqual([grid[2][2],grid[3][2]],[2,1],'equal times keep their order');
grid[3][23]='7';grid[2][23]='7';grid[4][23]='7'; // removing the mark allows the app to overwrite again
assert.strictEqual(post({token:'secret',id:'7',rows:race}).ok,true);
edit(1,3,'Placering');assert.strictEqual(grid[2][23],'7','editing the heading marks nothing');
grid[3][0]='9 juni';pub=JSON.parse(f.doGet().t);assert.deepStrictEqual([pub.results.length,pub.unreadable],[2,1]);

// ---- Member code
const read=code=>post({action:'results',code});
assert.strictEqual(read('anything').ok,true,'open without a code in the script properties');
member=' Jogersö27 ';
for(const answer of[JSON.parse(f.doGet().t),read(),read(''),read(null),read('fel'),read('secret')])
  assert.deepStrictEqual(answer,{ok:false,codeRequired:true,error:'Medlemskod krävs.'},'nothing is sent without the code');
assert.strictEqual(read(' jogersÖ27').results.length,2,'capital letters and spaces do not matter');
assert.match(post({token:'Jogersö27',id:'8',rows:race}).error,/Fel arkivnyckel/,'the member code cannot save');
assert.strictEqual(post({token:'secret',test:true}).ok,true,'the app is not affected');
assert.match(JSON.parse(f.doPost({postData:{contents:'{'}}).t).error,/Skriptfel/);
member='  ';assert.strictEqual(JSON.parse(f.doGet().t).ok,true,'an empty code leaves the page open');
