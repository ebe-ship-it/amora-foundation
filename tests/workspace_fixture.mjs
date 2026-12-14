// Offline test harness. Actual portal source runs against controlled in-memory DOM and API fixtures.
// No production credentials, no network calls and no live writes.
import {createUI,money} from "../src/live/ui/ui.mjs";
import {approvalMissing} from "../src/live/ui/treasury-validation.mjs";
import {createAdmissionGate} from "../src/live/ui/admission-gate.mjs";
export async function exercise(source, route, options={}) {
  const escape=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this._text="";this.className="";this.dataset={};this.handlers={};this.hidden=false;this.disabled=false;this.open=false;this.style={values:{},setProperty:(k,v)=>{this.style.values[k]=v;}};this.classList={add:(...cs)=>cs.forEach(c=>this.classList.toggle(c,true)),remove:(...cs)=>cs.forEach(c=>this.classList.toggle(c,false)),contains:c=>this.className.split(/\s+/).includes(c),toggle:(c,on)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));const add=on===undefined?!set.has(c):on;add?set.add(c):set.delete(c);this.className=[...set].join(" ");return add;}};}
    set textContent(v){this._text=String(v??"");for(const c of this.children)c.parentNode=null;this.children=[];}
    get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
    get firstElementChild(){return this.children[0]||null;}
    get parentElement(){return this.parentNode||null;}
    get nextSibling(){const a=this.parentNode?.children||[];return a[a.indexOf(this)+1]||null;}
    get isConnected(){return !!this.parentNode;}
    get elements(){return {namedItem:name=>this.querySelectorAll("input").find(x=>x.name===name)||this.querySelectorAll("select").find(x=>x.name===name)||this.querySelectorAll("textarea").find(x=>x.name===name)};}
    get value(){return this._value??(this.tagName==="SELECT"?this.children[0]?.value||"":"");}
    set value(v){this._value=String(v);}
    append(...nodes){for(let n of nodes){if(typeof n==="string"){const x=new Element("span");x.textContent=n;n=x;}if(n.parentNode)n.remove();this.children.push(n);n.parentNode=this;}}
    prepend(...nodes){for(const n of [...nodes].reverse())this.insertBefore(n,this.children[0]||null);}
    insertBefore(n,ref){if(n.parentNode)n.remove();const i=ref?this.children.indexOf(ref):-1;if(i<0)this.children.push(n);else this.children.splice(i,0,n);n.parentNode=this;}
    replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this._text="";this.append(...nodes);}
    replaceWith(node){const parent=this.parentNode;if(!parent)return;parent.insertBefore(node,this);this.remove();}
    remove(){if(this.parentNode){const a=this.parentNode.children,i=a.indexOf(this);if(i>=0)a.splice(i,1);this.parentNode=null;}}
    setAttribute(k,v){this.attrs[k]=String(v);if(k==="id")this.id=String(v);if(k==="class")this.className=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    removeAttribute(k){delete this.attrs[k];delete this[k];}
    addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
    async fire(k){for(const fn of this.handlers[k]||[])await fn({preventDefault(){},target:this});}
    contains(n){return n===this||this.children.some(c=>c.contains(n));} getBoundingClientRect(){return {bottom:64};} focus(){document.activeElement=this;} scrollIntoView(){} reset(){} showModal(){this.open=true;} close(){this.open=false;void this.fire("close");}
    querySelectorAll(selector){const matches=n=>{const m=selector.match(/^([a-z]+)?\[([\w-]+)(?:="([^"]*)")?\]$/i);if(m){const actual=n.getAttribute(m[2])??n[m[2]];return (!m[1]||n.tagName===m[1].toUpperCase())&&(m[3]===undefined?Boolean(actual):String(actual)===m[3]);}return selector.startsWith(".")?n.classList.contains(selector.slice(1)):selector.startsWith("#")?n.id===selector.slice(1):n.tagName===selector.toUpperCase();};const out=[];const visit=n=>{for(const c of n.children){if(matches(c))out.push(c);visit(c);}};visit(this);return out;}
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
    toHTML(){const tag=this.tagName.toLowerCase();const attrs={...this.attrs};for(const key of ["className","id","name","type","href","src","alt","width","height","placeholder","title","max","min","step","maxLength","autocomplete"]){const v=this[key];if(v!==undefined&&v!==""&&v!==null)attrs[key==="className"?"class":key]=v;}
      for(const key of ["hidden","disabled","open","required","inert"])if(this[key])attrs[key]="";
      if(this._value!==undefined)attrs.value=this._value;
      for(const [key,v] of Object.entries(this.dataset))attrs["data-"+key]=v;
      const attr=Object.entries(attrs).map(([k,v])=>" "+k+'="'+escape(v)+'"').join("");
      if(["img","input","hr","br","meta","link"].includes(tag))return "<"+tag+attr+">";
      return "<"+tag+attr+">"+escape(this._text)+this.children.map(c=>c.toHTML()).join("")+"</"+tag+">";
    }
  }
  const host=new Element("div");host.id="app";
  const document={createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>{const n=new Element(tag);n.namespaceURI=ns;return n;},documentElement:new Element("html"),body:new Element("body")};
  document.body.append(host);
  const role=options.role??(route==="/admin"?"owner":route==="/treasurer"?"treasurer":route==="/staff"?"staff":"");
  const assignedRoles=options.roles??(role?[role]:[]);const fullName=options.long?"Alexandria-Mwombeki Nyerere-Wambura Extraordinary Long Member Name":"Alex Morgan";
  const person={id:"00000000-0000-4000-8000-000000000001",auth_id:"fixture-auth",login_id:"AMR-FIXTURE",full_name:fullName,kind:"member",status:"active",created_at:"2026-01-01T00:00:00Z",must_change_password:!!options.firstPassword};
  const other={...person,id:"00000000-0000-4000-8000-000000000002",auth_id:"fixture-other",login_id:"AMR-OTHER",full_name:"Jamie Sample",must_change_password:false};
  const ev={id:"00000000-0000-4000-8000-000000000003",name:"Community gathering",description:"An upcoming community event.",starts_at:"2099-06-01T12:00:00Z",venue:"Community hall",price_tzs:10000,status:"published",guests_allowed:true};
  const p={id:"00000000-0000-4000-8000-000000000004",person_id:person.id,purpose:"Event contribution",amount_tzs:10000,status:"verified",paid_at:"2026-12-01T12:00:00Z",reviewed_at:"2026-12-02T12:00:00Z",created_at:"2026-12-01T12:00:00Z",reference:"FIXTURE-1",event_id:ev.id};
  const pending={...p,id:"00000000-0000-4000-8000-000000000005",status:"pending",purpose:"Community support",amount_tzs:5000,reference:"FIXTURE-2"};
  const populated=!options.empty;
  const data={payment_proofs:options.empty?[]:[{id:"fixture-proof",person_id:person.id,purpose:"General giving",status:options.clarify?"clarification":"submitted",created_at:"2026-12-10T12:00:00Z",review_reason:options.clarify?"Please confirm recipient":null}],people:role==="owner"?[person,other]:[person],events:populated?[ev]:[],membership_applications:populated?[{id:"fixture-application",person_id:other.id,full_name:"Taylor Sample",reason:"Volunteer",skills:"Planning",status:"pending"}]:[],payments:populated?[p,pending]:[],contributions:populated?[{id:"fixture-contribution",payment_id:p.id,person_id:person.id,amount_tzs:p.amount_tzs}]:[],receipts:populated?[{id:"fixture-receipt",contribution_id:"fixture-contribution",issued_at:p.reviewed_at}]:[],expenses:[],support_requests:[],polls:[],assigned_tasks:[],issued_certificates:[],member_gifts:[],announcements:[],campaigns:[],event_suggestions:[],gallery_albums:[],gallery_photos:[],event_tickets:populated?[{id:"fixture-ticket",person_id:person.id,event_id:ev.id,token:"00000000-0000-4000-8000-000000000009"}]:[],event_staff_assignments:role==="staff"&&populated?[{event_id:ev.id,user_id:"fixture-auth"}]:[],ledger:[],ballots:[],notifications:[]};
  const calls=[],writes=[];let admitted=0;const admittedTokens=new Set();if(options.staffTwoEvents){const second={...ev,id:"00000000-0000-4000-8000-000000000008",name:"Second gathering"};data.events.push(second);data.event_staff_assignments.push({event_id:second.id,user_id:"fixture-auth"});}if(options.otherProof&&data.payment_proofs.length){data.payment_proofs[0].person_id=other.id;data.payment_proofs[0].suggested_amount_tzs=5000;data.payment_proofs[0].suggested_reference="FIXTURE-PROOF";data.payment_proofs[0].suggested_date="2026-12-10";}if(options.otherProof)data.people.push(other);
  class FixtureFormData{constructor(form){this.values=new Map();for(const tag of ["input","select","textarea"]){for(const input of form?.querySelectorAll(tag)||[])if(input.name&&!input.disabled)this.values.set(input.name,input.value);}}get(k){return this.values.get(k)||null;}set(k,v){this.values.set(k,v);}append(k,v){this.values.set(k,v);}}
  const api={rpc:async(name,args)=>{calls.push(["rpc",name]);if(options.mockStaff&&name==="event_attendance")return {admitted,issued:2,valid:2-admitted,revoked:0,duplicates:0,invalid:0,recent:[]};if(options.mockStaff&&name==="staff_scan"){writes.push([name,args]);if(options.scanError)throw Error("Fixture offline");const valid="00000000-0000-4000-8000-000000000009";let result=args.p_event!==ev.id?"wrong_event":args.p_token!==valid?"invalid":admittedTokens.has(args.p_token)?"already_used":args.p_admit?"admitted":"eligible";if(result==="admitted"){admitted++;admittedTokens.add(args.p_token);}return [{result,attendee:result==="invalid"?"":"Jamie Sample",event_name:ev.name}];}if(options.mockTreasury&&["review_payment_proof","respond_payment_proof","send_member_event_tickets"].includes(name)){writes.push([name,args]);if(name==="review_payment_proof"){const proof=data.payment_proofs.find(p=>p.id===args.p_id);if(proof)proof.status="verified";return true;}if(name==="respond_payment_proof"){const proof=data.payment_proofs.find(p=>p.id===args.p_id);if(proof)proof.status=args.p_status;return true;}return {count:2,already_sent:false};}if(name==="intake_is_open")return !!options.intake;if(name==="member_payments_open")return !!options.memberPayments;if(name==="member_payment_destination")return options.memberPayments?{confirmed:true,number:"000000",recipient:"Fixture recipient"}:null;if(name==="illustration_visible")return false;if(name==="portal_session_is_valid")return true;if(name==="portal_roles")return assignedRoles;if(name==="my_event_orders"||name==="my_sponsored_event_tickets")return [];if(name==="treasurer_event_parties")return populated?[{proof_id:"fixture-party",sponsor_id:options.otherProof?other.id:person.id,event_name:"Fixture paid party",guest_names:["Fixture Named Guest"],includes_member:true,seats:2,unit_tzs:25000,expected_total:50000,stage:"ready"}]:[];if(name==="has_role")return assignedRoles.includes(args.wanted)&&!options.denyRole&&!options.locked?.includes(args.wanted);if(name==="member_directory_roles")return data.people.map(p=>({person_id:p.id,assigned_roles:p.id===person.id?assignedRoles:[]}));if(name==="can_manage_gallery")return assignedRoles.some(r=>["admin","owner"].includes(r))&&!options.denyRole&&!options.denyGallery;if(name==="own_giving_progress")return [{verified_count:populated?1:0,consecutive_months:populated?1:0}];if(name==="giving_certificate_goal")return 6;if(name==="own_membership_token")return "00000000-0000-4000-8000-000000000009";throw Error("Unexpected RPC "+name);},rows:async(table,q)=>{calls.push(["rows",table]);let rows=data[table]||[];for(const [key,v] of Object.entries(q||{}))if(String(v).startsWith("eq."))rows=rows.filter(x=>String(x[key])===String(v).slice(3));return rows;},login:async()=>({id:"fixture-auth",factors:[]}),clearSession(){},signOut:async()=>{},signedUrl:async()=>"/fixture.png"};
  const loc={pathname:route,search:"",href:route,origin:"http://fixture.invalid"};
  const win={matchMedia:q=>({matches:/min-width:(?:900|1024)px/.test(q)&&!!options.desktop}),scrollTo(){},confirm:()=>false};
  const safeSource=source.replace(/^import .*?;\n/gm,"").replace(/^export /gm,"").replace("  void start();","  return {start,signedIn,go,chooseWorkspace};");
  const mount=new Function("document","window","location","navigator","localStorage","URLSearchParams","requestAnimationFrame","cancelAnimationFrame","history","createUI","money","approvalMissing","createAdmissionGate","FormData",safeSource+"\nreturn mountPortal;")(document,win,loc,{connection:{saveData:true}},{getItem:()=>null,setItem:()=>{}},class{get(){return null;}},()=>0,()=>{},{replaceState(){}},createUI,money,approvalMissing,createAdmissionGate,FixtureFormData);
  const control=mount(host,api,{intakeLocked:!options.intake,document:async()=>{}});
  await control.start();
  if(!options.signedOut&&["/admin","/member","/members","/treasurer","/staff"].includes(route))await control.signedIn({id:"fixture-auth",factors:[]});
  return {host,body:document.body,control,calls,writes,html:()=>host.toHTML(),main:()=>host.querySelector("main"),go:async name=>{await control.go(name);if(host.querySelector("main").textContent.includes("Unable to load"))throw Error(host.querySelector("main").textContent);}};
}

