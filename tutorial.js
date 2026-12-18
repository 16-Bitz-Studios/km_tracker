/* Guided onboarding in the actual TruckLedger screens and editors.
   Practice forms never pass through the real trip/expense save path. */
'use strict';
const GUIDE=(()=>{
 const MARKER='tutorial_first_open_seen',PROGRESS='truckledger-guide-v2';
 let active=false,intro=false,current=0,practiceTrip=null,feedback='',coach=null,target=null,origin=null;
 const steps=[
  {id:'vehicle',tab:'data',anchor:'#settings-form',form:'settings-form',title:'Set up your truck',copy:'Fill in your vehicle details right here. Save when you’re happy with them.',hints:{vehicle_name:'Optional: give your truck a name.',purchase_price:'Optional: this is used to calculate purchase recovery on Invest.',share_percent:'Use the percentage of client charges you actually receive, for example 85%.'}},
  {id:'clients',tab:'companies',form:'company-form',title:'Add your first client',copy:'Create a rate card so TruckLedger can fill in billing details on your work trips.',action:'Add client',editor:'Enter the client’s actual charge-out rates, not your take-home share. Save the client to continue.',hints:{name:'Use the company name that appears on your work records.',mode:'Choose how this client pays for your truck.',km_rate:'Enter the full client rate, before your earnings share.',truck_hour_rate:'Set an hourly rate if the client pays for truck hours.',default_surcharge_type:'Enable the allowed surcharge methods below and choose the usual default.'}},
  {id:'oil',tab:'data',anchor:'#oil-settings-form',form:'oil-settings-form',title:'Set your oil change reminder',copy:'Choose your interval and warning distance. Save the schedule to start tracking, or skip if you don’t know your last service odometer.',hints:{oil_interval:'Use the interval you want for your truck.',oil_advance:'Example: 200 km before service is due.',oil_initial:'Enter the actual odometer at the last oil change, not the current reading.'}},
  {id:'personal-setting',tab:'data',anchor:'#auto-personal-form',form:'auto-personal-form',title:'Track personal kilometres',copy:'TruckLedger can estimate unlogged personal driving between completed workdays. Choose whether to enable it, then save.',hints:{enabled:'Automatic gaps are estimates, not GPS tracking.',from_date:'Choose the date to start looking for unlogged driving.'}},
  {id:'opening',tab:'data',anchor:'#opening-form',form:'opening-form',title:'Bring over earlier earnings (optional)',copy:'If you earned money before using TruckLedger this year, enter the actual amounts you already received. Skip if you’re starting fresh.',hints:{through_date:'Use the last day included in your old totals.',km_amount:'Enter your net earnings, not the client charge-out.',hours_amount:'Enter your net truck-hour earnings.',fuel_amount:'Enter your net fuel surcharge earnings.'}},
  {id:'work-start',tab:'trips',form:'trip-form',practice:'work-start',title:'Practice starting a work trip',copy:'Try the same trip form you’ll use each morning. Sample entries never affect your real mileage, earnings or backups.',action:'Start practice trip',editor:'Enter a sample starting odometer (125000 km). Leave the end blank, add a site if you like, then continue.',hints:{start_km:'Try 125000 km.',end_km:'Leave blank for now. You’ll finish this trip in the next step.',client_id:'Select a client if you have one, or leave it unassigned.',destination:'Try a sample job site.'}},
  {id:'work-finish',tab:'trips',form:'trip-form',practice:'work-finish',title:'Practice finishing your trip',copy:'Open the practice trip from this morning and see how the billing preview updates as you enter the ending odometer.',action:'Finish practice trip',editor:'Enter an ending odometer above the starting reading. Watch the distance and earnings preview, then continue.',hints:{end_km:'Try adding 180 km to the starting reading.',billed_km:'Blank uses the actual distance. Try a different number to see the difference.',truck_hours:'Enter truck hours if an hourly rate or hourly fuel surcharge applies.',surcharge_type:'Select the surcharge that applies at this job.'}},
  {id:'personal-trip',tab:'trips',form:'trip-form',practice:'personal-trip',title:'Practice a personal trip',copy:'Personal trips add to your mileage but never bill a client.',action:'Try personal trip',editor:'Try 125180 km to 125210 km, then continue. This is only practice.',hints:{start_km:'Try 125180 km.',end_km:'Try 125210 km.',destination:'Try entering Shopping or a personal destination.'}},
  {id:'expense',tab:'expenses',form:'expense-form',practice:'expense',title:'Practice recording a receipt',copy:'Try the cost form with a sample fuel purchase. Nothing in this practice is saved.',action:'Try expense form',editor:'Enter a sample cost, such as $85.50. Choose a category and optionally try attaching a file. Your practice receipt will not be stored.',hints:{category:'Fuel is fine for this example. In real use, choose Oil change for receipt-backed service confirmation.',amount:'Try an amount such as 85.50.',odometer:'Use an actual odometer for real expenses.',receipt_file:'Optional in this practice. Real oil changes require a receipt and confirmation.'}},
  {id:'overview',tab:'dashboard',anchor:'.periodbar',title:'Explore your Overview',copy:'Tap Today, Week, Month, Year or All to see different periods. These are your real totals; the practice records were not saved.',next:'Continue'},
  {id:'investment',tab:'investment',anchor:'.investment-hero',title:'Check your truck investment',copy:'See your lifetime earnings, costs and purchase recovery. If you entered your purchase price, it is deducted once here.',next:'Continue'},
  {id:'backup',tab:'data',anchor:'#local-backup-card',title:'Keep your records safe',copy:'TruckLedger automatically keeps local backup ZIPs after real changes. Use Save latest ZIP to Files for a separate copy on your phone; you can also connect Google Drive.',next:'Finish tutorial'}
 ];
 const step=()=>steps[current];
 const el=id=>document.getElementById(id);
 const container=()=>el('guide-overlay');
 function readProgress(){try{const p=JSON.parse(localStorage.getItem(PROGRESS)||'null');return p&&p.version===2&&steps.some(s=>s.id===p.step)?p:null;}catch{return null;}}
 function persist(done=false){try{localStorage.setItem(PROGRESS,JSON.stringify({version:2,step:step().id,done}));}catch{}}
 function resumeAvailable(){const p=readProgress();return !!p&&!p.done;}
 function replayLabel(){return resumeAvailable()?'Resume guided tutorial':'Start guided tutorial';}
 function showResume(){return !active&&!intro&&resumeAvailable();}
 function editorForm(){
  const page=el('editor-page'),dialog=el('editor');
  if(page&&!page.hidden)return page.querySelector('form');
  if(dialog?.open)return dialog.querySelector('form');
  return null;
 }
 function clearCoach(){
  coach?.remove();coach=null;target=null;
  document.querySelectorAll('[data-guide-hint]').forEach(n=>n.remove());
  document.querySelectorAll('.guide-target').forEach(n=>n.classList.remove('guide-target'));
 }
 function hintFields(form,s){
  if(!form||!s.hints)return;
  for(const [name,copy] of Object.entries(s.hints)){
   const field=form.elements.namedItem(name)||form.querySelector('[name="'+name+'"]');
   if(!field?.closest)continue;
   const wrap=field.closest('.form-field')||field.closest('.checkrow');
   if(!wrap||wrap.querySelector('[data-guide-hint]'))continue;
   const hint=document.createElement('p');hint.className='guide-field-hint';hint.dataset.guideHint='true';hint.textContent=copy;
   wrap.append(hint);wrap.classList.add('guide-target');
  }
 }
 function actionButton(action,label,primary=false){return '<button type="button" class="btn '+(primary?'':'secondary ')+'smallbtn" data-guide-action="'+action+'">'+label+'</button>';}
 function markup(s,mode){
  const inEditor=mode==='editor',away=mode==='away',done=current===steps.length-1;
  const description=away?'Your walkthrough is paused on this step. Return to the relevant screen whenever you’re ready.':inEditor?s.editor:s.copy;
  const main=away?actionButton('return','Return to step',true):(!inEditor&&s.action?actionButton('open',s.action,true):s.next?actionButton(done?'finish':'next',s.next,true):'');
  const instructions=inEditor&&s.practice?'<span class="coach-mode">PRACTICE · NOTHING SAVED</span>':'';
  const saved=feedback?'<div class="coach-success" role="status">✓ '+feedback+'</div>':'';
  const skip=s.next&&!inEditor?'':actionButton('skip',s.id==='clients'&&state.companies.length&&!inEditor?'Use existing clients / Skip':'Skip step');
  return '<div class="coach-top"><span class="coach-label">GUIDED WALKTHROUGH</span><span class="coach-count">'+(current+1)+' / '+steps.length+'</span><button type="button" class="coach-pause" data-guide-action="pause" aria-label="Pause tutorial">Pause</button></div><div class="coach-progress" role="progressbar" aria-label="Tutorial progress" aria-valuemin="0" aria-valuemax="'+steps.length+'" aria-valuenow="'+(current+1)+'"><span style="width:'+((current+1)/steps.length*100)+'%"></span></div>'+saved+instructions+'<h2>'+s.title+'</h2><p>'+description+'</p><div class="coach-actions">'+(current>0?actionButton('back','Back'):'')+skip+main+'</div>';
 }
 function mount({scroll=false}={}){
  if(!active||intro)return;
  const s=step(),form=editorForm();
  let anchor,mode;
  if(form){
   const matches=form.id===s.form&&(!s.practice||form.dataset.guidePractice===s.practice);
   if(!matches){clearCoach();return;}
   anchor=form;mode='editor';
  }else if(state.tab!==s.tab){
   anchor=document.querySelector('#content .screen-stage')||el('content');mode='away';
  }else if(s.anchor){
   const node=document.querySelector(s.anchor);
   anchor=node?.closest('.card')||node||document.querySelector('#content .screen-stage');mode='page';
  }else{
   anchor=document.querySelector('#content .screen-stage')||el('content');mode='top';
  }
  if(!anchor)return;
  if(coach?.isConnected&&target===anchor&&coach.dataset.mode===mode&&coach.dataset.step===s.id){
   if(scroll)coach.scrollIntoView({block:'start',behavior:'auto'});
   return;
  }
  clearCoach();coach=document.createElement('section');coach.className='guide-coach';coach.dataset.step=s.id;coach.dataset.mode=mode;coach.setAttribute('aria-label','Guided tutorial: '+s.title);
  coach.innerHTML=markup(s,mode);target=anchor;
  if(mode==='page')anchor.before(coach);else anchor.prepend(coach);
  if(mode==='editor')hintFields(form,s);
  else if(s.form){const live=document.getElementById(s.form);if(live)hintFields(live,s);}
  if(scroll)requestAnimationFrame(()=>coach?.scrollIntoView({block:'start',behavior:'auto'}));
 }
 function sync(){if(active&&!intro)mount();}
 function endIntro(){const root=container();if(root){root.hidden=true;root.replaceChildren();}intro=false;document.body.classList.remove('guide-open');}
 function welcome(){
  const root=container();if(!root)return false;
  intro=true;origin=document.activeElement;root.hidden=false;document.body.classList.add('guide-open');
  root.innerHTML='<div class="guide-shell" role="dialog" aria-modal="true" aria-labelledby="guide-title"><header class="guide-header"><div class="guide-brand"><span class="guide-brand-icon"><img src="./icon.svg?v=24" alt="" width="32" height="32"></span>TRUCKLEDGER</div><button type="button" class="guide-close" data-guide-action="pause" aria-label="Close tutorial">✕</button></header><div class="guide-scroll"><div class="guide-visual" aria-hidden="true"><span class="guide-visual-ring"></span><span class="guide-visual-icon">↗</span></div><div class="guide-copy"><h2 id="guide-title" tabindex="-1">Let’s set up your truck.</h2><p class="guide-intro">We’ll walk through the actual app together. Enter your real settings, then practise logging trips and receipts without creating any real records.</p><div class="guide-steps"><div class="guide-item"><div><strong>Set up</strong><p>Truck details, client rates and oil change reminders.</p></div></div><div class="guide-item"><div><strong>Practise</strong><p>Start and finish a trip, log personal kilometres and try adding a cost.</p></div></div><div class="guide-item"><div><strong>Keep it safe</strong><p>Review your earnings, investment and automatic backups.</p></div></div></div><details class="guide-install"><summary>Need to install TruckLedger on your phone?</summary><p>iPhone: Safari → Share → Add to Home Screen. Android: Chrome menu → Install app or Add to Home screen. Keep using the same installed app; export a backup before moving your existing records between browser and Home Screen.</p></details><p class="hint">Skip any step or pause and resume later. Real settings are only saved when you tap Save.</p></div></div><footer class="guide-footer"><button type="button" class="guide-next btn block" data-guide-action="start">Start guided setup →</button><button type="button" class="guide-skip" data-guide-action="pause">Not now</button></footer></div>';
  root.querySelector('#guide-title')?.focus({preventScroll:true});return true;
 }
 function go(index,message=''){
  if(index>=steps.length){finish();return;}
  clearCoach();endIntro();current=Math.max(0,index);feedback=message;active=true;persist();
  switchTab(step().tab);mount({scroll:true});
 }
 function show(){if(active){mount({scroll:true});return true;}const p=readProgress();if(p&&!p.done){go(steps.findIndex(s=>s.id===p.step));return true;}current=0;practiceTrip=null;feedback='';return welcome();}
 function refreshLauncher(){const button=document.querySelector('.guide-replay-card [data-open-guide]');if(button)button.textContent=replayLabel();}
 function pause(){
  const form=editorForm();if(form?.dataset.guidePractice)closeDialog();
  if(active)persist();active=false;endIntro();clearCoach();refreshLauncher();if(state.tab==='dashboard'&&!editorForm())render();
  try{origin?.focus?.({preventScroll:true});}catch{}origin=null;
 }
 function finish(){
  active=false;persist(true);endIntro();clearCoach();practiceTrip=null;feedback='';switchTab('dashboard');toast('Guided setup complete');refreshLauncher();
 }
 function leaveEditor(){
  const form=editorForm();if(!form)return true;
  if(!form.dataset.guidePractice&&!confirm('Leave this form without saving your changes?'))return false;
  closeDialog();return true;
 }
 function exampleFor(id){
  if(id==='work-finish'&&practiceTrip)return {...practiceTrip,end_km:null};
  const personal=id==='personal-trip';
  return {id:uid(),kind:personal?'personal':'work',date:today(),start_km:id==='work-finish'?125000:'',end_km:null,billed_km:null,client_id:'',client_name:'',destination:'',purpose:'',truck_hours:'',notes:'',rate:personal?defaultRate(null):{mode:'km',km_rate:1.2,truck_hour_rate:0,surcharge_type:'none',surcharge_rate:0},bill_km:!personal,bill_truck_hours:false,bill_surcharge:false,share_percent:sharePercent(),created_at:new Date().toISOString()};
 }
 function openStep(){
  const s=step();if(s.id==='clients'){openCompany();return;}
  if(s.practice==='expense'){openExpense(undefined,false,'expense');return;}
  if(s.practice){openTrip(s.practice==='personal-trip'?'personal':'work',undefined,exampleFor(s.practice),s.practice);}
 }
 function saved(form){
  if(!active||intro||step().practice||!form||form.id!==step().form)return;
  go(current+1,'Saved successfully');
 }
 function practiceSubmit(form){
  const kind=form.dataset.guidePractice;
  if(!kind)return false;
  // A practice form is always intercepted, even if the walkthrough was paused.
  if(kind==='expense'){
   const fields=form.elements;parsePositive(fields.amount.value,'Cost');if(!fields.date.value)throw Error('Choose a date');
   if(fields.odometer.value!=='')parsePositive(fields.odometer.value,'Odometer');
   if(fields.litres.value!=='')parsePositive(fields.litres.value,'Litres');
   if(fields.receipt_file.files[0]?.size>20*1024*1024)throw Error('Receipt must be smaller than 20 MB');
  }else{
   const t=readTripForm(form);validateTrip(t);
   if(kind==='work-start'){
    if(t.end_km!==null)throw Error('Leave the ending odometer blank for the morning practice. You’ll finish it next.');
    practiceTrip=t;
   }else if(t.end_km===null)throw Error('Enter the ending odometer to finish this practice trip.');
  }
  closeDialog();
  if(active&&step().practice===kind)go(current+1,'Practice complete · no records saved');
  else toast('Practice complete — nothing saved');
  return true;
 }
 function handle(event){
  const button=event.target.closest('button[data-guide-action]');if(!button||(!active&&!intro))return;
  event.preventDefault();event.stopImmediatePropagation();
  try{switch(button.dataset.guideAction){
   case 'start':go(0);break;
   case 'pause':pause();break;
   case 'return':go(current);break;
   case 'open':openStep();break;
   case 'back':if(leaveEditor())go(current-1);break;
   case 'skip':case 'next':if(leaveEditor())go(current+1);break;
   case 'finish':finish();break;
  }}catch(e){alert(e.message||'Unable to open tutorial step');console.error(e);}
 }
 async function markFirstOpen(){
  if(await get('settings',MARKER))return false;
  const groups=await Promise.all(['companies','trips','expenses','receipts','settings','audit'].map(getAll));
  const pristine=groups.every(items=>items.length===0),now=new Date().toISOString();
  await put('settings',{id:MARKER,value:true,first_open_at:now,created_at:now,updated_at:now});return pristine;
 }
 function init(){document.addEventListener('click',handle,true);document.addEventListener('keydown',event=>{if(intro&&event.key==='Escape'){event.preventDefault();pause();}});}
 return {show,sync,saved,practiceSubmit,markFirstOpen,replayLabel,resumeAvailable,showResume,init,steps};
})();
GUIDE.init();
