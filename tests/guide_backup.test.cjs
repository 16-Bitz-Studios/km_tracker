const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const src=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
function memoryDB(){
 const stores=new Map();let fail=0;
 return {
  objectStoreNames:{contains:key=>stores.has(key)},createObjectStore(key,opts={}){stores.set(key,{rows:new Map(),keyPath:opts.keyPath});},
  failNext(n){fail=n;},rows(key){return stores.get(key).rows;},
  transaction(names,mode){
   names=Array.isArray(names)?names:[names];const staged=new Map(names.map(n=>[n,new Map(stores.get(n).rows)]));
   let pending=0,done=false;
   const tx={error:null,objectStore(n){
    const map=staged.get(n),keyPath=stores.get(n).keyPath;
    function request(value){const req={};pending++;queueMicrotask(()=>{req.result=value;req.onsuccess?.();pending--;});return req;}
    return {get:k=>request(map.get(k)),getAll:()=>request([...map.values()]),put(v,k=v?.[keyPath]){map.set(k,v);return request(k);},delete(k){map.delete(k);return request(undefined);},clear(){map.clear();return request(undefined);}};
   }};
   function complete(){if(pending){setTimeout(complete,0);return;}if(done)return;done=true;if(mode==='readwrite'&&fail>0){fail--;tx.error=Object.assign(Error('Storage quota exceeded'),{name:'QuotaExceededError'});tx.onerror?.();tx.onabort?.();return;}if(mode==='readwrite')for(const [n,rows] of staged)stores.get(n).rows=rows;tx.oncomplete?.();}
   setTimeout(complete,0);return tx;
  }
 };
}
const backupDB=memoryDB(),main=memoryDB();for(const name of ['companies','trips','expenses','receipts','settings','audit'])main.createObjectStore(name,{keyPath:'id'});
const indexedDB={open(){const req={result:backupDB};queueMicrotask(()=>{if(!backupDB.objectStoreNames.contains('snapshots'))req.onupgradeneeded?.();req.onsuccess?.();});return req;}};
const notices=[],local=new Map();
const context=vm.createContext({Blob,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,crypto:webcrypto,structuredClone,Date,Intl,console:{warn(){},error(){}},indexedDB,
 document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:{classList:{add(){},remove(){}}}},
 window:{},navigator:{onLine:true},localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)},
 alert:m=>notices.push(m),confirm:()=>true,setTimeout,clearTimeout,requestAnimationFrame:fn=>fn(),main});
vm.runInContext(src('app.js').replace(/\binit\(\);\s*$/,''),context);
vm.runInContext(src('tutorial.js'),context);
vm.runInContext(src('local_backup.js'),context);
vm.runInContext("state.db=main;closeDialog=()=>{};toast=m=>{};",context);
const run=code=>vm.runInContext(code,context);
async function inspect(record){
 const zip=run('readZip');const bytes=new Uint8Array(await record.blob.arrayBuffer()),files=zip(bytes);
 return {data:JSON.parse(new TextDecoder().decode(files.get('data.json'))),files};
}
(async()=>{
 assert.equal(run("makeCRC(new TextEncoder().encode('123456789'))"),0xcbf43926);
 run("state.trips=[{id:'t1',start_km:100,end_km:200,date:today()}];state.expenses=[{id:'e1',receipt_id:'r1',amount:85.5}];state.receipts=[{id:'r1',name:'test.pdf',mime:'application/pdf',size:7,blob:new Blob(['receipt'])}];state.settings=[{id:'test',value:42}];state.audit=[{id:'a1'}]");
 await run('LOCAL_BACKUP.changed()');
 let first=backupDB.rows('snapshots').get('latest');assert.ok(first.blob.size>0);
 let result=await inspect(first);assert.equal(result.data.trips.length,1);assert.equal(result.data.expenses[0].amount,85.5);assert.equal(new TextDecoder().decode(result.files.get('receipts/r1/test.pdf')),'receipt');
 assert.equal(result.data.settings[0].value,42);
 // Captures made before async ZIP construction preserve the matching receipt binaries.
 const a=run("state.trips=state.trips.concat({id:'t2',start_km:200,end_km:300});LOCAL_BACKUP.changed()");
 const b=run("state.receipts=[{id:'r2',name:'new.pdf',mime:'application/pdf',size:3,blob:new Blob(['new'])}];state.expenses=[{id:'e2',receipt_id:'r2'}];LOCAL_BACKUP.changed()");
 await Promise.all([a,b]);
 let previous=backupDB.rows('snapshots').get('previous'),latest=backupDB.rows('snapshots').get('latest');
 assert.equal((await inspect(previous)).data.receipts[0].id,'r1');assert.equal((await inspect(latest)).data.receipts[0].id,'r2');
 assert.equal(new TextDecoder().decode((await inspect(latest)).files.get('receipts/r2/new.pdf')),'new');
 await run('LOCAL_BACKUP.changed()');assert.equal(backupDB.rows('snapshots').get('latest').revision,latest.revision);assert.equal(backupDB.rows('snapshots').get('previous').revision,previous.revision);
 // Atomic quota failure retains the old backup.
 backupDB.failNext(2);
 await run("state.trips=state.trips.concat({id:'t3'});LOCAL_BACKUP.changed()");
 assert.equal(backupDB.rows('snapshots').get('latest').revision,latest.revision);
 assert.match(run('LOCAL_BACKUP.panel()'),/NEEDS ATTENTION/);
 // Retry with sufficient space, then restore an actual archive with binary receipt.
 await run('LOCAL_BACKUP.changed()');
 assert.equal((await inspect(backupDB.rows('snapshots').get('latest'))).data.trips.length,3);
 context.restoreFile=first.blob;
 await run("restoreBackup(restoreFile,{cloudApproved:true,notify:false})");
 assert.equal(run('state.trips.length'),1);assert.equal(run('state.receipts[0].id'),'r1');
 assert.equal(await run('state.receipts[0].blob.text()'),'receipt');
 // Native routeSubmit must intercept practice records before any real save.
 run("saveTrip=async()=>{throw Error('real trip save called')};saveExpense=async()=>{throw Error('real expense save called')};");
 const element=v=>({value:String(v)}),check=v=>({checked:v});
 context.practiceForm={id:'trip-form',dataset:{guidePractice:'work-start',id:'sample',kind:'work',sharePercent:'85'},querySelector:()=>null,elements:{date:element('2026-12-18'),start_km:element('125000'),end_km:element(''),billed_km:element(''),client_id:element(''),destination:element('Sample'),purpose:element(''),notes:element(''),truck_hours:element(''),km_rate:element(1.2),truck_hour_rate:element(0),surcharge_type:element('none'),surcharge_rate:element(0),bill_km:check(true),bill_truck_hours:check(false),bill_surcharge:check(false)}};
 await run("routeSubmit({target:practiceForm,preventDefault(){}})");
 assert.equal(notices.length,0);assert.equal(run('state.trips.length'),1);
 context.practiceForm.dataset.guidePractice='work-finish';context.practiceForm.elements.end_km.value='125180';
 await run("routeSubmit({target:practiceForm,preventDefault(){}})");assert.equal(notices.length,0);
 context.practiceForm={id:'expense-form',dataset:{guidePractice:'expense'},querySelector:()=>null,elements:{date:element('2026-12-18'),amount:element(85.5),odometer:element(''),litres:element(''),receipt_file:{files:[{size:4}]}}};
 await run("routeSubmit({target:practiceForm,preventDefault(){}})");assert.equal(notices.length,0);assert.equal(run('state.expenses.length'),1);
 assert.equal(run('state.receipts.length'),1);
 assert.match(src('index.html'),/local_backup\.js\?v=30/);assert.match(src('sw.js'),/local_backup\.js\?v=30/);
 assert.match(src('app.js'),/await LOCAL_BACKUP\.changed\(\)/);
 console.log('PASS: standard CRC, full ZIP plus binary receipts, queued snapshots, dedup, quota failure retention, actual restore, practice saves never touch real records.');
})().catch(e=>{console.error(e);process.exitCode=1;});
