/* TruckLedger oil-change reminders. Uses existing settings and receipt-backed
   expense records; no separate database or inferred/billable mileage. */
'use strict';
const OIL_CHANGE=(()=>{
 const ID='oil_change_schedule';
 const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
 const validReceipt=r=>r&&Number(r.size)>0&&r.blob?.size>0;
 const validConfig=c=>c&&numeric(c.interval_km)&&Number(c.interval_km)>0&&numeric(c.reminder_km)&&Number(c.reminder_km)<Number(c.interval_km)&&numeric(c.initial_km);
 function config(){const value=state.settings.find(s=>s.id===ID)?.value;return validConfig(value)?value:null;}
 // Odometers represent the actual truck's mileage, including open trips,
 // personal use and expense readings; do not add trip distances or billed km.
 function snapshot(schedule,trips,expenses,receipts,asOf){
  if(!validConfig(schedule))return null;
  const actualExpenses=expenses.filter(e=>e.date&&e.date<=asOf);
  const ids=new Set(receipts.filter(validReceipt).map(r=>r.id));
  const services=actualExpenses.filter(e=>e.category==='Oil change'&&e.oil_change_confirmed===true&&numeric(e.odometer)&&ids.has(e.receipt_id));
  services.sort((a,b)=>Number(b.odometer)-Number(a.odometer)||b.date.localeCompare(a.date)||String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
  const initial=Number(schedule.initial_km),latest=services.find(e=>Number(e.odometer)>=initial)||null;
  const last=latest?Number(latest.odometer):initial;
  let current=last;
  const include=v=>{if(numeric(v))current=Math.max(current,Number(v));};
  for(const t of trips){if(t.date&&t.date<=asOf){include(t.start_km);include(t.end_km);}}
  for(const e of actualExpenses)include(e.odometer);
  const interval=Number(schedule.interval_km),advance=Number(schedule.reminder_km);
  const due=round(last+interval),remaining=round(due-current);
  return {last,latest,current,due,remaining,interval,advance,status:remaining<0?'overdue':remaining===0?'due':remaining<=advance?'soon':'ok'};
 }
 function status(){return snapshot(config(),state.trips,state.expenses,state.receipts,today());}
 const km=v=>fmtNum(v)+' km';
 function headline(s){return s.status==='overdue'?km(-s.remaining)+' overdue':s.status==='due'?'Oil change due now':km(s.remaining)+' until oil change';}
 function details(s){return '<div class="oil-readings"><div><span>Latest recorded odometer</span><strong>'+km(s.current)+'</strong></div><div><span>Next oil change</span><strong>'+km(s.due)+'</strong></div></div>';}
 function progress(s){return '<div class="oil-progress" role="progressbar" aria-label="Oil change interval used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.min(100,Math.max(0,(s.current-s.last)/s.interval*100)))+'"><span style="width:'+Math.min(100,Math.max(0,(s.current-s.last)/s.interval*100))+'%"></span></div>';}
 function dashboard(){const s=status();if(!s)return '<div class="card oil-card"><div class="split-line"><strong>Oil change reminders</strong><button type="button" class="btn secondary smallbtn" data-oil-settings>Set up</button></div><p class="hint">Track your next oil change by odometer.</p></div>';
  return '<div class="card oil-card oil-'+s.status+'"><div class="split-line"><strong>Oil change</strong><span class="oil-state">'+({ok:'On track',soon:'Coming due',due:'Due now',overdue:'Overdue'}[s.status])+'</span></div><div class="oil-headline">'+headline(s)+'</div>'+progress(s)+details(s)+'<div class="oil-actions"><button type="button" class="btn secondary smallbtn" data-oil-settings>Settings</button><button type="button" class="btn smallbtn" data-oil-complete>Record oil change</button></div></div>';
 }
 function panel(){const c=config(),s=status();
  return '<div class="card oil-card" id="oil-settings-panel"><strong>Oil change schedule</strong><p class="hint">Set your service interval and how early to be reminded. Uses the highest recorded actual odometer, regardless of reporting period.</p><form id="oil-settings-form"><div class="form-grid">'+
   field('Oil change interval (km)','oil_interval',c?.interval_km??'',{type:'number',step:'1',min:1,required:true,placeholder:'e.g. 5000'})+
   field('Remind me before (km)','oil_advance',c?.reminder_km??200,{type:'number',step:'1',min:0,required:true})+
   (c?'<div class="form-field full"><label>Starting service odometer</label><div class="file-row">'+km(c.initial_km)+'</div><p class="hint">The next interval resets using a confirmed oil change with a receipt, not by changing this starting reading.</p></div>':field('Odometer at last oil change (km)','oil_initial','',{type:'number',step:'0.1',min:0,required:true,full:true,placeholder:'e.g. 150000'}))+
   '</div><button type="submit" class="btn block">Save oil change schedule</button></form>'+(s?'<div class="oil-settings-status"><div class="datum"><span>Last oil change</span><span>'+km(s.last)+(s.latest?' · '+humanDate(s.latest.date):' · Initial setup')+'</span></div>'+details(s)+'<div class="oil-headline">'+headline(s)+'</div><button type="button" class="btn secondary block" data-oil-complete>Record oil change &amp; receipt</button>'+(s.latest?'<button type="button" class="inline-link" data-edit-expense="'+esc(s.latest.id)+'">View confirmed oil change / receipt</button>':'')+'</div>':'')+'</div>';
 }
 async function save(form){const el=form.elements,prior=state.settings.find(s=>s.id===ID),c=config();
  const interval=parsePositive(el.oil_interval.value,'Oil change interval'),advance=parsePositive(el.oil_advance.value,'Reminder distance');
  const initial=c?Number(c.initial_km):parsePositive(el.oil_initial.value,'Last oil change odometer');
  if(!Number.isSafeInteger(interval)||interval<=0||!Number.isSafeInteger(advance)||advance>=interval)throw Error('Enter a positive whole-kilometre interval and a reminder distance smaller than the interval.');
  if(!Number.isSafeInteger(Math.ceil(initial+interval)))throw Error('Odometer or interval is too large.');
  await writeWithAudit('settings',{id:ID,value:{interval_km:interval,reminder_km:advance,initial_km:initial}},prior);
  await refresh();toast('Oil change schedule saved');
 }
 function expenseFields(e){return '<div id="oil-confirm-fields" '+(e.category==='Oil change'?'':'hidden')+'><div class="notice warning">Enter the actual odometer and date when the oil was changed. A photo or PDF receipt and your confirmation are required to reset the reminder.</div>'+checked('oil_confirm','I confirm the oil change is complete.',e.oil_change_confirmed===true)+'</div>';}
 function updateExpense(form){const active=form.elements.category.value==='Oil change',box=form.querySelector('#oil-confirm-fields'),odometer=form.elements.odometer,confirm=form.elements.oil_confirm;
  if(!box||!confirm)return;
  box.hidden=!active;confirm.required=active;odometer.required=active;
  const label=form.querySelector('label[for="f-odometer"]');if(label)label.textContent=active?'Odometer at oil change (km)':'Odometer (optional)';
  const saved=state.expenses.find(e=>e.id===form.dataset.id);
  form.elements.receipt_file.required=active&&!(form.dataset.removeReceipt!=='1'&&state.receipts.some(r=>r.id===saved?.receipt_id&&validReceipt(r)));
 }
 // Called before the existing atomic expense/receipt/audit transaction.
 function confirmExpense(form,record,newReceipt){
  if(record.category!=='Oil change')return;
  if(!form.elements.oil_confirm?.checked)throw Error('Confirm that the oil change has been completed.');
  if(!numeric(record.odometer))throw Error('Enter the actual odometer when the oil was changed.');
  if(record.date>today())throw Error('The oil change date cannot be in the future.');
  if(!validReceipt(newReceipt||state.receipts.find(r=>r.id===record.receipt_id)))throw Error('Attach a non-empty oil change receipt before confirming.');
  record.oil_change_confirmed=true;
 }
 let dismissed=false,observer=null;
 const dialog=()=>document.getElementById('oil-reminder');
 function blocked(){return !!document.getElementById('launch-splash')&&!document.getElementById('launch-splash').hidden||!!document.getElementById('editor')?.open||document.getElementById('editor-page')?.hidden===false||document.getElementById('guide-overlay')?.hidden===false;}
 function check(){
  const d=dialog();if(!d||!state.db)return;
  const s=status();if(!s||s.status==='ok'){dismissed=false;if(d.open)d.close();return;}
  if(document.hidden||dismissed||blocked())return;
  const markup='<div class="oil-popup-label">MAINTENANCE REMINDER</div><h2 id="oil-reminder-heading">Oil change '+(s.status==='soon'?'coming due':s.status==='due'?'due now':'overdue')+'</h2><div class="oil-headline">'+(s.remaining===0?'Service is due':s.remaining<0?km(-s.remaining)+' overdue':km(s.remaining)+' remaining')+'</div>'+progress(s)+details(s)+'<p class="hint">Attach your receipt and confirm the oil change to reset your next service interval.</p><button type="button" class="btn block" data-oil-complete>Record oil change</button><button type="button" class="btn secondary block" data-oil-later>Later</button>';
  if(d.dataset.status!==markup){d.querySelector('.oil-popup-body').innerHTML=markup;d.dataset.status=markup;}
  d.classList.toggle('oil-overdue',s.status==='overdue'||s.status==='due');
  if(!d.open)d.showModal();
 }
 function dismiss(){dismissed=true;const d=dialog();if(d?.open)d.close();}
 function reopen(){dismissed=false;check();}
 function init(){
  const d=dialog();if(!d)return;
  d.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)reopen();});
  window.addEventListener('pageshow',event=>{if(event.persisted)reopen();});
  // Avoid interrupting the launch animation, guide, or in-progress editor.
  observer=new MutationObserver(check);
  for(const id of ['launch-splash','editor','editor-page','guide-overlay']){
   const node=document.getElementById(id);if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden','open']});
  }
  check();
 }
 function settings(){switchTab('data');requestAnimationFrame(()=>document.getElementById('oil-settings-panel')?.scrollIntoView({block:'start',behavior:'smooth'}));}
 function complete(){dismiss();openExpense(undefined,true);}
 return {snapshot,status,dashboard,panel,save,expenseFields,updateExpense,confirmExpense,init,check,dismiss,settings,complete};
})();
