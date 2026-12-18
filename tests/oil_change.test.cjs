// Dependency-free regression checks: node tests/oil_change.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const listeners = {};
function node(hidden = false) {
  return {hidden,open:false,dataset:{},classList:{toggle(){}},
    showModal(){this.open=true;},close(){this.open=false;},
    addEventListener(name,fn){listeners[name]=fn;},querySelector(){return this.body||(this.body={innerHTML:''});}};
}
const nodes = {'oil-reminder':node(), 'editor':node(), 'editor-page':node(true), 'guide-overlay':node(true)};
const document = {hidden:false,getElementById:id=>nodes[id],addEventListener:(n,f)=>listeners[n]=f};
const state = {db:{},settings:[],trips:[],expenses:[],receipts:[],audit:[]};
let refreshed=0, messages=[];
const context = vm.createContext({state,document,window:{addEventListener:(n,f)=>listeners[n]=f},
  MutationObserver:class{constructor(fn){this.cb=fn;}observe(){}},Blob,Date,
  round:n=>Math.round(n*100)/100,fmtNum:n=>Number(n).toLocaleString('en-CA'),humanDate:s=>s,esc:s=>String(s),
  today:()=> '2026-12-16',field:()=>'',checked:()=>'',parsePositive:(v,l)=>{if(v===''||!Number.isFinite(Number(v))||Number(v)<0)throw Error(l);return Number(v);},
  writeWithAudit:async(_,r)=>{state.settings=[r]},refresh:async()=>{refreshed++;},toast:m=>messages.push(m),
  openExpense:(_,oil)=>{context.openedOil=oil;},switchTab(){},requestAnimationFrame(){}});
vm.runInContext(source('oil_change.js'),context);
const oil=vm.runInContext('OIL_CHANGE',context);
const today='2026-12-16', schedule={initial_km:150000,interval_km:5000,reminder_km:200};
const receipt={id:'r',size:3,blob:new Blob(['abc'])};
const exp={id:'e',date:today,category:'Oil change',oil_change_confirmed:true,odometer:154810,receipt_id:'r'};
const trip=(start_km,end_km=null)=>({date:today,start_km,end_km,billed_km:999999});
const snap=(trips=[],expenses=[],receipts=[])=>oil.snapshot(schedule,trips,expenses,receipts,today);
(async()=>{
 assert.equal(oil.snapshot(null,[],[],[],today),null);
 assert.equal(snap([trip(154799)]).status,'ok');
 assert.equal(snap([trip(154800)]).status,'soon');
 assert.equal(snap([trip(154800)]).remaining,200);
 assert.equal(snap([trip(155000)]).status,'due');
 assert.equal(snap([trip(155001)]).status,'overdue');
 assert.equal(snap([trip(150000,154900)]).current,154900);
 assert.equal(snap([],[{date:today,odometer:154900,category:'Fuel'}]).status,'soon');
 assert.equal(snap([trip(154800)],[exp],[receipt]).due,159810);
 assert.equal(snap([trip(154800)],[exp],[]).due,155000);
 assert.equal(snap([trip(154800)],[{...exp,oil_change_confirmed:false}],[receipt]).due,155000);
 assert.equal(snap([trip(154800)],[{...exp,date:'2026-12-17'}],[receipt]).due,155000);
 assert.equal(snap([trip(154800)],[exp,{...exp,id:'older',odometer:154000}],[receipt]).due,159810);
 assert.equal(snap([trip(154800)],[{...exp,category:'Maintenance'}],[receipt]).due,155000);
 assert.equal(snap([trip(154800)],[exp],[{...receipt,size:0}]).due,155000);
 const form={elements:{oil_interval:{value:'5000'},oil_advance:{value:'200'},oil_initial:{value:'150000'}}};
 await oil.save(form);
 assert.equal(refreshed,1);assert.equal(oil.status().due,155000);
 form.elements.oil_advance.value='5000';await assert.rejects(oil.save(form));
 form.elements.oil_advance.value='-1';await assert.rejects(oil.save(form));
 let record={...exp};delete record.oil_change_confirmed;
 const confirmation={elements:{oil_confirm:{checked:false}}};
 assert.throws(()=>oil.confirmExpense(confirmation,record,receipt),/Confirm/);
 confirmation.elements.oil_confirm.checked=true;
 assert.throws(()=>oil.confirmExpense(confirmation,record,null),/receipt/);
 assert.throws(()=>oil.confirmExpense(confirmation,{...record,date:'2026-12-17'},receipt),/future/);
 assert.throws(()=>oil.confirmExpense(confirmation,{...record,odometer:''},receipt),/odometer/);
 oil.confirmExpense(confirmation,record,receipt);assert.equal(record.oil_change_confirmed,true);
 state.trips=[trip(154800)];oil.init();assert.equal(nodes['oil-reminder'].open,true);
 assert.match(nodes['oil-reminder'].body.innerHTML,/200 km remaining/);
 oil.dismiss();oil.check();assert.equal(nodes['oil-reminder'].open,false);
 listeners.visibilitychange();assert.equal(nodes['oil-reminder'].open,true);
 oil.complete();assert.equal(nodes['oil-reminder'].open,false);assert.equal(context.openedOil,true);
 state.expenses=[record];state.receipts=[receipt];oil.check();assert.equal(oil.status().due,159810);
 listeners.visibilitychange();assert.equal(nodes['oil-reminder'].open,false);
 state.receipts=[];oil.check();assert.equal(nodes['oil-reminder'].open,true);
 oil.dismiss();nodes.editor.open=true;listeners.visibilitychange();assert.equal(nodes['oil-reminder'].open,false);
 nodes.editor.open=false;oil.check();assert.equal(nodes['oil-reminder'].open,true);
 // Existing app uses a single transaction for expense, binary receipt and audit.
 const app=source('app.js'),html=source('index.html'),sw=source('sw.js');
 assert.match(app,/OIL_CHANGE\.confirmExpense\(f,e,newReceipt\);\s*\/\/ Commit expense and any receipt changes atomically\.\s*await new Promise\(\(resolve,reject\)=>\{const tx=state\.db\.transaction\(\['expenses','receipts','audit'\],'readwrite'\)/);
 assert.match(app,/settings:snapshot\.settings,audit:snapshot\.audit,receipts:receiptManifest/);
 assert.match(app,/OIL_CHANGE\.check\(\);if\(typeof TRUCK_SYNC/);
 assert.match(html,/oil_change\.js\?v=29/);assert.match(sw,/oil_change\.js\?v=29/);
 console.log('Oil change regression tests passed: thresholds, actual odometers, invalid inputs, receipt confirmation, foreground reminder, reset and missing proof, and backup wiring.');
})().catch(e=>{console.error(e);process.exitCode=1});
