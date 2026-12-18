/* Automatic local restore-ready ZIP snapshots. A separate IndexedDB keeps the
   latest two revisions. No receipts or settings leave the phone without user
   action or an explicitly connected, permission-granted backup folder. */
'use strict';
const LOCAL_BACKUP=(()=>{
 const DB='truckledger-device-backup-v1',STORE='snapshots',CONFIG='config',MAX=300*1024*1024;
 const tables=['companies','trips','expenses','settings','audit','receipts'];
 let dbPromise=null,latest=null,previous=null,folder=null,folderStatus='',status='Preparing automatic backup…',error='',running=false,queue=Promise.resolve();
 const sizeText=n=>Number(n)>=1024*1024?(n/1024/1024).toFixed(1)+' MB':Math.max(1,Math.ceil(n/1024))+' KB';
 function displayTime(iso){return new Date(iso).toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short'});}
 function capture(){return Object.fromEntries(tables.map(k=>[k,state[k].slice()]));}
 function revisionPayload(s){return JSON.stringify({...s,receipts:s.receipts.map(({blob,...r})=>({...r,blobSize:blob?.size??r.size??0}))});}
 async function revision(s){const value=revisionPayload(s);if(globalThis.crypto?.subtle){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}return value;}
 function open(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const req=indexedDB.open(DB,1);
   req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});if(!db.objectStoreNames.contains(CONFIG))db.createObjectStore(CONFIG);};
   req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);};
   req.onerror=()=>reject(req.error||Error('Device backup storage unavailable'));
   req.onblocked=()=>reject(Error('Device backup storage is blocked by another app window.'));
  }).catch(e=>{dbPromise=null;throw e;});
  return dbPromise;
 }
 function read(db,store,key){return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,'readonly'),req=tx.objectStore(store).get(key);
  req.onsuccess=()=>resolve(req.result??null);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error||Error('Backup storage read interrupted'));
 });}
 function writeConfig(db,key,value){return new Promise((resolve,reject)=>{
  const tx=db.transaction(CONFIG,'readwrite');
  if(value===null)tx.objectStore(CONFIG).delete(key);else tx.objectStore(CONFIG).put(value,key);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Backup storage write interrupted'));
 });}
 // Read previous latest and rotate it in the same transaction as the new ZIP;
 // if the device runs out of space, the prior successful ZIP is untouched.
 function rotate(db,record,keepPrevious=true){return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.get('latest');let prior=null;
  req.onsuccess=()=>{prior=req.result??null;if(prior?.revision===record.revision)return;if(keepPrevious&&prior)store.put({...prior,id:'previous'});else if(!keepPrevious)store.delete('previous');store.put(record);};
  tx.oncomplete=()=>resolve(prior);tx.onerror=()=>reject(tx.error||Error('Backup write failed'));tx.onabort=()=>reject(tx.error||Error('Backup write interrupted'));
 });}
 function supportsFolder(){return typeof window.showDirectoryPicker==='function';}
 async function copyToFolder(record){
  if(!folder||!record)return;
  try{
   if(typeof folder.queryPermission==='function'&&await folder.queryPermission({mode:'readwrite'})!=='granted'){folderStatus='Folder access needs reconnecting. The on-device backup is still saved.';return;}
   const file=await folder.getFileHandle('TruckLedger_auto_latest.zip',{create:true}),writer=await file.createWritable();
   try{await writer.write(record.blob);await writer.close();}catch(e){try{await writer.abort();}catch{}throw e;}
   folderStatus='Folder ZIP updated '+displayTime(record.savedAt)+'.';
  }catch(e){folderStatus='Unable to update the selected folder: '+(e.message||'permission or storage error')+'. On-device copy retained.';}
 }
 function panel(){
  const details=latest?'<div class="datum"><span>Latest saved</span><strong>'+esc(displayTime(latest.savedAt))+'</strong></div><div class="datum"><span>Backup size</span><strong>'+sizeText(latest.blob.size)+'</strong></div><div class="hint">'+latest.trips+' trips · '+latest.expenses+' expenses · '+latest.receipts+' receipts</div>':'';
  return '<div class="card local-backup-card" id="local-backup-card"><div class="split-line"><strong>Automatic local backups</strong><span class="tag '+(error?'open':'work')+'">'+(error?'NEEDS ATTENTION':running?'SAVING':'ON')+'</span></div><p class="hint">Creates a full restore-ready ZIP after real record changes, including every trip and receipt. Works offline.</p><p class="'+(error?'notice warning':'local-backup-status')+'" role="status">'+esc(error||status)+'</p>'+details+'<div class="data-buttons"><button type="button" class="btn block" data-local-save="latest" '+(!latest?'disabled':'')+'>Save latest ZIP to Files</button>'+(previous?'<button type="button" class="btn secondary block" data-local-save="previous">Save previous ZIP to Files</button>':'')+'<button type="button" class="btn secondary block" data-local-retry '+(running?'disabled':'')+'>Back up now</button>'+(latest?'<button type="button" class="btn ghost block" data-local-restore="latest" '+(running?'disabled':'')+'>Restore latest on-device backup</button>':'')+(previous?'<button type="button" class="btn ghost block" data-local-restore="previous" '+(running?'disabled':'')+'>Restore previous on-device backup</button>':'')+'</div>'+
   (supportsFolder()?'<div class="local-folder"><strong>Automatic Files folder copy</strong><p class="hint">'+esc(folderStatus||'Choose a folder to write TruckLedger_auto_latest.zip after each backup. Browser permission is required.')+'</p><button type="button" class="btn secondary block" data-local-folder>'+(folder?'Reconnect / change folder':'Choose backup folder')+'</button>'+(folder?'<button type="button" class="inline-link" data-local-disconnect>Disconnect folder</button>':'')+'</div>':'')+
   '<p class="hint">On-device ZIPs are kept inside TruckLedger’s local storage (latest and previous when space allows). Clearing website data or deleting the app may erase them. Use Save latest ZIP to Files or Google Drive to keep an independent copy.</p></div>';
 }
 function paint(){
  const node=document.getElementById('local-backup-card');
  if(node){node.outerHTML=panel();if(typeof GUIDE!=='undefined')GUIDE.sync?.();}
  const warning=document.getElementById('local-backup-alert');
  if(warning){warning.hidden=!error;warning.querySelector('span').textContent=error?'Automatic backup needs attention. Your entry is still saved.':'';}
 }
 async function loadSlots(db){[latest,previous]=await Promise.all([read(db,STORE,'latest'),read(db,STORE,'previous')]);}
 async function saveSnapshot(snapshot,{force=false}={}){
  running=true;error='';status='Saving your on-device backup…';paint();
  try{
   const db=await open();await loadSlots(db);folder=folder||await read(db,CONFIG,'folder');
   const key=await revision(snapshot);
   if(latest?.revision===key&&!force){
    status='Your records are backed up on this device.';if(folder&&!folderStatus)await copyToFolder(latest);return latest;
   }
   const sum=snapshot.receipts.reduce((n,r)=>n+Number(r.blob?.size||r.size||0),0);
   if(sum>MAX)throw Error('Receipt files exceed the 300 MB restore limit. Save a separate manual backup and reduce active receipt sizes.');
   const blob=await makeExport('backup',snapshot);if(blob.size>MAX)throw Error('Backup exceeds the 300 MB restore limit.');
   const record={id:'latest',revision:key,blob,savedAt:new Date().toISOString(),trips:snapshot.trips.length,expenses:snapshot.expenses.length,receipts:snapshot.receipts.length};
   if(latest?.revision===key){status='Your records are already backed up.';await copyToFolder(latest);return latest;}
   try{await rotate(db,record,true);}catch(e){
    if(e?.name!=='QuotaExceededError')throw e;
    // Try one snapshot only, still an atomic replacement. If it fails, the
    // previously committed backup remains available.
    await rotate(db,record,false);
   }
   await loadSlots(db);status='Automatic backup saved on this device.';await copyToFolder(latest);return latest;
  }catch(e){error='Backup not updated: '+(e.message||'device storage unavailable')+'. Last successful backup is retained if available.';console.warn('TruckLedger local backup',e);return null;}
  finally{running=false;paint();}
 }
 function changed(options={}){
  const snapshot=capture();
  // Queue captures taken after each successful record refresh, so rapid saves
  // cannot produce a mismatched JSON/receipt archive or race one another.
  const job=queue.then(()=>saveSnapshot(snapshot,options));queue=job.catch(()=>{});return job;
 }
 function filename(record){return 'TruckLedger_backup_'+record.savedAt.replace(/[:.]/g,'-').slice(0,19)+'.zip';}
 async function saveToFiles(record){
  if(!record)return;
  const name=filename(record),file=new File([record.blob],name,{type:'application/zip'});
  if(navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],title:'TruckLedger backup'});toast('Backup shared — choose Save to Files for a local copy');return;}
   catch(e){if(e.name==='AbortError')return;console.warn('Share unavailable',e);}
  }
  saveDownload(record.blob,name);toast('Backup ready — save the ZIP to your Files folder');
 }
 async function selectFolder(){
  if(!supportsFolder())return;
  try{
   const picked=await window.showDirectoryPicker({mode:'readwrite',id:'truckledger-backups'});const db=await open();
   await writeConfig(db,'folder',picked);folder=picked;folderStatus='Selected folder: '+picked.name;
   await changed({force:true});
  }catch(e){if(e.name!=='AbortError')folderStatus='Folder not connected: '+e.message;}
  paint();
 }
 async function disconnectFolder(){const db=await open();await writeConfig(db,'folder',null);folder=null;folderStatus='Folder disconnected. On-device backups continue.';paint();}
 async function restoreSlot(record){
  if(!record||running)return;
  await restoreBackup(record.blob);
 }
 function bind(){
  document.addEventListener('click',async event=>{
   const b=event.target.closest('button');if(!b)return;
   try{
    if(b.dataset.localSave){await saveToFiles(b.dataset.localSave==='latest'?latest:previous);}
    else if(b.hasAttribute('data-local-retry')){await changed({force:true});}
    else if(b.dataset.localRestore){await restoreSlot(b.dataset.localRestore==='latest'?latest:previous);}
    else if(b.hasAttribute('data-local-folder')){await selectFolder();}
    else if(b.hasAttribute('data-local-disconnect')){await disconnectFolder();}
   }catch(e){alert('Backup action failed: '+(e.message||e));}
  });
 }
 return {changed,panel,bind,capture,revisionPayload};
})();
LOCAL_BACKUP.bind();
