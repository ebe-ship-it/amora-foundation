// Live application views. All financial and authorization decisions remain server-side.
import { mountPageGuide } from "./tours.mjs";
import { signOutKey } from "./api.mjs";
import { createUI, money } from "./ui/ui.mjs";
import { startLiveRefresh } from "./ui/live-refresh.mjs";
import { approvalMissing } from "./ui/treasury-validation.mjs";
import { createAdmissionGate } from "./ui/admission-gate.mjs";
export function mountPortal(host, api, adapters = {}) {
  const routes={members:{label:"Member",home:"Home"},admin:{label:"Administrator",home:"Admin",roles:["admin","owner"]},treasurer:{label:"Treasurer",home:"Treasurer",roles:["treasurer"]},staff:{label:"Event staff",home:"Event staff",roles:["staff"]},guest:{label:"Guest",home:"Home"}};
  const path=location.pathname.replace(/\/+$/,"").split("/")[1]||"";
  const route=["member","members","staff","treasurer"].includes(path)?"members":Object.hasOwn(routes,path)?path:"";
  const scope=route&&route!=="guest"?routes[route]:null;
  const legacyHome=path==="staff"?"Event staff":path==="treasurer"?"Treasurer":null;
  const portalName=({staff:"Event staff",treasurer:"Treasury"})[path]||scope?.label||"Member";
  let workspaceHome=route==="admin"?"Admin":"Home";
  const workspaces=[["Home","Member",null],["Event staff","Event staff","staff"],["Treasurer","Treasury","treasurer"]];
  const memberPages=["Home","Member events","Tickets","Giving","Membership","Certificates","Updates","Tasks","Gallery"];
  let user=null, person=null, roles=[], permitted=[], intake=false, page=scope?"Sign in":path==="guest"?"Guest":path==="events"?"Public events":path==="gallery"?"Gallery":path==="verify"?"Verify":path==="setup"?"Setup":path==="guide"?"Guide":path==="credits"?"Credits":"Home", sequence=0, busy=false;
  let cleanups=[];
  let menuOpen=false,menuButton=null,menuSync=null,memberPayments=false,paymentDestination="general",recentSubmittedProof=null,selectedAdminEvent=null;
  const adminPages=["Admin","People","Events","Admin giving","Communications","Guest inbox","Recognition","Manage gallery","Settings"];
  const dailyAdminTabs=["Admin","People","Events","Manage gallery"];
  const treasuryPages=["Treasurer","Payment queue","Ledger","Finance history","Expenses","Finance reports"];
  const pageLabels={"Public events":"Events",Admin:"Overview","Admin giving":"Giving & expenses","Guest inbox":"Guest message archive",Treasurer:"Overview","Event staff":"Check-in","Member events":"Events",Tickets:"Tickets",Account:"Profile & settings",Home:"Home","Manage gallery":"Gallery","Payment queue":"Payment verification","Finance history":"Payment history","Finance reports":"Reports"};
  const labelFor=name=>pageLabels[name]||name;
  const workspaceFor=name=>treasuryPages.includes(name)?"Treasurer":name==="Event staff"?"Event staff":adminPages.includes(name)?"Admin":memberPages.includes(name)?"Home":workspaceHome;
  const workspaceLabel=()=>workspaceHome==="Admin"?"Administration":workspaces.find(x=>x[0]===workspaceHome)?.[1]||"Member";
  const adminIcons={"Public events":"Tickets","Member events":"Tickets",Certificates:"Membership",Tasks:"Updates",Settings:"Account",People:"Account",Events:"Tickets","Admin giving":"Giving",Communications:"Updates","Guest inbox":"Updates",Recognition:"Membership","Payment queue":"Giving",Ledger:"Treasurer","Finance history":"Treasurer",Expenses:"Treasurer",Guest:"Giving",Verify:"Admin"};
  function allowedTabs(){
    if(!user)return scope?[]:["Home","Public events","Gallery","Verify"];
    if(!inScope())return ["Account"];
    if(route==="admin")return [...adminPages,"Account"];
    return [...memberPages,...(can("staff")?["Event staff"]:[]),...(can("treasurer")?treasuryPages:[]),"Account"];
  }
  function visibleTabs(){
    const allowed=allowedTabs();if(!user||!inScope()||route==="admin")return allowed;
    if(workspaceHome==="Treasurer")return allowed.filter(p=>treasuryPages.includes(p)||p==="Account");
    if(workspaceHome==="Event staff")return allowed.filter(p=>p==="Event staff"||p==="Account");
    return allowed.filter(p=>memberPages.includes(p)||p==="Account");
  }
  async function chooseWorkspace(next){
    menuOpen=false;menuSync?.();
    if(next==="Admin"){if(!admin()){report("Administration is only available to assigned administrators.",true);return;}if(route==="admin"){await go("Admin");return;}location.href="/admin";return;}
    if(route==="admin"){location.href="/member#"+encodeURIComponent(next);return;}
    await refreshIdentity();
    const role=workspaces.find(w=>w[0]===next)?.[2];
    if(role&&!roles.includes(role)){report("This role is no longer assigned.",true);workspaceHome="Home";await go("Home");return;}
    if(role&&!can(role)){report("This workspace is unavailable to your account.",true);return;}
    workspaceHome=next;await go(next);
  }
  // This preference stores no identity, credentials, or financial data.
  try{const saved=localStorage.getItem("amora-appearance");if(saved==="dark"||saved==="light")document.documentElement.dataset.theme=saved;}catch{}
  const reducedMotion=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches===true||navigator.connection?.saveData===true;
  const motionBehavior=()=>reducedMotion()?"auto":"smooth";
  const guideSteps={
    members:[["Get your ID","Ask an AMORA administrator for your membership ID and temporary password. There is no self-registration or personal email requirement."],["Sign in and change your password","Use Member portal. Choose a new private password at first sign-in, then sign in again. Never share your password."],["Explore your workspace","Home shows upcoming events. Membership contains your card and rewards. Giving, Tickets and Updates contain your own records."],["Contributions and tickets","When intake is open, follow official treasurer instructions, submit evidence and wait for verification. Save issued QR tickets privately."],["Need help?","Use Updates to contact support when enabled, or contact the administrator for a password reset."]],
    guest:[["Open guest access","No membership ID, password or email is required."],["Make a payment","Choose an event, pay the displayed M-Pesa number and upload your screenshot."],["Save your private reference","Use this reference to retrieve a verified receipt and issued ticket. Do not share it."],["Become a member","Submit the three-question request directly to the administrator."]],
    admin:[["Activate the first owner","Only the authorized foundation owner uses the one-time setup page and a private activation code from the project administrator."],["Sign in securely","Sign in to Administration with your AMORA ID and password. Other users cannot access this workspace just by knowing its URL."],["Issue accounts","Use Generate membership ID & password for members and staff. Give the displayed temporary credentials directly and privately to the recipient."],["Manage the foundation","Review member applications, publish real events and approved photographs, assign staff, tasks and roles."],["Recover access","Use audited password resets for ordinary accounts. Never ask a user to reveal their current password."]],
    treasurer:[["Receive your authorized account","The owner must assign your treasurer role. Change your initial password."],["Open Treasury","Sign in with your AMORA ID and switch to Treasury."],["Review payments","Compare evidence with the actual foundation bank or mobile-money transaction. Never mark a payment verified just because an image was uploaded."],["Keep records","Use the ledger and PDF reports for reconciliation. Propose expenses for independent approval; do not approve your own expense."]],
    staff:[["Receive staff access","Ask an administrator to assign staff duties and an event to your existing member account."],["Open Event Staff","Sign in with your AMORA ID and choose your assigned event."],["Check admission","Select your assigned event. Scan the ticket or enter its code manually. Confirm admission only after the server accepts it."],["Protect attendee data","Do not share ticket codes or admit people based only on a screenshot."]],
    public:[["Choose your workspace","Open Member, Guest or Administrator. Additional duties are available from the member workspace switcher."],["Get an issued account","Members and staff receive IDs and temporary passwords. Guests can contact AMORA, retrieve an existing ticket and request membership without logging in."],["View public information","Browse published events and approved photographs. Document verification checks a current foundation record."],["Need assistance?","Contact AMORA leadership directly if you do not yet have an account."]]
  };
  const e=(tag,text="",cls="")=>{const n=document.createElement(tag);n.textContent=String(text??"");if(cls)n.className=cls;return n;};
  const box=(...children)=>{const n=e("div","","stack");n.append(...children);return n;};
  const section=(title,...children)=>{const n=e("section","","card section");n.append(e("h2",title),...children);return n;};
  const ui=createUI({e,navIcon,reducedMotion,evidenceFile,privateReceiptPreview,doc:document,onError:error=>report(error?.message||"The operation failed.",true),runAction:async fn=>{if(busy)return;busy=true;try{return await fn();}finally{busy=false;}}});
  const date=v=>v&&!Number.isNaN(Date.parse(v))?new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Dar_es_Salaam"}).format(new Date(v)):"Not scheduled";
  const sum=rows=>rows.reduce((n,r)=>n+BigInt(r.amount_tzs),0n);
  const status=e("p","","notice");
  status.setAttribute("role","status");
  status.setAttribute("aria-live","polite");
  const report=(message,error=false)=>{status.textContent=message;status.hidden=!message;status.classList.toggle("red",error);status.classList.toggle("pack-notice",!!message&&!error);if(message&&typeof document.visibilityState==="string")ui.toast(message,{kind:error?"bad":"ok"});};
  const can=role=>permitted.includes(role);
  const admin=()=>can("admin")||can("owner");
  const active=()=>!!person&&person.status==="active"&&!!person.login_id;
  const inScope=()=>active()&&!person.must_change_password&&(!scope||(scope.roles?scope.roles.some(can):route==="members"?person.kind==="member":route==="guest"?person.kind==="guest":true));
  const href=(name,url,cls="")=>{const link=e("a",name,cls);link.href=url;return link;};
  const iconPaths={Location:"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1116 0z M12 7a3 3 0 100 6 3 3 0 000-6",More:"M5 12h.01 M12 12h.01 M19 12h.01","Status ok":"M5 12l4 4L19 6","Status wait":"M12 2a10 10 0 100 20 10 10 0 000-20z M12 6v6l4 2","Status bad":"M6 6l12 12 M18 6L6 18","Status info":"M12 2a10 10 0 100 20 10 10 0 000-20z M12 11v5 M12 7h.01","Theme sun":"M12 8a4 4 0 100 8 4 4 0 000-8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M19 5l-1.5 1.5 M6.5 17.5L5 19","Theme moon":"M20 15a8 8 0 01-11-11 9 9 0 1011 11z",Home:"M3 10l9-7 9 7v10h-6v-6H9v6H3z",Gallery:"M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01",Giving:"M12 20S3 15 3 8a5 5 0 019-3 5 5 0 019 3c0 7-9 12-9 12z",Tickets:"M3 7h18v4a2 2 0 000 4v4H3v-4a2 2 0 000-4z M13 7v12",Membership:"M3 5h18v14H3z M8 10h.01 M6 15h4 M13 10h5 M13 14h5",Updates:"M18 8a6 6 0 00-12 0v5l-2 3h16l-2-3z M10 20h4",Account:"M12 3a4 4 0 100 8 4 4 0 000-8z M4 21v-2a8 8 0 0116 0v2",Admin:"M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M9 12l2 2 4-4",Treasurer:"M3 6h18v14H3z M3 6l12-3 3 3 M16 12h5", "Event staff":"M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4 M8 8h3v3H8z M13 13h3v3h-3z","Manage gallery":"M4 4h16v16H4z M12 8v8 M8 12h8","Sign in":"M11 4h9v16h-9 M3 12h12 M11 8l4 4-4 4"};
  function navIcon(name){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("width","22");svg.setAttribute("height","22");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.65");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");svg.setAttribute("aria-hidden","true");const p=document.createElementNS(svg.namespaceURI,"path");p.setAttribute("d",iconPaths[adminIcons[name]||name]||iconPaths.Home);svg.append(p);return svg;}
  const row=(title,detail,...actions)=>{const n=e("article","","line live-line");const copy=box(e("strong",title),e("p",detail,"muted"));n.append(copy);if(actions.length){const group=e("div","","live-actions");group.append(...actions);n.append(group);}return n;};
  function statusArt(name){const node=e("span","","status-art");node.dataset.animation=name;node.setAttribute("aria-hidden","true");return node;}
  const list=(items,empty,make)=>items.length?items.map(make):[e("p",empty,"empty")];
  function disclosure(label,child,cls="form-disclosure"){
    const d=e("details","",cls),summary=e("summary",label);
    d.append(summary,child);return d;
  }
  function formDisclosure(node,label){return disclosure(label||node.querySelector("h2")?.textContent||"Open form",node);}
  function compactRows(root){
    for(const item of root.querySelectorAll(".live-line")){
      const extra=[...item.children].slice(1);
      if(!extra.length||extra.some(x=>x.classList.contains("row-menu")))continue;
      const controls=e("div","","row-menu-content");controls.append(...extra);
      const d=disclosure("⋯",controls,"row-menu");
      d.firstElementChild.setAttribute("aria-label","Actions for "+(item.querySelector("strong")?.textContent||"record"));item.append(d);
    }
  }
  function workspaceHeading(title,description){
    const head=e("div","","workspace-heading");head.append(e("span",(user?workspaceLabel():scope?.label)?.toUpperCase()||"AMORA","eyebrow"),e("h1",title));
    if(description)head.append(e("p",description,"muted"));return head;
  }
  function shortcut(target,title,detail,count){
    const tile=button("",()=>go(target),"workspace-tile");tile.dataset.guideDestination=target;
    const top=e("div","","workspace-tile-top");top.append(navIcon(target),e("span","↗","tile-arrow"));
    tile.append(top,e("strong",title),e("small",detail));if(count!==undefined)tile.append(e("span",String(count),"tile-count"));return tile;
  }
  function groupGrid(items){const grid=e("div","","workspace-grid");grid.append(...items);return grid;}
  function listWithForm(node,forms=[]){const firstRecord=node.children[1]||null;for(const form of forms.filter(Boolean))node.insertBefore(formDisclosure(form),firstRecord);return node;}
  function arrangeSections(source,title,description,groups){
    const parts=[...source.children],heading=node=>node.querySelector("h2")?.textContent;
    const find=(name,tag)=>parts.find(node=>node.tagName===tag&&heading(node)===name);
    const actions=[];const result=box();
    for(const [listTitle,...formTitles] of groups){
      const panel=find(listTitle,"SECTION");if(!panel)continue;panel.dataset.adminSection=listTitle;
      for(const name of formTitles){const node=find(name,"FORM");if(!node)continue;const label=({"Publish announcement":"New announcement","Create poll":"New poll","Assign a task":"Assign task","Issue approved certificate":"Issue certificate","Allocate approved gift":"Allocate gift","Create fundraising campaign":"Create campaign","Create event":"Create an event","Assign event staff":"Assign staff"})[name]||name;actions.push(button(label,()=>openMemberSheet(name,node),"primary"));}compactRows(panel);result.append(panel);
    }
    result.prepend(ui.pageHeader({title,sub:description,actions}));return result;
  }
  function button(label,action,cls=""){
    const b=e("button",label,cls);b.type="button";
    b.addEventListener("click",async()=>{if(busy)return;busy=true;b.disabled=true;try{await action();}catch(error){report(error?.message||"The operation failed.",true);}finally{busy=false;b.disabled=false;}});
    return b;
  }
  let formSerial=0;
  function form(title,fields,action,label="Save",disabled=false){
    const errorId="amora-form-feedback-"+(++formSerial);const n=e("form","","card section live-form");n.append(e("h2",title));
    for(const f of fields){
      const l=e("label",f.label);let input;
      if(f.options){input=e("select");for(const opt of f.options){const item=e("option",opt.label);item.value=opt.value;input.append(item);}}
      else if(f.type==="textarea")input=e("textarea");
      else {input=e("input");input.type=f.type||"text";}
      input.name=f.name;input.required=f.required!==false;input.disabled=disabled;
      if(f.maxLength)input.maxLength=f.maxLength;if(f.min!==undefined)input.min=f.min;if(f.max!==undefined)input.max=f.max;if(f.step)input.step=f.step;
      if(f.accept)input.accept=f.accept;if(f.autocomplete)input.autocomplete=f.autocomplete;
      if(f.type==="number"&&f.step==="1")input.inputMode="numeric";
      if(["id","next","token","code","reference"].includes(f.name)){input.spellcheck=false;input.autocapitalize=f.name==="id"||f.name==="next"?"characters":"off";}
      if(f.type==="password")input.spellcheck=false;
      if(f.name==="name"&&f.type==="text")input.autocomplete=f.autocomplete||"name";
      input.setAttribute("aria-describedby",errorId);
      if(f.value!==undefined&&f.type!=="file")input.value=f.value;
      l.append(input);n.append(l);
    }
    const inline=e("p","","form-feedback");inline.id=errorId;inline.hidden=true;inline.setAttribute("role","alert");const submit=e("button",label,"primary pack-primary");submit.type="submit";submit.disabled=disabled;n.append(inline);if(disabled){const why=e("p","This action is unavailable right now.","muted");why.id=errorId+"-disabled";submit.setAttribute("aria-describedby",why.id);n.append(why);}n.append(submit);
    n.addEventListener("submit",async event=>{event.preventDefault();if(busy||disabled)return;busy=true;inline.hidden=true;inline.textContent="";submit.disabled=true;submit.textContent=n.workingLabel||"Working…";submit.classList.add("pack-busy");submit.setAttribute("aria-busy","true");const fieldsData=new FormData(n);try{await action(fieldsData,n);}catch(error){inline.textContent=error?.message||"The operation failed. Try again.";inline.hidden=false;report(inline.textContent,true);}finally{busy=false;submit.disabled=disabled;submit.textContent=label;submit.classList.remove("pack-busy");submit.removeAttribute("aria-busy");n.refreshSubmitState?.();}});
    return n;
  }
  const value=(f,k)=>String(f.get(k)||"").trim();
  const amount=(f,k="amount",allowZero=false)=>{const s=value(f,k);if(!/^\d{1,10}$/.test(s)||Number(s)>(1e9)||(!allowZero&&Number(s)<1))throw Error("Enter a valid whole-shilling amount.");return Number(s);};
  const field=(name,label,type="text",extra={})=>({name,label,type,...extra});
  const opt=(value,label)=>({value,label});
  const yesNo=[opt("true","Yes"),opt("false","No")];
  const own=(table,select="*")=>all(table,{select,person_id:"eq."+person.id});
  const proofColumns="id,person_id,purpose,event_id,campaign_id,status,created_at,reviewed_at,review_reason,member_reply,review_started_at,suggested_amount_tzs,suggested_reference,suggested_date";
  const proofLabel=p=>({uploading:"Upload incomplete",submitted:p.review_started_at?"Under review":"Submitted",clarification:"More information needed",verified:"Verified",rejected:"Rejected"}[p.status]||p.status);
  async function all(table,query={},authenticated=true) {
    const records=[];
    for(let offset=0;offset<20000;offset+=500){
      const primaryOrder=table==="ballots"?"poll_id,person_id":table==="event_staff_assignments"?"event_id,user_id":"id";
      const order=query.order?query.order+","+primaryOrder:primaryOrder;
      const batch=await api.rows(table,{...query,order,limit:"500",offset:String(offset)},authenticated);
      if(!Array.isArray(batch))throw Error("Unexpected database result.");
      records.push(...batch);if(batch.length<500)return records;
    }
    throw Error("Too many records for this view. Use a filtered report.");
  }
  async function refreshIdentity(){
    if(!user)return;
    if(await api.rpc("portal_session_is_valid")!==true)throw Object.assign(Error("Your session is no longer valid. Sign in again."),{status:401});
    let rows=await api.rows("people",{select:"id,auth_id,login_id,full_name,kind,status,created_at,must_change_password",auth_id:"eq."+user.id,limit:"1"});
     person=rows[0]||null;
    if(!active())throw Object.assign(Error("Your AMORA account has not been issued or is inactive."),{status:403});
    roles=(await api.rpc("portal_roles")||[]).map(r=>typeof r==="string"?r:r.portal_roles).filter(role=>role&&role!=="it");
    permitted=(await Promise.all(roles.map(async role=>await api.rpc("has_role",{wanted:role})===true?role:null))).filter(Boolean);
    try{memberPayments=await api.rpc("member_payments_open")===true;}catch{memberPayments=false;}
  }
  async function signedIn(nextUser){user=nextUser;person=null;roles=[];permitted=[];page=scope?.home||"Home";workspaceHome=route==="admin"?"Admin":"Home";try{await refreshIdentity();if(route==="admin"&&person.kind==="member"&&!roles.some(r=>r==="owner"||r==="admin")&&!person.must_change_password){location.replace?.("/member#Home");if(!location.replace)location.href="/member#Home";return;}if(scope&&!inScope())page="Account";else if(scope){try{const dest=decodeURIComponent((location.hash||"").slice(1))||legacyHome;if(allowedTabs().includes(dest)){page=dest;workspaceHome=workspaceFor(page);}else if(dest&&workspaces.some(w=>w[0]===dest&&roles.includes(w[2]))){page="Account";}history.replaceState({amoraPage:page},"",(route==="members"?"/member":location.pathname)+"#"+encodeURIComponent(page));}catch{}}await render();}catch(error){api.clearSession();user=null;person=null;roles=[];permitted=[];page="Sign in";await render();throw error;}}
  async function signOut(){menuOpen=false;sequence++;try{history.replaceState(null,"",location.pathname);}catch{}try{await api.signOut();report("Signed out.");}catch{report("Local session cleared. Server sign-out could not be confirmed.",true);}finally{api.clearSession();user=null;person=null;roles=[];permitted=[];page=scope?"Sign in":"Home";await render();}}
  async function action(name,args,message){await api.rpc(name,args);report(message);await refreshIdentity();await render();}
  const confirmAction=(label,fn)=>button(label,async()=>{const answer=await ui.confirmDialog({title:label+"?",confirmLabel:label,danger:/^(Remove|Reject|Revoke|Suspend|Cancel|Unpublish)/i.test(label)});if(answer.confirmed)await fn();});
  const fileInput=(required=true)=>field("evidence","Payment evidence (PNG, JPEG, WebP or PDF)","file",{accept:"image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf",required});
  async function evidenceFile(f){
    const file=f.get("evidence");
    if(!(file instanceof File)||file.size<8)throw Error("Choose your receipt screenshot or PDF.");
    if(file.size>4194304)throw Error("This file exceeds 4 MB. Choose a smaller PDF or crop a copy of your screenshot. Keep the amount, date and transaction ID visible.");
    const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),a=String.fromCharCode(...b);
    const type=b[0]===255&&b[1]===216&&b[2]===255?"image/jpeg":b[0]===137&&a.slice(1,8)==="PNG\r\n\x1a\n"?"image/png":a.startsWith("RIFF")&&a.slice(8,12)==="WEBP"?"image/webp":a.startsWith("%PDF-")?"application/pdf":null;
    if(!type)throw Error("Choose a PNG, JPEG, WebP screenshot or PDF. HEIC is not supported.");
    if(file.type===type)return file;
    if(file.type&&file.type!=="application/octet-stream")throw Error("This attachment’s name or type doesn’t match its contents. Choose another copy.");
    return new File([file],file.name,{type,lastModified:file.lastModified});
  }
  const header=e("header","","app-header live-header");const main=e("main","","wrap");main.id="content";main.tabIndex=-1;
  const nav=e("nav","","live-nav");nav.setAttribute("aria-label","Portal navigation");
  host.replaceChildren(header,nav,main);
  if(typeof ResizeObserver==="function"){
    const headerSize=new ResizeObserver(()=>{
      if(!host.isConnected){headerSize.disconnect();return;}
      if(host.classList.contains("home-editorial-mode")){
        const height=header.getBoundingClientRect().height;
        if(height>0)host.style.setProperty("--home-header-block",height+"px");
      }
    });
    headerSize.observe(header);
  }
  // The shell is presentation-only. All destinations are intersected with the existing role checks.
  let shellSheet=null, notificationOwner=null, unreadCount=null, shellBell=null, offlineChip=null;
  const shellGroups={
    Home:[["Main",["Home","Member events","Tickets","Giving"]],["Me",["Membership","Certificates","Tasks","Updates"]],["More",["Gallery","Account"]]],
    Treasurer:[["Main",["Treasurer","Payment queue","Finance history","Ledger"]],["More",["Expenses","Finance reports","Account"]]],
    "Event staff":[["Main",["Event staff","Account"]]],
    Admin:[["Main",["Admin","People","Events","Manage gallery"]],["More",["Admin giving","Communications","Guest inbox","Recognition","Settings","Account"]]]
  };
  function paintBell(){
    if(!shellBell)return;
    const count=notificationOwner===person?.id?unreadCount:null;
    const old=shellBell.querySelector(".am-shell-count");old?.remove();
    shellBell.setAttribute("aria-label",count?"Updates, "+count+" unread":"Updates");
    if(count)shellBell.append(e("span",String(count),"am-shell-count"));
  }
  function rememberNotifications(rows,owner,version){
    if(!owner||person?.id!==owner||sequence!==version)return;
    notificationOwner=owner;unreadCount=rows.filter(n=>n.read_at==null).length;paintBell();
  }
  function updateOffline(){if(offlineChip)offlineChip.hidden=navigator.onLine!==false;}
  window.addEventListener?.("offline",updateOffline);
  window.addEventListener?.("online",updateOffline);
  function drawSignedShell(){
    menuOpen=false;menuButton=null;menuSync=null;host.classList.remove("menu-open");nav.dataset.menuOpen="false";nav.onfocusout=null;nav.onkeydown=null;
    const tabs=visibleTabs().filter(name=>name!=="Settings"||can("owner")||page==="Settings");
    const allowed=new Set(tabs),groups=(shellGroups[workspaceHome]||shellGroups.Home).map(([label,keys])=>[label,keys.filter(k=>allowed.has(k))]).filter(([,keys])=>keys.length);
    const known=new Set(groups.flatMap(([,keys])=>keys));
    const extra=tabs.filter(k=>!known.has(k));if(extra.length)groups.push(["More",extra]);
    const isStaff=workspaceHome==="Event staff",hasBottom=inScope()&&!isStaff&&tabs.length>1;
    host.classList.toggle("am-shell-has-bottom",hasBottom);
    const brand=()=>{const link=href("","/","am-shell-brand"),img=e("img");img.src="/assets/amora-emblem.svg";img.alt="";img.width=36;img.height=36;link.setAttribute("aria-label","AMORA Foundation home");const words=e("span","","am-shell-brand-words");words.append(e("strong","AMORA"),e("small","FOUNDATION"));link.append(img,words);return link;};
    const entries=user&&active()&&!person.must_change_password&&person.kind==="member"?workspaces.filter(([,label,role])=>!role||roles.includes(role)):[];
    if(entries.length&&admin())entries.push(["Admin","Administration",null]);
    const makeSwitcher=()=>{if(entries.length<2)return null;const select=e("select","","role-switcher am-shell-switcher");select.setAttribute("aria-label","Switch workspace");for(const [id,label,role] of entries){const o=e("option",label+(role&&!can(role)?" · locked":""));o.value=id;select.append(o);}select.value=workspaceHome;select.addEventListener("change",()=>{const next=select.value;void chooseWorkspace(next).catch(error=>{report(error.message,true);drawShell();});});return select;};
    const help=()=>button("Help",()=>openPageHelp(),"am-shell-quiet");
    const logout=()=>button("Sign out",signOut,"am-shell-quiet");
    const theme=()=>{const dark=document.documentElement.dataset.theme==="dark",b=button("",()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==="dark"?"light":"dark";try{localStorage.setItem("amora-appearance",document.documentElement.dataset.theme);}catch{}for(const t of header.querySelectorAll(".am-shell-theme")){const nextDark=document.documentElement.dataset.theme==="dark";t.replaceChildren(navIcon(nextDark?"Theme sun":"Theme moon"));t.setAttribute("aria-pressed",String(nextDark));t.title=nextDark?"Use light appearance":"Use dark appearance";}}, "am-shell-icon am-shell-theme theme-control");b.append(navIcon(dark?"Theme sun":"Theme moon"));b.setAttribute("aria-label","Toggle light and dark appearance");b.setAttribute("aria-pressed",String(dark));b.title=dark?"Use light appearance":"Use dark appearance";return b;};
    const navButton=(name,shortLabel)=>{const b=button("",()=>go(name),"nav-item am-shell-nav-item");b.append(navIcon(name),e("span",shortLabel||labelFor(name)));if(name===page)b.setAttribute("aria-current","page");return b;};
    const sidebar=e("div","","am-shell-sidebar");
    sidebar.append(brand(),e("p",workspaceLabel(),"am-shell-workspace"));
    for(const [label,keys] of groups){const group=e("section","","am-shell-group");group.append(e("p",label,"am-shell-group-label"),...keys.map(k=>navButton(k)));if(workspaceHome==="Admin"&&label==="More"){const details=disclosure("More",group,"admin-nav-drawer am-shell-admin-more");details.open=keys.includes(page);sidebar.append(details);}else sidebar.append(group);}
    const end=e("div","","am-shell-end");end.append(help(),logout());sidebar.append(end);
    const mobile=e("div","","am-shell-bottom");
    const primary=(groups.find(([label])=>label==="Main")?.[1]||[]).slice(0,4);
    const rest=tabs.filter(k=>!primary.includes(k));
    const short={"Payment queue":"Verify","Finance history":"History"};
    if(hasBottom){
      mobile.append(...primary.map(k=>navButton(k,short[k])));
      const more=button("",()=>{if(shellSheet?.open)return;const content=e("div","","am-shell-more-content"),tiles=e("div","","am-shell-more-grid");if(workspaceHome==="Admin")tiles.classList.add("admin-nav-drawer");tiles.append(...rest.map(k=>navButton(k)));content.append(tiles);const sw=makeSwitcher();if(sw)content.append(sw);content.append(help(),logout());shellSheet=ui.sheet({title:"More",content});shellSheet.classList.add("am-shell-more-sheet");more.setAttribute("aria-expanded","true");const opened=shellSheet;opened.addEventListener("close",()=>{more.setAttribute("aria-expanded","false");if(shellSheet===opened)shellSheet=null;},{once:true});},"nav-item am-shell-nav-item am-shell-more-button");
      more.append(navIcon("More"),e("span","More"));more.setAttribute("aria-haspopup","dialog");more.setAttribute("aria-expanded","false");if(rest.includes(page))more.setAttribute("aria-current","page");mobile.append(more);
    }
    nav.className="am-shell-navigation";nav.id="workspace-navigation";nav.hidden=false;nav.replaceChildren(sidebar,mobile);
    const actions=e("div","","am-shell-actions"),desktop=e("div","","am-shell-desktop-controls");
    const sw=makeSwitcher();if(sw)desktop.append(sw);desktop.append(theme());actions.append(desktop);
    offlineChip=e("span","Offline","am-shell-offline");actions.append(offlineChip);updateOffline();
    shellBell=null;if(allowedTabs().includes("Updates")){shellBell=button("",()=>go("Updates"),"am-shell-icon am-shell-bell");shellBell.append(navIcon("Updates"));actions.append(shellBell);paintBell();}
    const avatar=ui.avatarMenu({name:person?.full_name,id:person?.login_id,items:[]});const panel=avatar.querySelector(".am-ui-avatar-menu");
    if(panel){
      if(allowedTabs().includes("Account"))panel.append(navButton("Account"));
      if(isStaff&&allowed.has("Event staff"))panel.append(navButton("Event staff"));
      
      const mobileControls=e("div","","am-shell-mobile-controls"),switcher=makeSwitcher();if(switcher)mobileControls.append(switcher);mobileControls.append(theme(),help(),logout());panel.append(mobileControls);
      
    }
    actions.append(avatar);
    header.className="am-shell-header";const mobileBrand=brand();mobileBrand.classList.add("am-shell-mobile-brand");header.replaceChildren(mobileBrand,actions);
  }
  const publicPortalLinks=[["Member sign-in","/member"],["Guest ticket lookup","/guest"],["Administrator","/admin"],["Treasury","/treasurer"],["Event staff","/staff"],["Verify a document","/verify"],["Help","/guide"]];
  function observeMemberData(refresh){
    if(typeof document.visibilityState!=="string")return;
    const version=sequence,owner=person?.id;
    const current=()=>sequence===version&&person?.id===owner&&!!user;
    const editing=()=>!!document.querySelector("dialog[open]")||!!document.activeElement?.closest?.("form,details[open],input,select,textarea,.am-ui-data");
    const stop=startLiveRefresh(async()=>{if(!current()||busy||editing())return;await refresh(()=>current()&&!busy&&!editing());});cleanups.push(stop);
  }
  const proofChangeNotices=(before,after)=>{
    const old=new Map(before.map(p=>[p.id,p.status])),counts={verified:0,clarification:0,rejected:0};
    for(const p of after)if(old.has(p.id)&&old.get(p.id)!==p.status&&Object.hasOwn(counts,p.status))counts[p.status]++;
    const messages=[];if(counts.verified)messages.push(counts.verified===1?"Your payment was verified.":counts.verified+" payments were verified.");if(counts.clarification)messages.push(counts.clarification===1?"The treasurer has a question about your payment.":counts.clarification+" payments need your reply.");if(counts.rejected)messages.push(counts.rejected===1?"Your payment was not approved.":counts.rejected+" payments were not approved.");
    if(messages.length)ui.toast(messages.join(" "),{kind:counts.clarification||counts.rejected?"wait":"ok",action:{label:counts.clarification?"Reply":counts.rejected?"See why":"Open Giving",run:()=>go("Giving")}});
  };
  function openMemberSheet(title,content){if(shellSheet?.open)shellSheet.close();const sheet=ui.sheet({title,content});shellSheet=sheet;sheet.classList.add("am-member-sheet");sheet.addEventListener("close",()=>{if(shellSheet===sheet)shellSheet=null;},{once:true});return sheet;}
  function drawShell(){
    if(shellSheet?.open){const old=shellSheet;shellSheet=null;old.close();}
    if(nav.parentElement!==host)host.insertBefore(nav,main);
    if(!user){shellBell=null;offlineChip=null;notificationOwner=null;unreadCount=null;ui.toast("");}
    host.classList.toggle("redesign-shell",!!user);host.classList.toggle("am-public-shell",!user);host.dataset.publicPage=!user?page:"";
    host.dataset.workspace=page==="Guest"?"guest":workspaceHome==="Admin"?"admin":workspaceHome==="Treasurer"?"treasury":workspaceHome==="Event staff"?"staff":user?"member":"public";
    host.classList.toggle("signed-in",!!user);host.classList.toggle("workspace-layout",!!user);
    host.classList.toggle("public-mode",!user&&!scope);host.classList.toggle("login-mode",!user&&!!scope);
    const editorialHome=!user&&!scope&&page==="Home";host.classList.toggle("home-editorial-mode",editorialHome);
    if(user){drawSignedShell();return;}
    host.classList.remove("am-shell-has-bottom");header.className="app-header live-header";nav.className="live-nav";
    const brand=href("","/","am-public-brand"),emblem=e("img");emblem.src="/assets/amora-emblem.svg";emblem.alt="";emblem.width=32;emblem.height=32;
    brand.setAttribute("aria-label","AMORA Foundation home");
    const words=e("span","","am-public-brand-words");words.append(e("strong","AMORA"),e("small","FOUNDATION"));brand.append(emblem,words);
    const links=[["Home","/"],["About","/#our-purpose"],["Get involved","/#home-ways"],["Events","/events"],["Gallery","/gallery"],["Contact","/guest"]];
    const center=e("nav","","am-public-center");center.setAttribute("aria-label","Homepage navigation");
    for(const [label,to] of links){const item=href(label,to);if(location.pathname===to)item.setAttribute("aria-current","page");center.append(item);}
    const actions=e("div","","am-public-actions");
    const theme=button("",()=>{const dark=document.documentElement.dataset.theme!=="dark";document.documentElement.dataset.theme=dark?"dark":"light";try{localStorage.setItem("amora-appearance",document.documentElement.dataset.theme);}catch{}theme.replaceChildren(navIcon(dark?"Theme sun":"Theme moon"));theme.setAttribute("aria-pressed",String(dark));},"am-public-icon theme-control");
    const dark=document.documentElement.dataset.theme==="dark";theme.append(navIcon(dark?"Theme sun":"Theme moon"));theme.setAttribute("aria-label","Toggle light and dark appearance");theme.setAttribute("aria-pressed",String(dark));
    const member=href("","/member","am-public-sign-in");member.setAttribute("aria-label","Member sign-in");member.append(e("span","Member sign-in","am-public-long"),e("span","Sign in","am-public-short"));
    const menu=e("button","Menu","am-public-icon am-public-menu");menu.type="button";menu.setAttribute("aria-controls","workspace-navigation");menu.setAttribute("aria-haspopup","dialog");menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Open navigation menu");
    nav.className="am-public-menu-links";nav.id="workspace-navigation";nav.hidden=true;nav.onfocusout=null;nav.onkeydown=null;
    const menuLinks=e("div","","am-public-menu-grid");for(const [label,to] of links)menuLinks.append(href(label,to));
    const portals=e("div","","am-public-menu-grid");for(const [label,to] of publicPortalLinks)portals.append(href(label,to));
    nav.replaceChildren(menuLinks,e("h3","Portal access"),portals);
    menuOpen=false;menuButton=menu;menuSync=()=>{};
    menu.addEventListener("click",()=>{
      if(shellSheet?.open)return;
      const menuContent=e("div","","am-public-menu-content");nav.hidden=false;menuContent.append(nav);
      const sheet=ui.sheet({title:"Explore AMORA",content:menuContent});shellSheet=sheet;sheet.classList.add("am-public-menu-sheet");
      menu.setAttribute("aria-expanded","true");menu.setAttribute("aria-label","Close navigation menu");
      sheet.addEventListener("close",()=>{if(shellSheet===sheet)shellSheet=null;if(!user&&header.contains(menu)){nav.hidden=true;host.insertBefore(nav,main);menu.focus({preventScroll:true});}menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Open navigation menu");},{once:true});
    });
    actions.append(theme,member,menu);header.className="app-header live-header am-public-header";header.replaceChildren(brand,center,actions);

  }
  function focusPage() {
    const heading = main.querySelector("h1") || main;
    heading.tabIndex = -1;
    heading.focus?.({preventScroll:true});
  }
  async function go(next){
    if(!scope&&["Home","Guest","Gallery","Verify","Guide","Sign in","Public events"].includes(next)){
      const target={Home:"/",Guest:"/guest",Gallery:"/gallery",Verify:"/verify",Guide:"/guide","Sign in":"/member","Public events":"/events"}[next];if(location.pathname!==target){location.href=target;return;}
    }
    if(user&&!allowedTabs().includes(next)){menuOpen=false;menuSync?.();report("You do not have access to this workspace.",true);return;}
    menuOpen=false;menuSync?.();if(page!==next)report("");if(scope&&user&&page!==next){try{history.pushState({amoraPage:next},"",(route==="members"?"/member":location.pathname)+"#"+encodeURIComponent(next));}catch{}}if(next!=="Account")workspaceHome=workspaceFor(next);page=next;await render();focusPage();window.scrollTo({top:0,behavior:"auto"});
  }

  function ticketPreview(data){
    const canvas=e("canvas","","approved-ticket-preview");
    canvas.hidden=true;
    canvas.setAttribute("role","img");
    canvas.setAttribute("aria-label",data.status==="sample"?"Sample AMORA event pass, not valid for entry":"AMORA event pass for "+data.title+". Keep your ticket private.");
    const feedback=e("p","Preparing the ticket preview…","muted");
    feedback.setAttribute("role","status");feedback.hidden=true;
    const panel=disclosure(data.status==="sample"?"View sample ticket":"View issued ticket",box(feedback,canvas),"form-disclosure");
    let begun=false;
    panel.addEventListener("toggle",async()=>{
      if(!panel.open||begun)return;
      begun=true;feedback.hidden=false;
      try{const {renderTicket}=await import("./documents.mjs");await renderTicket(canvas,data);canvas.hidden=false;feedback.hidden=true;}
      catch{feedback.textContent="The preview could not open. You can still try downloading the ticket.";begun=false;}
    });
    return panel;
  }

  function guideContent(initial=route||"public"){
    const content=box(ui.pageHeader({eyebrow:"AMORA / START HERE",title:"Your guide to AMORA",sub:"Choose a workspace to see how to get started and use it safely."}));
    const choices=e("div","","guide-tabs"),steps=e("ol","","guide-steps");
    const labels={public:"Visitor",members:"Member",guest:"Guest",admin:"Admin",treasurer:"Treasurer",staff:"Event staff"};
    let selected="public";
    function select(key){selected=key;
      choices.replaceChildren(...Object.entries(labels).map(([id,label])=>{const b=e("button",label,"guide-tab");b.type="button";b.setAttribute("aria-pressed",String(id===key));b.addEventListener("click",()=>select(id));return b;}));
      steps.replaceChildren(...guideSteps[key].map(([title,detail],i)=>{const item=e("li","","guide-step");const copy=box(e("strong",title),e("p",detail));item.append(e("span",String(i+1).padStart(2,"0"),"step-number"),copy);return item;}));
    }
    select(Object.hasOwn(guideSteps,initial)?initial:"public");content.append(choices,button("Start interactive walkthrough",()=>replayTour(selected),"primary"),steps,href("All portal links","/","back-link"));
    if(adapters.document){
      const sample={kind:"ticket",title:"AMORA Garden Soirée",name:"Sample Attendee",date:"Example date · 6:00 p.m. EAT",detail:"Dar es Salaam",serial:"DEMO-0001",token:"00000000-0000-4000-8000-000000000001",status:"sample"};
      const demo=section("See a sample AMORA ticket",e("p","This example is not valid for admission. Your own ticket is issued after event registration or payment verification."),
        ticketPreview(sample),
        button("Download sample ticket PNG",()=>adapters.document(sample,"png"),"section-link"),
        button("Download sample ticket PDF",()=>adapters.document(sample,"pdf"),"section-link"));
      demo.id="sample-ticket";content.append(demo);
    }
    return content;
  }
  function openGuide(){
    const dialog=e("dialog","","guide-dialog");dialog.setAttribute("aria-label","AMORA user guide");
    const close=e("button","Close guide","quiet-button");close.type="button";close.addEventListener("click",()=>dialog.close());
    dialog.append(close,guideContent());const opener=document.activeElement;dialog.addEventListener("close",()=>{dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});document.body.append(dialog);dialog.showModal();
  }
  function openPageHelp(){
    const signInHelp="Use the AMORA membership ID and password issued by your administrator, not an email address. If this is your first sign-in, change the temporary password when prompted, then sign in again. If you forgot your credentials, contact your administrator privately for a reset. Never send your password in a group chat.";
    const texts={Home:"Use your next event and quick actions to access Giving, Membership or Gallery.",Membership:"Flip your member card. Rewards and approved certificates appear below it.",Giving:"Verified transfers and pending submissions are separate. Use the M-Pesa payment instructions, then upload your confirmation under Submit payment proof.",Tickets:"Choose an upcoming event or download your issued QR ticket. Keep the QR private.",Account:"Update your name, ID or password here. Contact an AMORA administrator for a password reset.",Admin:"Open a workspace tile. Use the People section to issue credentials.",People:"Review requests and open Issue AMORA credentials. Share the initial password privately.",Treasurer:"Open Payment verification and independently confirm each transfer before approval.",Guest:"No account is required. Use your private payment reference to retrieve a verified receipt or ticket.",Verify:"Scan the QR printed on a member card, receipt or certificate. Event tickets must be checked by assigned staff.",Gallery:"Open an approved album, swipe or use the previous and next controls."};
    const dialog=e("dialog","","guide-dialog");dialog.setAttribute("aria-label","Help for "+labelFor(page));
    dialog.append(e("h2",labelFor(page)+" help"),e("p",!user&&scope||page==="Sign in"?signInHelp:texts[page]||"Use the navigation menu to open the appropriate workspace."),...((user||(!scope&&page!=="Sign in"))?[e("p","For account or payment assistance, contact AMORA leadership directly. No public contact address has been confirmed."),button("Replay walkthrough",()=>{dialog.close();replayTour();},"section-link")]:[]),button("Close",()=>dialog.close(),"primary"));
    dialog.addEventListener("close",()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
  }
  const tourProgress=new Map();
  const tourDismissed=new Set();
  const tourCopy={
    members:[["Your AMORA home","Use the menu to open Events, Giving, Tickets and Membership. Home shows your next event and contribution totals."],["Your member card","Open Membership to find your card. Keep your ID and password private."],["Make a contribution","Open Giving. When intake is open, follow the official M-Pesa instructions, upload your receipt and wait for verification."],["Your event ticket","Open Tickets after payment is verified. Save the QR and show it to assigned event staff at the entrance."],["Need help?","Open Updates for messages and support, or use Help to replay this tour."]],
    admin:[["Manage AMORA","Start in Administration. Open the menu or choose a workspace tile."],["Add members and staff","Go to People. Issue credentials and assign appropriate duties. Give temporary passwords privately."],["Create an event","Go to Events, create a draft, review its venue and price, then publish it. Assign event staff before admission begins."],["Publish photographs","Open Gallery management, create an album linked to an event, upload photographs with permission, then publish."],["Manage payments","In Settings, the owner confirms the official M-Pesa destination with their password. Member and guest intake are separate switches. Leave them closed until ready."],["Get help anytime","Open Help from the menu to review instructions or replay this tour."]],
    treasurer:[["Your treasury workspace","Open Payment verification to see submitted receipts."],["Check the real transaction","Compare receipt details against the actual M-Pesa records. Review duplicate-reference hints; a hint alone does not prove fraud."],["Confirm or ask a question","Verify only a confirmed transfer. If information is missing, request clarification or reject with a reason."],["Reports and ledger","Use Ledger and Reports for recorded balances and PDF exports. Expenses require separate approval."]],
    staff:[["Choose your assigned event","Open Check-in and select the correct event."],["Scan a ticket","Tap Start camera and allow camera permission. Alternatively upload a QR image or enter the ticket code."],["Verify then admit","Tap Verify ticket, then Confirm admission only when the ticket is eligible. Already admitted tickets cannot be used twice."],["Check your activity","Attendance includes all assigned scanners and refreshes every 20 seconds. Keep ticket codes private."]],
    guest:[["Welcome to AMORA","You do not need an account to use guest access."],["Find your event","View the invited events and official payment instructions. New submissions are available only when guest intake is open."],["Keep your reference private","After submitting evidence, save the private reference to check your receipt or ticket. Never share it."]],
  };
  const currentTour=()=>!user?page==="Guest"?"guest":"public":workspaceHome==="Admin"?"admin":workspaceHome==="Treasurer"?"treasurer":workspaceHome==="Event staff"?"staff":"members";
  function tourPanel(kind,{replay=false,onFinish=()=>{}}={}){
    const steps=tourCopy[kind]||guideSteps[kind]||guideSteps.public;
    const key="amora.walkthrough.v3:"+(person?.id||"visitor")+":"+kind;
    if(!replay){if(tourDismissed.has(key))return null;try{if(localStorage.getItem(key)==="done")return null;}catch{}}
    let index=replay?0:Math.min(tourProgress.get(key)||0,steps.length-1);
    const panel=e("section","","card section amora-tour");panel.setAttribute("aria-label","Getting started walkthrough");
    const marker=e("p","","eyebrow"),title=e("h2"),description=e("p","","muted");
    const progress=e("progress");progress.max=steps.length;progress.setAttribute("aria-label","Walkthrough progress");
    const controls=e("div","","live-actions tour-actions");
    const finish=()=>{tourProgress.delete(key);tourDismissed.add(key);try{localStorage.setItem(key,"done");}catch{}panel.remove();onFinish();};
    const tourButton=(label,action,cls)=>{const b=e("button",label,cls);b.type="button";b.addEventListener("click",action);return b;};
    const back=tourButton("Back",()=>{if(index>0){index--;paint();}},"section-link");
    const next=tourButton("Next",()=>{if(index===steps.length-1){finish();return;}index++;paint();},"primary");
    const skip=tourButton("Skip tour",finish,"section-link");
    function paint(){marker.textContent="GET STARTED · "+(index+1)+" OF "+steps.length;title.textContent=steps[index][0];description.textContent=steps[index][1];progress.value=index+1;back.disabled=index===0;next.textContent=index===steps.length-1?"Finish":"Next";if(!replay)tourProgress.set(key,index);}
    const content=box(marker,title,description);content.setAttribute("aria-live","polite");
    controls.append(back,skip,next);panel.append(content,progress,controls);paint();return panel;
  }
  function replayTour(kind=currentTour()){
    const dialog=e("dialog","","guide-dialog");dialog.setAttribute("aria-label","AMORA walkthrough");
    const opener=document.activeElement;
    const panel=tourPanel(kind,{replay:true,onFinish:()=>dialog.close()});
    const close=e("button","Close walkthrough","section-link");close.type="button";close.addEventListener("click",()=>dialog.close());
    dialog.append(panel,close);dialog.addEventListener("close",()=>{dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});document.body.append(dialog);dialog.showModal();
  }
  function firstSteps(){return tourPanel("members");}
  function loginView(){
    const p=form("Welcome back",[field("id","AMORA membership ID","text",{autocomplete:"username",maxLength:24}),field("password","Password","password",{autocomplete:"current-password",maxLength:128})],async f=>{
      try{await signedIn(await api.login(value(f,"id"),String(f.get("password")||"")));}catch(error){api.clearSession();user=null;person=null;roles=[];permitted=[];throw Error("Sign-in failed. Check your AMORA ID and password or contact the administrator.");}
    },"Sign in");
    const login=p.elements.namedItem("id");login.placeholder="AMR-XXXXXXXXXXXX";login.autocapitalize="characters";login.spellcheck=false;
    const pwd=p.elements.namedItem("password");pwd.placeholder="Enter your password";pwd.setAttribute("aria-label","Password");
    const reveal=e("button","Show password","quiet-button password-toggle");reveal.type="button";reveal.setAttribute("aria-pressed","false");reveal.addEventListener("click",()=>{const shown=pwd.type==="password";pwd.type=shown?"text":"password";reveal.textContent=shown?"Hide password":"Show password";reveal.setAttribute("aria-pressed",String(shown));});pwd.parentElement.append(reveal);pwd.parentElement.classList.add("am-login-password");
    const intro=e("div","","login-intro");
    const mark=e("img");mark.src="/assets/amora-emblem.svg";mark.alt="AMORA emblem";mark.width=64;mark.height=64;
    intro.append(mark,e("span",portalName+" portal","eyebrow"),e("h1","Welcome to AMORA."),e("p","For the youth. For the future."));
    const info=e("div","","login-panel");const help=e("div","","login-utility");help.append(button("Need help?",()=>openPageHelp(),"quiet-button"),button("New here? Start guide",()=>replayTour(path==="staff"?"staff":path==="treasurer"?"treasurer":route==="admin"?"admin":"members"),"section-link"),href("Back to homepage","/","back-link"));info.append(p,e("p","Use your issued AMORA ID and password. No email required.","login-help"),help);
    const layout=e("div","","login-layout am-public-login");layout.append(intro,info);return layout;
  }
  function accountView(){
    const content=section("Your account",e("p",person?.login_id||"AMORA account"),e("p",person?person.full_name+" · "+person.kind+" · "+person.status:"Your portal profile has not been activated.","muted"));
    content.prepend(workspaceHeading(person?.must_change_password?"Set your new password":"Profile & settings"));
    if(active()&&!person.must_change_password)content.append(form("Profile",[field("name","Full name","text",{maxLength:150,value:person.full_name})],f=>action("save_portal_name",{p_name:value(f,"name")},"Profile updated."),"Save name"));
    if(active())content.append(form("Change your password",[field("current","Current password","password",{autocomplete:"current-password"}),field("password","New password (12 or more characters)","password",{autocomplete:"new-password",maxLength:72}),field("confirm","Confirm new password","password",{autocomplete:"new-password",maxLength:72})],async f=>{
      const current=String(f.get("current")||""),password=String(f.get("password")||"");if(password!==String(f.get("confirm")||""))throw Error("The new passwords do not match.");
      await api.changePassword(person.login_id,current,password);await signOut();report("Password changed. Sign in with your new password.");
    },"Update password"));
    if(active()&&!person.must_change_password)content.append(form("Change your membership login ID",[field("next","New AMORA ID (AMR- followed by 4–20 letters or digits)","text",{maxLength:24,autocomplete:"username"}),field("current","Current password","password",{autocomplete:"current-password"})],async f=>{
      const next=value(f,"next").toUpperCase();if(!/^AMR-[A-Z0-9]{4,20}$/.test(next))throw Error("Use AMR- followed by 4 to 20 letters or digits.");
      await api.changeId(person.login_id,next,String(f.get("current")||""));await signOut();report("ID changed. Sign in again using "+next+". Your records have been retained.");
    },"Change login ID"));
    if(person?.must_change_password){content.classList.add("am-first-password");const title=content.querySelector("h1");if(title)title.textContent="Choose a new password";content.prepend(e("p","You must set a private password before you continue.","notice"),e("p","First sign-in: change your temporary password before accessing any member or staff features.","notice"));return content;}
    if(scope&&!inScope()){
      content.prepend(e("p","This account does not have access to this workspace.","notice"));
      if(person?.kind==="member")content.prepend(href("Continue to your member workspace","/member","primary portal-link"));
    }
    const profile=e("div","","am-profile-summary"),avatar=e("span",String(person?.full_name||"").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase(),"am-profile-avatar");profile.append(avatar,e("h2",person?.full_name||"AMORA account"),e("p",person?.login_id||""));if(roles.length){const chips=e("div","","am-profile-roles");for(const role of roles)chips.append(ui.statusBadge("neutral",({staff:"Event staff",treasurer:"Treasurer",admin:"Administrator",owner:"Owner",member:"Member"})[role]||role));profile.append(chips);}content.insertBefore(profile,content.children[1]||null);
    if(active()&&!person.must_change_password)content.append(button("Replay page tour",()=>replayTour(),"section-link"),button("Sign out",signOut,"section-link"));
    return content;
  }
  function eventDetails(ev){
    const opener=document.activeElement,dialog=e("dialog","","guide-dialog event-details");
    dialog.setAttribute("aria-label","Event details");
    const title=e("h2",ev.name);title.tabIndex=-1;
    const when=ev.starts_at&&!Number.isNaN(Date.parse(ev.starts_at))?date(ev.starts_at)+" EAT":"Date to be announced";
    dialog.append(e("span","AMORA EVENT","eyebrow"),title,e("p",ev.description||"Details to be announced."),row("Date & venue",when+" · "+(ev.venue||"Venue pending")),row("Admission",ev.price_tzs===0?"Free":money(ev.price_tzs)));
    const actions=e("div","","event-details-actions");
    if(!user){
      dialog.append(e("p",ev.guests_allowed?"Guests can book through Guest access. Members can sign in to see their options.":"This event is for members. Sign in to see your options.","notice"));
      if(ev.guests_allowed)actions.append(href("Guest access","/guest","portal-link"));
      actions.append(href("Member sign-in","/member","quiet-button"));
    }else if(ev.price_tzs===0&&intake){actions.append(button("Register",async()=>{dialog.close();await action("register_free_event",{p_event:ev.id},"Ticket created. Open Tickets to save it.");},"portal-link"));}
    else if(ev.price_tzs>0&&memberPayments){actions.append(button("Pay for this event",()=>{dialog.close();paymentDestination="event:"+ev.id;return go("Giving");},"portal-link"));}
    else dialog.append(e("p",ev.price_tzs===0?"New member registrations are paused.":"Member payment submissions are paused. You can still access tickets you already have.","notice"));
    actions.append(button("Close",()=>dialog.close(),"quiet-button event-details-close"));dialog.append(actions);
    dialog.addEventListener("close",()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
    document.body.append(dialog);dialog.showModal();title.focus({preventScroll:true});
  }
  async function publicEvents(){
    const events=await all("events",{select:"id,name,description,venue,starts_at,price_tzs,guests_allowed,status",status:"eq.published",order:"starts_at.asc.nullslast"},false);
    return box(ui.pageHeader({eyebrow:"EVENTS",title:"Events",sub:"Find your next AMORA gathering."}),nativeEvents(events.filter(ev=>!ev.starts_at||Date.parse(ev.starts_at)>Date.now())));
  }
  function nativeEvents(events,includeSuggestion=true){
    const block=e("section","","am-public-events");
    const datePart=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",timeZone:"Africa/Dar_es_Salaam"});
    function eventCard(ev){
      const item=e("article","","am-event-card"),top=e("div","","am-event-card-top");
      if(ev.starts_at&&Number.isFinite(Date.parse(ev.starts_at))){
        const parts=datePart.formatToParts(new Date(ev.starts_at)),dateBox=e("div","","am-event-date");
        dateBox.append(e("strong",parts.find(p=>p.type==="day")?.value),e("span",parts.find(p=>p.type==="month")?.value?.toUpperCase()));top.append(dateBox);
      }else top.append(ui.statusBadge("neutral","Date to be announced"));
      top.append(ui.statusBadge(ev.price_tzs===0?"ok":"neutral",ev.price_tzs===0?"Free":money(ev.price_tzs)));
      const venue=e("p","","am-event-venue");venue.append(navIcon("Location"),e("span",ev.venue||"Venue pending"));
      item.append(top,e("h3",ev.name),venue,e("p",ev.description||"Details to be announced.","am-event-description"));
      if(active()&&(ev.price_tzs===0?intake:memberPayments))item.append(button(ev.price_tzs===0?"Register":"Pay for this event",()=>ev.price_tzs===0?action("register_free_event",{p_event:ev.id},"Ticket created. Open Tickets to save it."):(paymentDestination="event:"+ev.id,go("Giving")),"primary"));
      else item.append(button("Event details",()=>eventDetails(ev),"section-link"));
      return item;
    }
    const dated=events.filter(ev=>ev.starts_at&&Number.isFinite(Date.parse(ev.starts_at))),undated=events.filter(ev=>!ev.starts_at||!Number.isFinite(Date.parse(ev.starts_at)));
    const grid=e("div","","am-event-grid");grid.append(...dated.map(eventCard));
    if(dated.length)block.append(grid);
    if(undated.length){const later=e("div","","am-event-grid");later.append(...undated.map(eventCard));block.append(e("h2","Dates to be announced"),later);}
    if(!events.length)block.append(ui.emptyState({title:"No events yet",text:"New gatherings will appear here. Check back soon.",icon:"Tickets"}));
    if(user&&includeSuggestion){const suggestion=e("article","","am-event-card am-event-suggestion");suggestion.append(e("h3","Suggest an event"),e("p","Help shape the foundation's next gathering."),button("Suggest an event",()=>{const existing=eventSuggestion();existing.open=true;const sheet=ui.sheet({title:"Suggest an event",content:existing});shellSheet=sheet;sheet.addEventListener("close",()=>{if(shellSheet===sheet)shellSheet=null;},{once:true});},"section-link"));block.append(suggestion);}
    return block;
  }
  function paymentInstruction(destination, purpose, amount, proofLink) {
    const ticket=e("article","","payment-instruction");
    const emblem=e("img");emblem.src="/assets/amora-emblem.svg";emblem.alt="";emblem.width=42;emblem.height=42;
    const heading=e("header");heading.append(emblem,e("span","AMORA FOUNDATION","eyebrow"));
    const stub=e("div","","payment-instruction-stub");
    ticket.append(heading,e("p","YOUR M-PESA DETAILS","eyebrow"),e("h3",purpose),e("p",amount,"instruction-amount"),stub);
    if(destination?.confirmed&&destination.number&&destination.recipient){
      const numberRow=e("div","","am-payment-copy-row"),numberCopy=button("Copy number",async()=>{
          try{await navigator.clipboard.writeText(destination.number);report("M-Pesa number copied.");}catch{report("You can enter the M-Pesa number shown above by hand.");}
        },"section-link");numberRow.append(box(e("p",destination.provider||"M-Pesa Lipa","eyebrow"),e("strong",destination.number,"instruction-number")),numberCopy);stub.append(numberRow,e("p","Registered recipient","eyebrow"),e("strong",destination.recipient),e("p","Please check that M-Pesa shows the name above before you send. If the name doesn’t match, pause and check with AMORA.","muted"));
      if(destination.instructions)stub.append(e("p",destination.instructions));
      if(proofLink)stub.append(href("Go to screenshot upload",proofLink,"section-link"));
    }else stub.append(e("strong","Submissions closed"),e("p","We’re not accepting new screenshots right now. Please wait for AMORA to reopen submissions before sending money.","muted"));
    return ticket;
  }

  function guestContactPanel(){
    const configured=String(adapters.publicContact||"").trim();
    const phone=/^\+[1-9]\d{7,14}$/.test(configured)?configured:"";
    const contact=section("Contact AMORA administration");contact.id="guest-contact";
    if(!phone){contact.append(e("p","An official contact number isn’t listed yet. If someone invited you, ask them to connect you with AMORA. Please don’t pay or send a screenshot to a number you haven’t verified.","muted"));return contact;}
    const links=e("div","","guest-contact-links");
    links.append(href("Call AMORA administration","tel:"+phone,"portal-link"),href("WhatsApp AMORA administration","https://wa.me/"+phone.slice(1),"portal-link"));
    contact.append(e("strong",phone),e("p","Call or WhatsApp us about an event or ticket. Please don’t share your PIN or password."),links);
    return contact;
  }
  async function guestView(){
    const content=box(),hero=e("section","","guest-hero");
    const guestIntro=e("p","Check a payment or retrieve a ticket with your private access key. No account needed.");
    hero.append(e("h1","Guest tickets"),guestIntro);
    content.append(hero);
    const panels=e("div","","am-guest-panels");
    const payment=section("Make a payment");payment.id="guest-pay";
    const statusPanel=section("Retrieve your ticket");statusPanel.id="guest-status";
    const actions=e("div","","guest-actions");
    function focusGuestField(field){
      field.focus({preventScroll:true});
      field.scrollIntoView({block:"center",behavior:motionBehavior()});
    }
    actions.append(button("Retrieve my ticket",()=>focusGuestField(codeField),"section-link"));
    content.append(actions,panels);panels.append(payment,statusPanel);
    const canonicalCode=raw=>String(raw||"").trim().replace(/[\s-]/g,"").toLowerCase();
    const validCode=code=>/^[a-f0-9]{64}$/.test(code);
    const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");
    function downloadKey(code){
      const url=URL.createObjectURL(new Blob([code+"\n"],{type:"text/plain"}));
      const link=e("a");link.href=url;link.download="AMORA-private-access.txt";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
    const result=e("div","","guest-result");result.setAttribute("aria-live","polite");
    async function lookupGuest(raw){
      const code=canonicalCode(raw);result.replaceChildren();
      if(!validCode(code))throw Error("Enter the full private access key or upload your saved key file.");
      const data=new FormData();data.append("action","status");data.append("code",code);
      result.append(e("p","Checking…","muted"));
      let record;
      try{record=await api.guestRequest(data);}catch(error){result.replaceChildren(e("p",error?.status===404?"No submission found. Check your key. If you just paid, contact AMORA before paying again.":error?.message||"Could not check status. Try again.","notice"));return;}
      const labels={verified:"Payment approved",pending:"Awaiting approval",rejected:"Payment denied",clarification:"More information needed",reversed:"Payment reversed"};
      result.replaceChildren(ui.statusBadge(record.status==="verified"?"ok":record.status==="pending"?"wait":record.status==="rejected"?"bad":"neutral",labels[record.status]||"Payment status: "+record.status),e("p",[record.name,record.event,record.amount!=null?money(record.amount):""].filter(Boolean).join(" · ")));
      if(record.reason)result.append(e("p",record.reason,"notice"));
      if(record.status==="pending")result.append(e("p","Check again after the treasurer reviews your payment.","muted"));
      if(record.status==="verified"&&!record.ticket)result.append(e("p","Payment approved. If your ticket is not available, contact AMORA.","notice"));
      if(record.receipt&&adapters.document)for(const format of ["pdf","png"])result.append(button("Download receipt "+format.toUpperCase(),()=>adapters.document({kind:"receipt",title:record.event,name:record.name,serial:record.receipt,token:record.receipt,date:date(record.date),amount:record.amount},format)));
      if(record.ticket&&adapters.document){
        const entry={kind:"ticket",title:record.event,name:record.name,serial:record.ticket_id,token:record.ticket,date:date(record.date),status:record.checked_in?"used":"issued"};
        result.append(e("p","Keep your QR ticket private."),ticketPreview(entry));
        for(const format of ["pdf","png"])result.append(button("Download ticket "+format.toUpperCase(),()=>adapters.document(entry,format)));
      }
    }
    const referenceHelp=e("p","Paste your private access key or upload the key file you saved after payment.","muted");referenceHelp.id="guest-reference-help";
    statusPanel.append(referenceHelp);
    const lookupForm=form("Check status",[field("code","Private access key","password",{maxLength:100,autocomplete:"off"})],f=>lookupGuest(value(f,"code")),"Check status");
    lookupForm.classList.remove("card","section");lookupForm.querySelector("h2")?.remove();
    const codeField=lookupForm.elements.namedItem("code");codeField.setAttribute("aria-describedby",referenceHelp.id);
    const keyLabel=e("label","Or upload saved key file"),keyFile=e("input");keyFile.type="file";keyFile.accept=".txt,text/plain";keyLabel.append(keyFile);
    keyFile.addEventListener("change",async()=>{try{const file=keyFile.files?.[0];if(!file)return;if(file.size>256)throw Error("Choose your AMORA access key text file.");const code=canonicalCode(await file.text());if(!validCode(code))throw Error("This is not an AMORA access key.");codeField.value=code;lookupForm.requestSubmit();}catch(error){result.replaceChildren(e("p",error.message,"notice"));}finally{keyFile.value="";}});
    lookupForm.insertBefore(keyLabel,lookupForm.querySelector('button[type="submit"]'));statusPanel.append(lookupForm,result,e("p","Lost your key? Contact AMORA. Do not pay again.","muted"));
    const instructions=e("div","","guest-payment-instructions"),access=e("div","","guest-access-key");
    access.hidden=true;payment.append(instructions,access);
    let options;
    try{const f=new FormData();f.append("action","options");options=await api.guestRequest(f);}catch{instructions.append(e("p","Payment options are unavailable. Refresh the page or contact AMORA.","notice"));}
    if(options&&!options.open)instructions.append(e("p","Guest payments are currently closed. Please check back later.","notice"));
    else if(options&&!options.events?.length)instructions.append(e("p","No events are available for guest payments right now.","notice"));
    else if(options){
      const destination=options.destination,events=options.events;
      guestIntro.textContent="Book an eligible event or retrieve an existing ticket. No account needed.";
      const booking=form("Book your ticket",[field("event","1. Choose an event","text",{options:[opt("","Select event"),...events.map(ev=>opt(ev.id,ev.name+" · "+money(ev.price_tzs)))]}),field("name","3. Your full name","text",{maxLength:150}),field("evidence","4. Upload M-Pesa screenshot","file",{accept:"image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf"})],async(f,n)=>{
        if(confirmed)return;
        const event=events.find(ev=>ev.id===value(f,"event"));if(!event)throw Error("Choose your event.");
        const name=value(f,"name");if(!name)throw Error("Enter your full name.");
        const file=await evidenceFile(f);
        if(!key){
          key=newCode();
          access.hidden=false;access.replaceChildren(e("h3","Save your private access key"),e("p","Do not lose or share this key. Anyone with it can access your ticket.","notice"),e("p",key,"guest-key-value"),(()=>{const b=e("button","Download key file","primary");b.type="button";b.addEventListener("click",()=>downloadKey(key));return b;})(),button("Copy key",async()=>{try{await navigator.clipboard.writeText(key);report("Access key copied.");}catch{report("Copy the full key shown above.",true);}},"section-link"),e("p","Keep this file private. Use it to check your payment and get your ticket.","muted"));
          access.scrollIntoView({block:"nearest",behavior:motionBehavior()});
        }
        // Keep the same key for retries, including a response lost in transit.
        const data=new FormData();for(const [k,v] of Object.entries({action:"payment",code:key,event:event.id,price:String(event.price_tzs),name,number:destination.number,recipient:destination.recipient}))data.append(k,v);data.append("evidence",file,file.name);
        codeField.value=key;
        const response=await api.guestRequest(data);
        if(response?.submitted!==true)throw Error("Submission not confirmed. Save your key and check status before retrying.");
        confirmed=true;n.hidden=true;access.prepend(e("h3","Payment submitted"),ui.statusBadge("wait","Awaiting approval"));
        access.append(button("Check my payment",async()=>{await lookupGuest(key);statusPanel.scrollIntoView({behavior:motionBehavior()});},"section-link"));
        report("Payment submitted. Save your access key.");
      },"Submit payment");
      booking.id="guest-proof";booking.classList.remove("card","section");booking.querySelector("h2")?.remove();booking.workingLabel="Submitting…";
      let key=null,confirmed=false;
      const eventInput=booking.elements.namedItem("event"),payBox=e("div","","notice");
      function showPrice(){const ev=events.find(x=>x.id===eventInput.value);payBox.replaceChildren();if(!ev){payBox.append(e("p","Choose an event to see where to pay."));return;}payBox.append(e("h3","2. Pay through M-Pesa"),e("p","Amount: "+money(ev.price_tzs)),e("p","Number: "+destination.number),e("p","Recipient: "+destination.recipient));if(destination.instructions)payBox.append(e("p",destination.instructions));payBox.append(button("Copy payment number",async()=>{try{await navigator.clipboard.writeText(destination.number);report("Payment number copied.");}catch{report("Copy the displayed payment number manually.",true);}},"section-link"),e("p","Confirm the recipient before sending money. Keep the transaction ID visible in your screenshot.","muted"));}
      eventInput.addEventListener("change",showPrice);booking.insertBefore(payBox,booking.elements.namedItem("name").parentElement);showPrice();
      booking.refreshSubmitState=()=>{booking.querySelector('button[type="submit"]').disabled=confirmed;};
      instructions.append(booking);
      actions.prepend(button("Make a payment",()=>focusGuestField(eventInput),"section-link"));
    }
    panels.append(guestContactPanel());
    if(!intake){const closed=section("Want to become an AMORA member?",e("p","Membership request submissions are currently closed.","notice"));closed.id="guest-apply";panels.append(closed);content.append(href("Explore AMORA gallery","/gallery","portal-link"));return content;}
    const membership=section("Want to become an AMORA member?",e("p","Your answers go directly to the membership administrator, not the treasurer. If approved, the administrator will privately give you a membership ID and temporary password."));
    membership.id="guest-apply";if(!intake)membership.append(e("p","Membership request submissions are currently closed.","notice"));
    membership.append(form("Request membership",[field("name","What is your full name?","text",{maxLength:150}),field("reason","Why do you want to join AMORA?","textarea",{maxLength:2000}),field("skills","What can you contribute apart from money?","textarea",{maxLength:2000}),field("code","Earlier private access key (optional)","password",{required:false,maxLength:64})],async(f,n)=>{
      const data=new FormData();for(const k of ["name","reason","skills","code"])data.append(k,value(f,k));data.append("action","application");const result=await api.guestRequest(data);if(result?.submitted!==true)throw Error("Application not confirmed");n.reset();report("Membership request sent to the administrator. Contact AMORA leadership directly for the decision.");
    },"Send membership request",!intake));const hints=["Use your full name.","Tell us why you want to join.","Share a skill, idea or way to volunteer.","Only if you already have a private access key."];membership.querySelectorAll("label").forEach((label,i)=>{if(hints[i])label.append(e("small",hints[i],"am-public-help"));});panels.append(membership);content.append(href("Explore AMORA gallery","/gallery","portal-link"));return content;
  }
  const eventColumns="id,name,description,venue,starts_at,price_tzs,guests_allowed,status";
  const getUpcoming = async () => (await all("events", {
    select:eventColumns,status:"eq.published",order:"starts_at.asc.nullslast",
  },false)).filter(event=>!event.starts_at||Date.parse(event.starts_at)>Date.now());

  function eventSuggestion() {
    return formDisclosure(form("Suggest an event",[
      field("title","Event name","text",{maxLength:120}),
      field("description","Your idea","textarea",{maxLength:2000}),
    ],async f=>{
      await api.insert("event_suggestions",{person_id:person.id,title:value(f,"title"),description:value(f,"description")});
      report("Your event suggestion has been submitted.");await render();
    },"Send suggestion"),"Suggest an event");
  }

  function memberEventSection(events) { return nativeEvents(events); }

  function memberEventsView() {
    return getUpcoming().then(events=>box(
      ui.pageHeader({eyebrow:"EVENTS",title:"Events",sub:"Find your next AMORA gathering."}),
      memberEventSection(events),
      button("Open my tickets",()=>go("Tickets"),"section-link"),
    ));
  }

  function creditView() {
    return box(ui.pageHeader({title:"Design & motion credits"}),
      section("Homepage photograph",e("p","Dar es Salaam Botanical Gardens Ilala 6, by Abu Shawka. Used as a location photograph, not an AMORA event. Converted to WebP and cropped on screen."),
        href("Wikimedia Commons photo source","https://commons.wikimedia.org/wiki/File:Dar_es_Salaam_Botanical_Gardens_Ilala_6.jpg"),href("Creative Commons Attribution-ShareAlike 4.0","https://creativecommons.org/licenses/by-sa/4.0/")),
      section("Source pack",
        href("AMORA source pack credits","/credits/source-pack.md"),
        href("SmoothUI coverflow","/credits/smoothui.txt"),
        href("ThreeUI gallery","/credits/threeui-gallery.txt"),
        href("Aceternity photo stack","/credits/aceternity.txt"),
        href("Codrops carousel","/credits/codrops.txt"),
        href("Uiverse controls","/credits/uiverse.txt"),
        href("Lottie assets","/credits/lottie-assets.txt"),
      ));
  }

  async function homeView(){
    if(user){
      const noticeOwner=person.id,noticeVersion=sequence;
      const loadHome=()=>Promise.all([getUpcoming(),own("notifications"),own("payment_proofs",proofColumns),own("payments")]);
      const [events,notifications,proofs,payments]=await loadHome();
      rememberNotifications(notifications,noticeOwner,noticeVersion);
      const head=ui.pageHeader({eyebrow:"MEMBER WORKSPACE",title:"Welcome, "+person.full_name+".",sub:"See what’s next, check your contributions, and save your event tickets."});head.classList.add("member-hero");
      head.append(e("span",person.login_id,"member-id-chip"));
      const content=box(head),steps=firstSteps();if(steps)content.append(steps);
      const attention=e("div","","am-member-attention"),stats=e("div","","stat-row"),news=section("Latest updates"),upcoming=section("Next event");
      const later=section("More events");upcoming.classList.add("am-member-next");later.classList.add("am-member-more");content.append(attention,stats,upcoming,later,news);
      const paint=(events,notifications,proofs,payments)=>{
        attention.replaceChildren();attention.hidden=!proofs.some(p=>p.status==="clarification");
        if(!attention.hidden)attention.append(e("h2","Needs your attention"),e("p","The treasurer has a question about your payment."),button("Reply",()=>go("Giving"),"section-link"));
        const verified=payments.filter(p=>p.status==="verified"),pending=payments.filter(p=>p.status==="pending").length+proofs.filter(p=>p.status==="submitted").length;
        const month=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Dar_es_Salaam",year:"numeric",month:"2-digit"}),key=v=>month.format(new Date(v));
        const label=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Dar_es_Salaam",year:"numeric",month:"long"}).format(new Date());
        stats.replaceChildren(ui.statCard({label:"Verified giving",value:sum(verified),isMoney:true,kind:"ok",hint:"Verified transfers only",icon:"Giving",onClick:()=>go("Giving")}),ui.statCard({label:"This month",value:sum(verified.filter(p=>p.reviewed_at&&key(p.reviewed_at)===key(Date.now()))),isMoney:true,hint:"Verified in "+label,onClick:()=>go("Giving")}),ui.statCard({label:"Awaiting review",value:pending,kind:"wait",hint:"Only verified payments count",onClick:()=>go("Giving")}));
        upcoming.replaceChildren(e("h2","Next event"),events.length?nativeEvents(events.slice(0,1),false):ui.emptyState({title:"No upcoming events",text:"New gatherings will appear here. Check back soon.",action:button("Suggest an event",()=>{const form=eventSuggestion();form.open=true;openMemberSheet("Suggest an event",form);},"section-link")}));
        later.replaceChildren(...(events.length>1?[e("h2","More events"),nativeEvents(events.slice(1,3),false)]:[]),button("All events",()=>go("Member events"),"section-link"));
        news.replaceChildren(e("h2","Latest updates"),...list(notifications.slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,2),"No new updates.",n=>row(n.title,n.message+" · "+date(n.created_at))),button("All updates",()=>go("Updates"),"section-link"));
      };
      paint(events,notifications,proofs,payments);
      let priorProofs=proofs,previous=JSON.stringify([events,notifications,proofs,payments]);observeMemberData(async current=>{const next=await loadHome();if(!current())return;const serialized=JSON.stringify(next);if(serialized===previous)return;proofChangeNotices(priorProofs,next[2]);priorProofs=next[2];previous=serialized;rememberNotifications(next[1],noticeOwner,noticeVersion);paint(...next);});
      return content;
    }

    const home=e("div","","amora-home");
    const hero=e("section","","amora-home-hero");
    const scene=e("figure","","amora-home-scene");
    const photo=e("img");photo.src="/assets/dar-botanical-garden.webp";photo.alt="Tree-lined path in the Dar es Salaam Botanical Gardens";photo.width=1024;photo.height=768;photo.fetchPriority="high";photo.decoding="async";scene.append(photo);
    const lead=e("div","","amora-home-hero-copy");
    lead.append(e("p","A YOUTH-LED CHARITY","amora-home-kicker"),e("h1","There’s a place for you here."),e("p","We bring young people together to volunteer, give and care for our community.","amora-home-intro"));
    const primary=e("div","","amora-home-actions");primary.append(href("Explore events","/events","amora-home-button amora-home-red"),href("Guest access","/guest","amora-home-button amora-home-outline"),href("My tickets","/member#Tickets","amora-home-text-link"));
    lead.append(primary);hero.append(lead,scene,e("p","Dar es Salaam Botanical Gardens","am-photo-caption"));

    const mission=e("section","","amora-home-container amora-home-mission");mission.id="our-purpose";
    const missionHeading=e("div");missionHeading.append(e("p","OUR MISSION","amora-home-kicker"),e("h2","Small acts make a difference."));
    const missionCopy=e("div");missionCopy.append(e("p","AMORA is built around a simple idea: young people can make a difference when they show up for each other. Come to a gathering, share an idea or offer your time in whatever way feels right for you."),href("See ways to take part","/#home-ways","amora-home-inline"));
    mission.append(missionHeading,missionCopy);

    const ways=e("section","","amora-home-container amora-home-ways");ways.id="home-ways";
    const heading=e("div","","amora-home-section-title");heading.append(e("p","TAKE PART","amora-home-kicker"),e("h2","How to get involved"));ways.append(heading);
    const cards=e("div","","amora-home-cards");
    for(const [icon,title,detail,label,to] of [
      ["Events","Come to a gathering","Meet people and see what’s coming up.","Find an event","/events"],
      ["Tasks","Give your time","Bring a skill, share an idea or lend a hand.","Ask AMORA","/guest"],
      ["Giving","Support a cause","Members can see official giving instructions and track their contributions.","Member giving","/member#Giving"],
      ["Gallery","Stay connected","Explore published photos and moments from AMORA.","Open the gallery","/gallery"],
    ]){const item=e("article","","amora-home-card");const top=e("div","","amora-home-card-icon");top.append(navIcon(icon));
      const words=e("div","","amora-home-card-copy");words.append(e("h3",title),e("p",detail),href(label,to,"amora-home-inline"));item.append(top,words);cards.append(item);}
    ways.append(cards);

    const feature=e("section","","amora-home-container amora-home-feature event-editorial");feature.id="home-events";
    const eventCopy=e("div","","amora-home-event-copy");
    const eventArt=e("div","","amora-home-event-art");eventArt.setAttribute("aria-hidden","true");
    const eventMark=e("img");eventMark.src="/assets/amora-emblem.svg";eventMark.alt="";eventMark.width=168;eventMark.height=168;eventMark.loading="lazy";eventArt.append(eventMark);
    eventCopy.append(e("p","EVENTS","amora-home-kicker"),e("h2","Find your next gathering"),e("p","Checking for new events…"));feature.append(eventCopy,eventArt);
    void getUpcoming().then(items=>{
      const event=items[0];
      if(!event){eventCopy.replaceChildren(e("p","EVENTS","amora-home-kicker"),e("h2","Find your next gathering"),e("p","No upcoming events have been published yet."),href("Browse events","/events","amora-home-button amora-home-red"));return;}
      const data=e("p","","amora-home-event-facts");
      for(const value of [(event.starts_at?date(event.starts_at)+" EAT":"Date to be announced"),(event.venue||"Venue to be announced"),event.price_tzs===0?"Free":money(event.price_tzs)])data.append(e("span",value));
      eventCopy.replaceChildren(e("p","UPCOMING EVENT","amora-home-kicker"),e("h2",event.name),e("p",event.description||"See the event details for more information.","am-home-event-description"),data,button("Event details",()=>eventDetails(event),"amora-home-button amora-home-red"));
    }).catch(()=>eventCopy.replaceChildren(e("p","EVENTS","amora-home-kicker"),e("h2","Find your next gathering"),e("p","Event details are temporarily unavailable."),href("Go to Events","/events","amora-home-button amora-home-red")));

    const news=e("section","","amora-home-container amora-home-news amora-home-announcements");news.hidden=true;
    const campaigns=e("section","","amora-home-container amora-home-news");campaigns.hidden=true;
    void api.rows("announcements",{select:"id,title,message",published:"eq.true",order:announcementOrder+",id",limit:"4"},false).then(items=>{
      if(items.length){const entries=e("ul","","public-announcement-list");entries.setAttribute("role","list");entries.setAttribute("aria-label","Updates from AMORA");for(const a of items){const line=e("li");line.append(e("h3",a.title),e("p",a.message));entries.append(line);}news.append(e("h2","Updates from AMORA"),entries);news.hidden=false;}
    }).catch(()=>{});
    void api.rows("campaigns",{select:"id,name,goal_tzs",published:"eq.true",limit:"6"},false).then(items=>{
      if(items.length){campaigns.append(e("h2","Fundraising campaigns"),...items.map(c=>{const entry=e("div","","am-public-campaign");entry.append(e("strong",c.name),e("span","Goal "+money(c.goal_tzs)));return entry;}));campaigns.hidden=false;}
    }).catch(()=>{});

    home.append(hero,mission,ways,feature,news,campaigns);
    return home;
  }
  function publicFooter(){
    const footer=e("footer","","amora-home-footer");
    const footerGrid=e("div","","amora-home-container amora-home-footer-grid");
    const brandLink=href("","/","amora-home-footer-brand");brandLink.setAttribute("aria-label","AMORA Foundation home");
    const footerMark=e("img");footerMark.src="/assets/amora-emblem.svg";footerMark.alt="";footerMark.width=34;footerMark.height=34;footerMark.loading="lazy";
    brandLink.append(footerMark,e("strong","AMORA Foundation"));
    const quick=e("nav","","amora-home-footer-links");quick.setAttribute("aria-label","Footer navigation");
    quick.append(href("Events","/events"),href("Gallery","/gallery"),href("My tickets","/member#Tickets"),href("Help","/guide"));
    const portalLinks=e("nav","","amora-home-footer-portals");portalLinks.setAttribute("aria-label","Portal access links");
    for(const [label,to] of publicPortalLinks)portalLinks.append(href(label==="Administrator"?"Administration":label,to));
    const access=disclosure("Portal access",portalLinks,"amora-home-footer-access");
    footerGrid.append(brandLink,quick,access);
    const attribution=e("div","","amora-home-container amora-home-attribution");
    attribution.append(e("span","© "+new Date().getFullYear()+" AMORA Foundation"),href("Photo & design credits","/credits"));
    footer.append(footerGrid,attribution);return footer;
  }
  function receiptHints(upload) {
    const details=e("div","","receipt-hints am-optional-ocr");
    details.append(e("p","You can read a receipt on this device or send it for review without these details.","muted"));
    const inputs={};
    for(const [name,label,type] of [["amount","Amount in TZS","number"],["reference","Transaction reference","text"],["date","Payment date","date"]]){
      const input=e("input");
      input.type="hidden";input.name="suggested_"+name;
      if(name==="amount"){input.min="1";input.max="1000000000";input.step="1";}
      if(name==="reference")input.maxLength=100;
      details.append(input);inputs[name]=input;
    }
    const progress=e("p","","muted");progress.setAttribute("role","status");
    const read=e("button","Read receipt on this device","section-link");read.type="button";
    read.addEventListener("click",async()=>{
      const file=upload.files?.[0];
      if(!file){progress.textContent="Choose a receipt first.";return;}
      read.disabled=true;progress.textContent="Reading the receipt…";
      try{
        const {extractReceiptDetails}=await import("./receipt-details.mjs");
        const values=await extractReceiptDetails(file,{onProgress:percent=>{
          if(upload.files?.[0]===file)progress.textContent="Reading the receipt… "+Math.round(percent*100)+"%";
        }});
        if(upload.files?.[0]!==file)return;
        for(const [key,value] of Object.entries(values))if(value&&!inputs[key].value)inputs[key].value=value;
        progress.textContent=Object.values(values).some(Boolean)?"Check the suggested details before submitting.":"No clear details found. You can submit the receipt for review.";
      }catch{if(upload.files?.[0]===file)progress.textContent="Receipt reading is unavailable. You can still submit the file.";}
      finally{read.disabled=false;}
    });
    upload.addEventListener("change",()=>{progress.textContent="";for(const input of Object.values(inputs))input.value="";});
    details.append(read,progress);
    return details;
  }

  function privateReceiptPreview(upload) {
    const preview=e("div","","receipt-file-preview");preview.hidden=true;
    const info=e("div","","receipt-file-info"),name=e("strong"),note=e("p","","muted");
    info.append(name,note);info.setAttribute("role","status");
    let imageUrl=null;
    function release(){if(imageUrl){URL.revokeObjectURL(imageUrl);imageUrl=null;}}
    upload.addEventListener("change",()=>{
      release();preview.replaceChildren();
      const file=upload.files?.[0];preview.hidden=!file;if(!file)return;
      name.textContent=file.name;
      const picture=["image/png","image/jpeg","image/webp"].includes(file.type)||((!file.type||file.type==="application/octet-stream")&&/\.(?:png|jpe?g|webp)$/i.test(file.name));
      const valid=file.size>=8&&file.size<=4*1024*1024;
      note.textContent=!valid?"Choose a non-empty file of up to 4 MB.":"Selected on this device. Not sent yet.";
      if(picture&&valid){
        imageUrl=URL.createObjectURL(file);
        const thumb=e("img");thumb.src=imageUrl;thumb.alt="Selected receipt preview";thumb.width=58;thumb.height=58;
        thumb.addEventListener("error",()=>thumb.remove(),{once:true});preview.append(thumb);
      }
      if(!picture&&(file.type==="application/pdf"||/\.pdf$/i.test(file.name)))preview.append(e("span","PDF","am-file-type"));
      preview.append(info);
    });
    cleanups.push(release);
    return preview;
  }

  async function givingView(){
    if(!active())throw Error("An active account is required.");
    const destination=memberPayments?await api.rpc("member_payment_destination"):null;
    const paymentOpen=!!(destination?.confirmed&&destination.number&&destination.recipient);
    const loadGiving=()=>Promise.all([own("payment_proofs",proofColumns),own("payments"),own("contributions"),all("receipts",{select:"id,contribution_id,issued_at"}),all("events",{select:"id,name,price_tzs,guests_allowed",status:"eq.published"}),all("campaigns",{select:"id,name",published:"eq.true"})]);
    let [proofs,payments,contributions,receipts,events,campaigns]=await loadGiving();
    let verified=payments.filter(p=>p.status==="verified"),pending=payments.filter(p=>p.status==="pending");
    const currentMonth=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Dar_es_Salaam",year:"numeric",month:"2-digit"});
    const monthKey=v=>currentMonth.format(new Date(v));
    const content=box();
    let awaiting=proofs.filter(p=>p.status==="submitted"),needsReply=proofs.filter(p=>p.status==="clarification");
    const stats=e("div","","stat-row");function paintStats(){stats.replaceChildren(ui.statCard({label:"Total verified",value:sum(verified),isMoney:true,kind:"ok",hint:"Verified transfers only"}),ui.statCard({label:"This month",value:sum(verified.filter(p=>p.reviewed_at&&monthKey(p.reviewed_at)===monthKey(Date.now()))),isMoney:true}),ui.statCard({label:"Awaiting review",value:pending.length+awaiting.length,kind:"wait",hint:"Only verified payments count"}));}paintStats();
    const guide=e("section","","payment-guide proof-journey");guide.append(e("span","MEMBER GIVING","eyebrow"),e("h2","How to pay with M-Pesa"),e("p","Thank you for supporting AMORA. You’ll send the money in M-Pesa and share your screenshot here. The website doesn’t take the payment.","muted"));
    const selected=paymentDestination;paymentDestination="general";
    const receivedRegion=e("div","","am-received-region");function paintRecent(){receivedRegion.replaceChildren();const recent=recentSubmittedProof?.personId===person.id?recentSubmittedProof:null;
    const recentRow=recent&&proofs.find(p=>p.id===recent.id);
    if(recent&&(!recentRow||recentRow.status==="submitted")){
      const received=e("div","","proof-received");received.setAttribute("role","status");
      received.append(statusArt("completion-check"),e("strong","Proof submitted"),e("p","Receipt sent. Waiting for treasurer approval. Follow its progress under Payment submissions."));
      received.append(button("View submitted receipt",()=>openPaymentEvidence(recent.id,"Your submitted receipt"),"section-link"));
      receivedRegion.append(received);
    }else if(recent)recentSubmittedProof=null;receivedRegion.hidden=!receivedRegion.children.length;}paintRecent();content.append(receivedRegion);
    const step=(number,title,detail)=>{const section=e("div","","proof-step");section.append(e("span",String(number),"proof-number"),box(e("h3",title),e("p",detail,"muted")));return section;};
    const first=step(1,"Choose what you’re paying for","Pick an event, a campaign or General giving. We’ll show the amount when there’s a set price.");
    const picker=e("select");picker.setAttribute("aria-label","Payment purpose");picker.hidden=true;const purposeCards=e("fieldset","","am-purpose-cards");purposeCards.append(e("legend","Payment purpose"));const options=[opt("general","General giving"),...events.filter(x=>x.price_tzs>0).map(x=>opt("event:"+x.id,"Event: "+x.name+" · "+money(x.price_tzs))),...campaigns.map(x=>opt("campaign:"+x.id,"Campaign: "+x.name))];const radios=[];
    for(const o of options){const op=e("option",o.label);op.value=o.value;picker.append(op);const label=e("label","","am-purpose-card"),radio=e("input");radio.type="radio";radio.name="amora-payment-purpose";radio.value=o.value;radio.disabled=!paymentOpen;radios.push(radio);label.append(radio,e("span",o.label));purposeCards.append(label);}picker.value=options.some(o=>o.value===selected)?selected:"general";for(const radio of radios)radio.checked=radio.value===picker.value;picker.disabled=!paymentOpen;first.append(picker,purposeCards);
    const second=step(2,"Send the payment in M-Pesa","Use Lipa na M-Pesa and the number shown below. Check the recipient name and amount, then save a screenshot of the confirmation.");
    const instructionSlot=e("div","","proof-payment-instructions");
    const party=e("div","","event-party-fields");party.hidden=true;
    const partyLabel=e("div","","am-guest-names"),partyNames=e("textarea");partyNames.id="party-guests";partyNames.hidden=true;partyNames.maxLength=910;
    const guestRows=e("div","","am-guest-rows"),who=e("p","","am-party-who");const addGuest=e("button","Add a guest","section-link");addGuest.type="button";addGuest.addEventListener("click",()=>{if(guestRows.children.length>=10)return;addGuestField();syncGuestNames();});partyLabel.append(guestRows,addGuest);
    const partyHelp=e("p","","muted");partyHelp.id="party-help";
    const partyTotal=e("p","","notice");partyTotal.setAttribute("role","status");party.append(e("h3","Who is coming?"),who,partyNames,partyLabel,partyHelp,partyTotal);first.append(party);
    let quote=null,quoteRequest=0,updateSubmit=()=>{};
    function syncGuestNames(){partyNames.value=[...guestRows.querySelectorAll("input")].map(i=>i.value).join("\n");addGuest.disabled=guestRows.children.length>=10;paint();}
    function addGuestField(initial=""){const row=e("div","","am-guest-row"),label=e("label","Guest full name"),input=e("input");input.type="text";input.minLength=2;input.maxLength=90;input.value=initial;input.autocomplete="off";input.addEventListener("input",syncGuestNames);label.append(input);row.append(label,button("Remove",()=>{row.remove();syncGuestNames();},"section-link"));guestRows.append(row);input.focus();}
    const names=()=>partyNames.value.split(/\r?\n/).map(v=>v.trim().replace(/\s+/g," ")).filter(Boolean);
    function partyAmount(){
      if(!quote)return null;
      if(quote.pending)return quote.pending.status==="ready"?null:Number(quote.pending.expected_total);
      const guests=names();
      if(guestRows.children.length!==guests.length)return null;
      if((!quote.guests_allowed&&guests.length)||guests.length>10||guests.some(n=>n.length<2||n.length>90)||new Set(guests.map(n=>n.toLowerCase())).size!==guests.length)return null;
      const seats=guests.length+Number(quote.includes_member);
      const total=seats*Number(quote.unit_tzs);
      return seats>=1&&seats<=quote.available&&Number.isSafeInteger(total)&&total<=1000000000?total:null;
    }
    const paint=()=>{
      const event=events.find(item=>"event:"+item.id===picker.value);
      const campaign=campaigns.find(item=>"campaign:"+item.id===picker.value);
      const total=event?partyAmount():null;
      if(event){
        const guests=names(),seats=guests.length+Number(quote?.includes_member||false);
        if(quote)partyTotal.textContent=quote.pending?
          (quote.pending.status==="ready"?"Your payment is verified. Wait for Treasury to send your tickets.":quote.pending.status==="uploading"?"The earlier upload didn’t finish. Retry with the same receipt file.":"A booking is already in progress. See Payment submissions for its status.") :
          total===null?"Check your guest list and ticket availability before paying.":seats+" × "+money(quote.unit_tzs)+" = "+money(total);
      }
      instructionSlot.replaceChildren(event&&(total===null||quote?.pending)?e("p",quote?.pending?"Do not send another transfer for this booking.":"Wait for a confirmed ticket total before sending money.","notice"):
        paymentInstruction(destination,event?.name||campaign?.name||"General giving",event?money(total):"Choose your amount","#member-proof"));
      if(event&&total!==null&&!quote?.pending)instructionSlot.append(button("Copy amount",async()=>{try{await navigator.clipboard.writeText(String(total));report("Amount copied.");}catch{report("Enter the amount shown above by hand.");}},"section-link"),e("p","Treasury confirms your booking after checking your transfer. If availability changes after you pay, contact AMORA rather than making a second transfer.","muted"));updateSubmit();
    };
    async function refreshQuote(resetNames=true){
      const request=++quoteRequest;quote=null;
      const event=events.find(item=>"event:"+item.id===picker.value);
      party.hidden=!event;if(resetNames){partyNames.value="";guestRows.replaceChildren();addGuest.disabled=false;}who.textContent="";
      partyLabel.hidden=true;partyHelp.textContent="";partyTotal.textContent=event?"Checking ticket availability…":"";
      paint();if(!event)return;
      try{
        const result=await api.rpc("quote_member_event_party",{p_event:event.id});
        if(quoteRequest!==request||picker.value!=="event:"+event.id)return;
        quote=result;partyLabel.hidden=!quote.guests_allowed||Boolean(quote.pending);who.textContent=quote.includes_member?"You — ticket included":"You already have a ticket for this event.";
        if(quote.pending)partyNames.value=quote.pending.guest_names.join("\n");
        partyHelp.textContent=quote.pending?"If you need to retry a failed upload, choose only the original receipt file.":quote.includes_member?
          (quote.guests_allowed?"Your ticket is included. Add up to 10 guests, each with their full name. Each person needs their own ticket.":"This event is for members only. Your total covers one ticket."):
          (quote.guests_allowed?"You already have your own ticket. Add the full names of the guests you’re paying for.":"You already have a ticket for this event.");
        paint();
      }catch(error){if(quoteRequest===request)partyTotal.textContent=error?.message||"Ticket availability could not be checked. Refresh before paying.";}
    }
    if(paymentOpen){
      for(const radio of radios)radio.addEventListener("change",()=>{if(radio.checked){picker.value=radio.value;void refreshQuote();}});picker.addEventListener("change",()=>{for(const radio of radios)radio.checked=radio.value===picker.value;void refreshQuote();});partyNames.addEventListener("input",paint);
      void refreshQuote(false);second.append(instructionSlot);
    }
    const third=step(3,"Share your M-Pesa screenshot","Please use a clear screenshot or PDF that shows the amount, date and transaction ID.");
    const proof=form("Upload payment proof",[field("evidence","Receipt file (up to 4 MB)","file",{accept:"image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf"})],async f=>{
      const file=await evidenceFile(f),purpose=picker.value;
      const event=events.find(x=>"event:"+x.id===purpose),campaign=campaigns.find(x=>"campaign:"+x.id===purpose);
      if(purpose!=="general"&&!event&&!campaign)throw Error("Choose a payment purpose.");
      const data=new FormData();
      data.append("event",event?.id||"");data.append("campaign",campaign?.id||"");data.append("evidence",file);
      if(event){
        const total=partyAmount();if(total===null)throw Error("Check the guest names and wait for a confirmed total before submitting.");
        data.append("party_guests",JSON.stringify(names()));data.append("party_expected",String(total));data.append("party_member",(quote.pending?.includes_member??quote.includes_member)?"yes":"no");
      }
      for(const name of ["amount","reference","date"]){
        const hint=value(f,"suggested_"+name);if(hint)data.append("suggested_"+name,hint);
      }
      const result=await api.submitProof(data);
      if(!result?.id||(!result.existing&&result.status!=="submitted"))throw Error("Submission not confirmed. Retry the same file.");
      if(result.status==="submitted")recentSubmittedProof={id:result.id,personId:person.id};
      const received=result.existing?"This proof is already in your submission history.":"Receipt sent. Waiting for treasurer approval.";
      report(received);await render();if(status.hidden)report(received);
    },"Submit proof",!paymentOpen);
    proof.id="member-proof";proof.noValidate=true;
    const fileField=proof.querySelector('input[name="evidence"]');
    if(fileField)proof.insertBefore(privateReceiptPreview(fileField),fileField.parentElement.nextSibling);
    if(fileField)proof.insertBefore(receiptHints(fileField),proof.querySelector('[type="submit"]'));
    const submit=proof.querySelector('button[type="submit"]'),missing=e("p","Add your screenshot to continue.","muted");if(submit&&fileField){let fileValid=false,fileVersion=0;const error=e("p","","form-feedback");error.hidden=true;error.setAttribute("role","alert");proof.insertBefore(error,submit);proof.insertBefore(missing,submit);fileField.parentElement.classList.add("am-member-filedrop");const choose=button("Tap to choose your M-Pesa screenshot",()=>fileField.click(),"section-link");fileField.parentElement.append(choose);fileField.classList.add("am-member-file-input");updateSubmit=()=>{const event=events.find(x=>"event:"+x.id===picker.value);submit.disabled=!paymentOpen||!fileValid||(!!event&&partyAmount()===null);missing.hidden=!submit.disabled;missing.textContent=!fileValid?"Add your screenshot to continue.":"Check your guest list and wait for a confirmed total.";};proof.refreshSubmitState=updateSubmit;updateSubmit();fileField.addEventListener("change",async()=>{const version=++fileVersion;fileValid=false;error.hidden=true;updateSubmit();if(!fileField.files?.length)return;try{const data=new FormData();data.set("evidence",fileField.files[0]);await evidenceFile(data);if(version!==fileVersion)return;fileValid=true;choose.textContent="Change";}catch(err){if(version!==fileVersion)return;error.textContent=err.message;error.hidden=false;}finally{if(version===fileVersion)updateSubmit();}});}
    third.append(proof);
    if(paymentOpen)guide.append(first,second,third,section("What happens next?",
      e("p","The treasurer checks the transfer against the funds AMORA received. You can follow the status under Payment submissions below."),
      e("p","For event payments, the treasurer verifies the transfer, then sends the tickets to My tickets. Save one QR pass for each attendee. A screenshot does not confirm admission."),
      button("Go to My tickets",()=>go("Tickets"),"section-link")));
    else {
      const steps=e("ol","","stack");
      for(const [label,detail] of [["Choose what you’re paying for","Pick an event, a campaign or General giving."],
        ["Pay in M-Pesa","When submissions reopen, use the number shown here and check the recipient name and amount before sending."],
        ["Share your screenshot","We’ll check the transfer. The treasurer then sends your event passes to My tickets."]]){
        const item=e("li");item.append(e("strong",label),e("p",detail,"muted"));steps.append(item);
      }
      guide.append(paymentInstruction(null,"Member contributions",""),section("What to do when submissions reopen",steps),
        e("p","Already sent a screenshot? You can still see its status and download verified receipts below.","muted"));
    }
    const openContribution=button("Submit contribution",()=>openMemberSheet("Submit a contribution",guide),"primary");openContribution.disabled=!paymentOpen;
    const actions=[openContribution];if(!paymentOpen)actions.push(e("p","Submissions are paused.","muted"));
    const downloadReport=button("Download report (PDF)",async()=>{if(verified.length>1000)throw Error("Contact Treasury for a report covering this many contributions.");const {reportDownload}=await import("./documents.mjs");await reportDownload("Contributions · "+person.full_name,[["Purpose",2],["Amount (TZS)",1],["Verified",1.4]],verified.map(p=>[p.purpose,money(p.amount_tzs),date(p.reviewed_at)]));},"section-link");downloadReport.hidden=!verified.length;actions.push(downloadReport);
    const head=ui.pageHeader({eyebrow:"GIVING",title:"Giving",sub:"Your verified contributions, payment status and receipts.",actions});content.prepend(head);if(!paymentOpen)content.insertBefore(guide,head.nextSibling);content.insertBefore(stats,content.children[ paymentOpen?1:2 ]||null);
    const banner=e("div","","am-member-attention");function paintBanner(){banner.hidden=!needsReply.length;banner.replaceChildren();if(needsReply.length)banner.append(e("h2","Needs your reply"),e("p","Treasury needs more information on "+needsReply.length+" payment(s)."),button("Open",()=>content.querySelector("#member-submissions")?.scrollIntoView({behavior:motionBehavior()}),"section-link"));}paintBanner();content.insertBefore(banner,stats.nextSibling);
    if(paymentOpen&&selected!=="general")requestAnimationFrame(()=>{if(content.isConnected&&!shellSheet?.open)openMemberSheet("Submit a contribution",guide);});
    const outstanding=proofs.filter(p=>p.status!=="verified");
    const submissions=section("My submissions");submissions.id="member-submissions";submissions.hidden=!outstanding.length;
    const proofTable=ui.dataTable({id:"proof-history",caption:"Payment submissions",rows:outstanding,columns:[{key:"date",label:"Date",type:"date",sort:true,value:p=>p.created_at},{key:"purpose",label:"What for",primary:true,value:p=>{const item=box(e("strong",p.purpose));if(p.review_reason)item.append(e("p",p.review_reason,"notice"));if(p.member_reply)item.append(e("p","Your reply: "+p.member_reply,"muted"));if(p.status==="uploading")item.append(e("p","Retry the same file using the upload form.","muted"));item.append(disclosure("Progress",ui.stepper(["Submitted","Under review","Decision"],p.status==="rejected"?2:p.status==="clarification"||p.review_started_at?1:0),"am-proof-progress"));return item;}},{key:"status",label:"Status",type:"status",value:p=>p.status}],rowActions:p=>[...(p.status==="uploading"?[]:[{label:"View receipt",run:()=>openPaymentEvidence(p.id,"Your submitted receipt")}]),...(p.status==="clarification"?[{label:"Reply",run:()=>openMemberSheet("Reply to treasurer",form("Reply to treasurer",[field("message","Your reply","textarea",{maxLength:1000})],f=>action("reply_payment_proof",{p_id:p.id,p_message:value(f,"message")},"Reply sent to treasury."),"Send reply"))}]:[])]});submissions.append(proofTable);content.append(submissions);
    function givingGroups(){const groups=new Map();for(const p of verified){const key=p.event_id?"event:"+p.event_id:p.campaign_id?"campaign:"+p.campaign_id:"general";const label=p.event_id?"Event: "+(events.find(x=>x.id===p.event_id)?.name||p.purpose):p.campaign_id?"Campaign: "+(campaigns.find(x=>x.id===p.campaign_id)?.name||p.purpose):"General giving";const item=groups.get(key)||{label,total:0n,count:0};item.total+=BigInt(p.amount_tzs);item.count++;groups.set(key,item);}return [...groups.values()];}
    const getIssued=()=>verified.map(p=>({p,r:receipts.find(r=>contributions.some(c=>c.payment_id===p.id&&c.id===r.contribution_id))})).filter(x=>x.r);let issued=getIssued();
    const history=section("Contribution history");
    const historyTable=ui.dataTable({id:"giving-history",caption:"Contribution history",rows:payments.slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),columns:[{key:"date",label:"Date",type:"date",sort:true,value:p=>p.paid_at},{key:"purpose",label:"What for",primary:true,value:p=>p.purpose},{key:"amount",label:"Amount",type:"money",sort:true,value:p=>p.amount_tzs},{key:"status",label:"Status",type:"status",value:p=>p.status}],search:{placeholder:"Search contributions",fields:["purpose","reference"]},filters:[{key:"status",label:"Filter payments by status",options:[["all","All payments"],["verified","Verified"],["pending","Pending"],["rejected","Rejected"],["reversed","Reversed"]]}],totals:{label:"Verified total",column:"amount",where:p=>p.status==="verified"},empty:{title:"No contributions yet",text:"Verified payments will appear here."},rowActions:p=>{const rec=issued.find(x=>x.p.id===p.id)?.r;if(rec&&adapters.document)return ["pdf","png"].map(format=>({label:"Receipt "+format.toUpperCase(),run:()=>adapters.document({kind:"receipt",title:p.purpose,name:person.full_name,serial:rec.id,token:rec.id,date:date(p.reviewed_at),amount:p.amount_tzs},format)}));if(paymentOpen&&p.status==="pending"&&!proofs.some(r=>r.id===p.id))return [{label:"Add receipt",run:()=>openMemberSheet("Upload missing evidence",form("Upload missing evidence",[fileInput()],async f=>{await api.upload("payment-evidence",p.id+"/evidence",await evidenceFile(f));report("Evidence uploaded.");await render();},"Upload"))}];return [];}});history.append(historyTable);
    content.append(history);
    const groupTable=ui.dataTable({caption:"Giving by purpose",rows:givingGroups(),columns:[{key:"purpose",label:"Purpose",primary:true,value:g=>g.label},{key:"count",label:"Transfers",type:"integer",value:g=>g.count},{key:"total",label:"Total",type:"money",value:g=>g.total}]});const breakdown=section("Giving by purpose",groupTable);breakdown.hidden=!givingGroups().length;content.append(breakdown);
    let previous=JSON.stringify([proofs,payments,contributions,receipts,events,campaigns]);observeMemberData(async current=>{const next=await loadGiving();if(!current())return;const snapshot=JSON.stringify(next);if(snapshot===previous)return;proofChangeNotices(proofs,next[0]);previous=snapshot;[proofs,payments,contributions,receipts]=next;verified=payments.filter(p=>p.status==="verified");pending=payments.filter(p=>p.status==="pending");awaiting=proofs.filter(p=>p.status==="submitted");needsReply=proofs.filter(p=>p.status==="clarification");issued=getIssued();paintStats();paintBanner();paintRecent();downloadReport.hidden=!verified.length;const open=proofs.filter(p=>p.status!=="verified");submissions.hidden=!open.length;proofTable.updateRows(open);historyTable.updateRows(payments.slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))));const groups=givingGroups();breakdown.hidden=!groups.length;groupTable.updateRows(groups);});

    return content;
  }
  async function ticketsView(){
    const loadTickets=()=>Promise.all([own("event_tickets"),all("events",{select:"id,name,starts_at,venue"}),api.rpc("my_sponsored_event_tickets"),api.rpc("my_event_orders")]);
    const initial=await loadTickets();const [ownTickets,events,sponsored,orders]=initial;
    const tickets=[...ownTickets,...sponsored];
    const content=e("div","","am-ticket-grid");function paintCards(tickets,events){content.replaceChildren();if(!tickets.length)content.append(ui.emptyState({title:"No tickets yet",text:"When Treasury approves an event payment, your tickets appear here."}));content.append(...tickets.map(t=>{
      const event=events.find(x=>x.id===t.event_id)||(t.event_name?{name:t.event_name,starts_at:t.starts_at,venue:t.venue}:null);const label=event?.name||"Event";
      const attendee=t.attendee||person.full_name;
      const card=e("article","","card cinema-ticket am-ticket-card"),strip=e("div","","am-ticket-strip"),identity=e("div","","am-ticket-identity");strip.append(e("span","AMORA • EVENT ADMISSION","eyebrow"),e("h2",label),e("p",event?date(event.starts_at)+" EAT · "+(event.venue||"Venue pending"):""));identity.append(e("strong",attendee),...(t.attendee?[ui.statusBadge("neutral","Guest")]:[]),(()=>{const badge=ui.statusBadge(t.revoked_at?"bad":t.checked_in_at?"neutral":"info",t.revoked_at?"Revoked":t.checked_in_at?"Admitted":"Ticket issued");badge.classList.add("ticket-status");return badge;})());card.append(strip,identity);
      if(!t.revoked_at&&t.token){
        card.append(e("p",t.checked_in_at?"This ticket has already been used. Keep a copy for your records.":"Download and keep this QR code. You’ll need it at the entrance. Keep your ticket private.","notice"));
        const more=box();if(adapters.qr){const canvas=e("canvas");canvas.width=canvas.height=288;canvas.className="live-qr";canvas.setAttribute("aria-label","Private ticket QR code");canvas.setAttribute("role","img");void adapters.qr(canvas,t.token).catch(error=>report(error.message,true));card.append(canvas);more.append(button("Unbranded QR",()=>adapters.qr(canvas,t.token,false)));}
        more.append(disclosure("Show private ticket code",e("code",t.token),"form-disclosure"));
        if(adapters.document){
          const entry={kind:"ticket",title:label,name:attendee,serial:t.id,token:t.token,date:event?date(event.starts_at)+" EAT":"",detail:event?.venue,status:t.checked_in_at?"used":"issued"};
          card.append(ticketPreview(entry));
          const downloads=e("div","","am-ticket-downloads");for(const format of ["pdf","png"])downloads.append(button("Download "+format.toUpperCase(),()=>adapters.document(entry,format),format==="pdf"?"primary":"section-link"));card.append(downloads);
          more.append(button("Download unbranded ticket PNG",()=>adapters.document({...entry,unbranded:true},"png")));
        }
        card.append(disclosure("More",more,"form-disclosure"));
      }
      return card;
    }));}
    paintCards(tickets,events);
    const bookingRegion=e("div","","am-booking-region");function paintBookings(orders){const flow=orders.filter(o=>!["sent","reversed","rejected"].includes(o.status));
    const pending=flow.length?section("Bookings in progress",...flow.map(o=>{const card=e("article","","am-booking-card");card.append(e("h3",o.event_name),e("p",o.seats+" ticket(s) · "+money(o.expected_total)),ui.stepper(["Payment sent","Approved","Tickets sent"],o.status==="ready"?1:0));if(o.status==="clarification")card.append(e("p","Treasury needs more information. Open Giving.","am-member-attention"),button("Open Giving",()=>go("Giving"),"section-link"));else card.append(e("p",o.status==="ready"?"Payment verified, waiting for Treasury to send tickets":"Awaiting confirmation","muted"));return card;})):null;
    bookingRegion.replaceChildren(...(pending?[pending]:[]));bookingRegion.hidden=!pending;}
    paintBookings(orders);const ticketAlert=e("div","","am-ticket-alert");ticketAlert.hidden=true;
    let seen=new Set(tickets.map(t=>t.id)),prior=JSON.stringify(initial);observeMemberData(async current=>{const next=await loadTickets();if(!current()||content.querySelector("details[open]"))return;const snapshot=JSON.stringify(next);if(snapshot===prior)return;const updated=[...next[0],...next[2]],fresh=updated.some(t=>!seen.has(t.id)&&!t.revoked_at);seen=new Set(updated.map(t=>t.id));prior=snapshot;paintCards(updated,next[1]);paintBookings(next[3]);if(fresh){ticketAlert.hidden=false;ticketAlert.replaceChildren(e("strong","Your tickets are ready. Save each QR now."),e("p","Your payment has been verified. Download and save your QR ticket now. You will need to present it at the event entrance. Keep your ticket private and do not share it with anyone else."));ui.toast("Your tickets are ready.",{action:{label:"Open Tickets",run:()=>go("Tickets")}});}});
    return box(ui.pageHeader({title:"Tickets",sub:"Save one pass for every person attending. Share guest passes only with the named guests."}),ticketAlert,bookingRegion,content,button("Browse events",()=>go("Member events"),"section-link"));
  }
  async function membershipView(){
    if(person.kind==="guest"){
      const apps=await own("membership_applications");
      const content=box(ui.pageHeader({title:"Become a member"}),ui.dataTable({caption:"Past applications",rows:apps,columns:[{key:"date",label:"Date",type:"date",primary:true,value:a=>a.created_at},{key:"status",label:"Status",type:"status",value:a=>a.status,map:{approved:["ok","Approved"],pending:["wait","Pending"],rejected:["bad","Rejected"]}}],empty:{title:"No applications yet",text:"You are currently a guest."}}));
      if(intake&&!apps.some(a=>a.status==="pending"))content.append(form("Membership application",[field("name","What is your full name?","text",{maxLength:150,value:person.full_name}),field("reason","Why do you want to join AMORA?","textarea",{maxLength:2000}),field("skills","What can you contribute apart from money?","textarea",{maxLength:2000})],f=>action("request_membership",{p_full_name:value(f,"name"),p_reason:value(f,"reason"),p_skills:value(f,"skills")},"Your membership application is pending."),"Submit request"));
      return content;
    }
    const [progress,goal,certificates,gifts,token]=await Promise.all([api.rpc("own_giving_progress"),api.rpc("giving_certificate_goal"),own("issued_certificates"),own("member_gifts"),api.rpc("own_membership_token")]);
    const stats=progress?.[0]||{},months=Number(stats.consecutive_months||0),target=Math.max(1,Number(goal)||6);
    const card=e("div","","membership native-membership");
    const faces=e("div","","native-member-faces"),front=e("div","","native-member-front"),back=e("div","","native-member-back");
    const brand=e("div","","native-card-brand"),mark=e("img");mark.src="/assets/amora-emblem.svg";mark.alt="";mark.width=36;mark.height=36;brand.append(mark,e("strong","AMORA FOUNDATION"));
    front.append(brand,e("h2",person.full_name),e("p","Member · "+person.status),e("p","Member ID: "+person.login_id,"native-card-id"));
    back.append(e("h3","Membership details"),e("p","Account created "+date(person.created_at)),e("p",person.login_id,"native-card-id"),e("p","Verify issued documents through AMORA."));back.inert=true;back.setAttribute("aria-hidden","true");faces.append(front,back);card.append(faces);
    let flipped=false;const flip=button("Flip card",()=>{flipped=!flipped;faces.classList.toggle("is-flipped",flipped);front.inert=flipped;back.inert=!flipped;front.setAttribute("aria-hidden",String(flipped));back.setAttribute("aria-hidden",String(!flipped));flip.setAttribute("aria-pressed",String(flipped));},"native-flip");flip.setAttribute("aria-pressed","false");card.append(flip);
    if(!reducedMotion()&&window.matchMedia?.("(pointer:fine)").matches){
      let frame=0;const reset=()=>{if(frame)cancelAnimationFrame(frame);frame=0;card.style.setProperty("--rx","0deg");card.style.setProperty("--ry","0deg");};
      card.addEventListener("pointermove",event=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!card.isConnected)return;const r=card.getBoundingClientRect();card.style.setProperty("--rx",String((.5-(event.clientY-r.top)/r.height)*5)+"deg");card.style.setProperty("--ry",String(((event.clientX-r.left)/r.width-.5)*5)+"deg");});});
      card.addEventListener("pointerleave",reset);cleanups.push(reset);
    }
    if(typeof token==="string"&&adapters.document)for(const format of ["pdf","png"])card.append(button("Save card "+format.toUpperCase(),()=>adapters.document({kind:"member",title:"Membership card",name:person.full_name,serial:person.login_id,token,date:"Account created "+date(person.created_at)},format)));
    const bar=e("progress");bar.max=target;bar.value=Math.min(months,target);bar.setAttribute("aria-label","Consistent giving progress");
    const rewards=section("Rewards & Achievements");const tiles=e("div","","am-reward-grid");for(const [label,earned] of [["First giving",Number(stats.verified_count)>0],["Giving streak",months>=3],["Consistent giver",months>=target]]){const tile=e("article","","am-reward-tile");tile.dataset.earned=String(earned);const mark=e("span","","am-reward-icon");mark.append(navIcon(earned?"Status ok":"Membership"));tile.append(mark,e("strong",label),ui.statusBadge(earned?"ok":"neutral",earned?"Unlocked":"Locked"));tiles.append(tile);}rewards.append(tiles);rewards.classList.add("pack-rewards");if(Number(stats.verified_count)>0)rewards.dataset.earned="true";
    const progressPanel=section("Certificate progress",bar,e("p",months+" of "+target+" qualifying months"),e("p",months>=target?"Eligible for review; certificate issuance requires approval.":(target-months)+" qualifying months remaining.","muted"));
    const cert=certificateList(certificates);progressPanel.classList.add("pack-progress");
    const content=box(ui.pageHeader({title:"My membership",sub:"Your card, achievements and recognition."}),card,rewards,progressPanel,cert,section("Leadership recognition",e("p",roles.length?roles.join(", "):"No leadership role recorded.")),section("Gifts",...list(gifts,"No gifts allocated.",g=>row(g.title,g.collected_at?"Collected":"Available"))));
    if(adapters.membership&&typeof token==="string"){
      const enhanced=e("div"),animation=disclosure("Optional animated membership view",enhanced,"form-disclosure");content.append(animation);
      animation.addEventListener("toggle",()=>{
      if(!animation.open||!animation.isConnected||enhanced.dataset.mounted)return;
      enhanced.dataset.mounted="true";
      const stop=adapters.membership(enhanced,{live:true,name:person.full_name,id:person.login_id,role:roles.length?roles.join(", "):"Member",status:person.status,joined:date(person.created_at),goal:target,streak:months,badges:[{label:"First giving",earned:Number(stats.verified_count)>0},{label:"Giving streak",earned:months>=3},{label:"Consistent giver",earned:months>=target}],certificates:certificates.filter(c=>!c.revoked_at).map(c=>({id:c.id,title:c.title,date:date(c.issued_at)})),gifts:gifts.map(g=>({title:g.title,status:g.collected_at?"Collected":"Available"}))},async act=>{
        if(!adapters.document)return;
        const parts=act.split(":"),format=parts.at(-1);
        if(!["pdf","png"].includes(format))return;
        if(parts[0]==="membercard")await adapters.document({kind:"member",title:"Membership card",name:person.full_name,serial:person.login_id,token,date:"Account created "+date(person.created_at)},format);
        else if(parts[0]==="cert"){const c=certificates.find(x=>x.id===parts[1]&&!x.revoked_at);if(c)await adapters.document({kind:"certificate",title:c.title,name:c.recipient_name,serial:c.id,token:c.id,date:date(c.issued_at),detail:"Authorized by "+c.signer},format);}
      },error=>report(error.message,true));
      if(typeof stop==="function")cleanups.push(stop);
      });
    }
    compactRows(cert);
    return content;
  }
  function certificateList(certificates) {
    return section("Earned certificates",ui.dataTable({caption:"Earned certificates",rows:certificates,columns:[{key:"title",label:"Certificate",primary:true,value:c=>c.title},{key:"date",label:"Issued",type:"date",sort:true,value:c=>c.issued_at},{key:"status",label:"Status",type:"status",value:c=>c.revoked_at?"revoked":"issued",map:{revoked:["bad","Revoked"],issued:["ok","Issued"]}}],rowActions:c=>!c.revoked_at&&adapters.document?["pdf","png"].map(format=>({label:"Download "+format.toUpperCase(),run:()=>adapters.document({kind:"certificate",title:c.title,name:c.recipient_name,serial:c.id,token:c.id,date:date(c.issued_at),detail:"Authorized by "+c.signer},format)})):[],empty:{title:"No certificates yet",text:"Recognition issued by AMORA will appear here."}}));
  }
  function certificateView(certificates) {
    return box(ui.pageHeader({title:"Certificates",sub:"Download recognition issued by AMORA."}),certificateList(certificates));
  }
  function taskList(tasks) {
    return section("Your tasks",ui.dataTable({caption:"Your tasks",rows:tasks,columns:[{key:"title",label:"Task",primary:true,value:t=>t.title},{key:"status",label:"Status",type:"status",value:t=>t.done_at?"completed":"pending",map:{completed:["ok","Completed"],pending:["wait","Pending"]}}],rowActions:t=>!t.done_at?[{label:"Mark complete",run:()=>action("complete_assigned_task",{p_task:t.id},"Task completed.")}]:[],empty:{title:"No assigned tasks",text:"Your assigned tasks will appear here."}}));
  }
  async function updatesView(){
    const noticeOwner=person.id,noticeVersion=sequence;
    const loadUpdates=()=>Promise.all([
      own("notifications"),own("support_requests"),
      api.rows("announcements",{select:"id,title,message,created_at",published:"eq.true",archived_at:"is.null",
        order:announcementOrder+",id.asc",limit:"30"}).catch(()=>null)
    ]);
    const [notifications,support,announcements]=await loadUpdates();
    rememberNotifications(notifications,noticeOwner,noticeVersion);
    const newest=(a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0);
    const today=Date.now();
    const time=value=>{
      if(!Number.isFinite(Date.parse(value)))return null;
      const elapsed=Math.max(0,Date.now()-Date.parse(value)),minutes=Math.floor(elapsed/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);const stamp=e("time",minutes<1?"Just now":minutes<60?minutes+" min ago":hours<24?hours+" h ago":days<7?days+" d ago":date(value));stamp.dateTime=value;stamp.title=date(value);return stamp;
    };
    function line(title,description,stamp,state,control){
      const item=e("li","","member-update-row"),copy=e("div","","member-update-copy"),meta=e("div","","member-update-meta");
      copy.append(e("h3",title));if(description)copy.append(e("p",description));
      if(state)meta.append(e("span",state,"member-update-state"));if(stamp)meta.append(stamp);
      item.append(copy);if(meta.children.length)item.append(meta);if(control)item.append(control);return item;
    }
    function group(title,items,empty,extra){
      const panel=e("section","","member-update-group");panel.append(e("h2",title));
      if(items.length){const records=e("ol","","member-update-list");records.setAttribute("role","list");records.setAttribute("aria-label",title);records.append(...items);panel.append(records);}
      else panel.append(e("p",empty,"member-updates-empty"));
      if(extra)panel.append(extra);return panel;
    }
    const announcementGroup=rows=>group("Announcements",(rows||[]).map(n=>{
      const length=n.message.length;
      return line(n.title,length>220?n.message.slice(0,220).trimEnd()+"…":n.message,time(n.created_at),null,
        length>220?button("Read announcement",()=>showAnnouncement(n),"section-link"):null);
    }),rows===null?"Announcements couldn’t be loaded. Use Refresh to try again.":"No announcements yet.");const publicNotices=announcementGroup(announcements);
    const noticeItems=rows=>rows.slice().sort(newest).map(n=>{const item=line(n.title,n.message,time(n.created_at));if(n.read_at==null){const dot=e("span","Unread","am-update-unread");item.prepend(dot);}return item;});
    const notices=group("Notifications",noticeItems(notifications),"No notifications yet. Account and payment updates will appear here.");
    
    let voting;
    if(person.kind==="member"){
      const [polls,ballots]=await Promise.all([all("polls"),own("ballots")]);
      const completed=new Set(ballots.map(b=>b.poll_id));
      const state=p=>completed.has(p.id)?"Vote recorded":Date.parse(p.closes_at)<=today?"Closed":"Open";
      const ordered=polls.slice().sort((a,b)=>Number(state(a)!=="Open")-Number(state(b)!=="Open")||
        (state(a)==="Open"?(Date.parse(a.closes_at)||Infinity)-(Date.parse(b.closes_at)||Infinity):
          (Date.parse(b.closes_at)||0)-(Date.parse(a.closes_at)||0))||newest(a,b));
      voting=group("Voting",ordered.map(p=>{
        const current=state(p);
        const vote=current==="Open"?formDisclosure(form(p.question,[field("choice","Your choice","text",{options:p.choices.map((choice,i)=>opt(String(i+1),choice))})],
          f=>action("cast_ballot",{p_poll:p.id,p_choice:Number(value(f,"choice"))},"Vote recorded."),"Vote"),"Open ballot"):null;
        return line(p.question,"",time(p.closes_at),current,vote);
      }),"No polls right now.");
    }
    const contact=button("Contact support",()=>openMemberSheet("Contact support",form("Contact support",[field("subject","Subject","text",{maxLength:120}),field("message","Message","textarea",{maxLength:2000})],async f=>{
      await api.insert("support_requests",{person_id:person.id,subject:value(f,"subject"),message:value(f,"message")});
      report("Support request submitted.");await render();
    },"Send request")),"section-link");
    const supportGroup=rows=>group("Support requests",rows.slice().sort(newest).map(s=>line(s.subject,s.response||s.message||"",time(s.created_at),s.response?"Reply received":"Awaiting response")),"No support requests. You can send one below.",contact);const requests=supportGroup(support);
    let previous=[notifications,support,announcements].map(rows=>JSON.stringify(rows));observeMemberData(async current=>{const next=await loadUpdates();if(!current())return;const snapshots=next.map(rows=>JSON.stringify(rows));if(snapshots[0]!==previous[0]){rememberNotifications(next[0],noticeOwner,noticeVersion);notices.replaceChildren(...group("Notifications",noticeItems(next[0]),"No notifications yet. Account and payment updates will appear here.").children);}if(snapshots[1]!==previous[1])requests.replaceChildren(...supportGroup(next[1]).children);if(next[2]!==null&&snapshots[2]!==previous[2])publicNotices.replaceChildren(...announcementGroup(next[2]).children);if(next[2]===null)snapshots[2]=previous[2];previous=snapshots;});
    const stream=e("div","","member-update-stream");stream.append(publicNotices,notices,...(voting?[voting]:[]),requests);
    return box(ui.pageHeader({title:"Updates",sub:"Read announcements and your notifications, vote on open polls, or contact AMORA support."}),stream);
  }
  function showCredentials(issued){
    if(!issued?.id||!issued?.password)throw Error("The account service returned no credentials.");
    const opener=document.activeElement,dialog=e("dialog","","issued-dialog credential-dialog"),statusLine=e("p","","muted");dialog.setAttribute("aria-label","New account credentials");statusLine.setAttribute("role","status");
    const id=String(issued.id);let initial=String(issued.password);
    const inputs=[];
    function valueRow(label,value){
      const wrap=e("div","","credential-row"),name=e("label",label),input=e("input");input.type="text";input.readOnly=true;input.value=value;input.autocomplete="off";input.spellcheck=false;inputs.push(input);
      name.append(input);wrap.append(name,button("Copy "+label.toLowerCase(),()=>copy(value,input),"section-link"));return wrap;
    }
    async function copy(text,input){try{await navigator.clipboard.writeText(text);statusLine.textContent="Copied. Share privately.";}catch{const fallback=e("textarea");fallback.readOnly=true;fallback.value=text;fallback.setAttribute("aria-label","Select credentials to copy");inputs.push(fallback);statusLine.replaceChildren(e("span","Select and copy the credentials below."),fallback);fallback.focus();fallback.select();}}
    dialog.append(e("span","ACCOUNT ISSUED","eyebrow"),e("h2","Your new credentials"),e("p","The temporary password appears once. Give these credentials privately to the member."),valueRow("ID",id),valueRow("Password",initial),button("Copy both credentials",()=>copy("AMORA ID: "+id+"\nTemporary password: "+initial,inputs[1]),"primary"),statusLine,button("Done & clear",()=>dialog.close(),"quiet-button"));
    dialog.addEventListener("close",()=>{for(const input of inputs)input.value="";initial="";issued.password="";dialog.replaceChildren();dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});else focusPage();},{once:true});document.body.append(dialog);dialog.showModal();
  }
  async function settingsView() {
    if(!admin())throw Error("Administrator access required.");
    const content=box(ui.pageHeader({title:"Settings",sub:"Manage account security and owner-only submission settings."}),
      section("Account security",button("Open security settings",()=>go("Account"),"section-link")));
    if(!can("owner"))return content;
    const [destination, guestOpen]=await Promise.all([
      api.rpc("member_payment_destination"),api.rpc("intake_is_open",{},false),
    ]);
    async function savePaymentSettings(data, message){
      const result=await api.issueAccount({action:"payment_settings",...data});
      if(!result?.updated)throw Error("The settings change could not be confirmed.");
      await refreshIdentity();await render();report(message);
    }
    const passwordField=()=>field("password","Current AMORA password","password",{autocomplete:"current-password"});
    const payment=section("Official payment destination",ui.statusBadge(destination?.confirmed?"ok":"wait",destination?.confirmed?"Confirmed":"Confirmation needed"),
      e("p",destination?.confirmed?"Confirmed by an authorized owner.":"Confirmation needed before either intake can open.","muted"));
    if(destination?.confirmed)payment.append(row(destination.provider+" "+destination.number,destination.recipient));
    if(!memberPayments&&!guestOpen){const destinationForm=form("Confirm payment destination",[
      field("number","M-Pesa Lipa number","tel",{maxLength:15,value:destination?.number||""}),
      field("recipient","Registered recipient","text",{maxLength:150,value:destination?.recipient||""}),
      field("instructions","Payment instructions","textarea",{maxLength:500,value:destination?.instructions||"",required:false}),
      field("reason","Reason for confirmation or change","text",{maxLength:300}),
      passwordField(),
    ],f=>savePaymentSettings({operation:"destination",number:value(f,"number"),recipient:value(f,"recipient"),
      instructions:value(f,"instructions"),reason:value(f,"reason"),current:f.get("password")},"Destination confirmed. Both intake switches are closed."),"Confirm destination");payment.append(button("Confirm payment destination",()=>openMemberSheet("Confirm payment destination",destinationForm),"primary"));}
    payment.classList.add("am-setting-card");payment.dataset.guide="official-destination";content.append(payment);
    for(const [operation,title,open] of [["member","Member payment submissions",memberPayments],["guest","Guest payments & membership applications",guestOpen]]){
      const label=(open?"Close ":"Open ")+(operation==="member"?"member payment submissions":"guest payments & membership applications");
      const panel=section(title,ui.statusBadge(open?"ok":"neutral",open?"On · Open":"Off · Closed"),e("p",operation==="member"?"Members can upload proof of an external M-Pesa transfer when open.":"Guests can pay for published guest events and apply for membership when open.","muted"));
      if(open||destination?.confirmed){const change=form(label,[passwordField()],f=>savePaymentSettings({operation,open:!open,current:f.get("password")},title+(open?" closed.":" opened.")),label);panel.append(button(label,()=>openMemberSheet(label,change),"primary"));}
      panel.classList.add("am-setting-card");panel.dataset.guide=operation+"-intake";content.append(panel);
    }
    return content;
  }

  async function guestInboxView(){
    if(!admin()||!inScope())throw Error("Administrator access required.");
    const labels={awaiting_admin:"Was awaiting AMORA",awaiting_guest:"Was awaiting guest",closed:"Closed",all:"All archived conversations"};
    const filters=e("select");
    for(const key of Object.keys(labels)){const option=e("option",labels[key]);option.value=key;filters.append(option);}
    filters.value="all";
    const filterLabel=e("label","Previous conversation status");filterLabel.append(filters);
    const rows=section("Conversations"),detail=box(),cursors=[null];
    detail.setAttribute("role","region");detail.setAttribute("aria-label","Selected guest conversation");
    const content=box(ui.pageHeader({title:"Guest message archive",sub:"View earlier messages. Replies are closed."}),filterLabel,button("Refresh archive",async()=>{cursors.length=1;detail.replaceChildren();await paint();},"section-link"),rows,detail);
    let listRequest=0,threadRequest=0;
    const notify=e("p","","muted"),listBody=box();notify.setAttribute("role","status");rows.append(notify,listBody);
    async function paint(){
      const request=++listRequest,cursor=cursors.at(-1);
      notify.textContent="Loading conversations…";listBody.replaceChildren();
      try{
        const records=await api.rpc("admin_guest_contact_list",{p_status:filters.value,p_before:cursor?.updated_at||null,p_before_id:cursor?.id||null});
        if(request!==listRequest)return;
        notify.textContent=records.length?records.length+" conversations on this page":"No conversations in this view.";
        listBody.append(ui.dataTable({caption:"Archived conversations",rows:records,columns:[{key:"name",label:"Guest",primary:true,value:r=>r.name},{key:"status",label:"Previous status",value:r=>labels[r.status]},{key:"date",label:"Updated",type:"date",sort:true,value:r=>r.updated_at},{key:"preview",label:"Preview",value:r=>r.preview},{key:"actions",label:"Actions",value:r=>button("Open conversation",()=>show(r.id,true),"section-link")}],empty:{title:"No archived conversations",text:"Replies are closed."}}));
        const nav=e("div","","live-actions");
        if(cursors.length>1)nav.append(button("Previous conversations",async()=>{cursors.pop();await paint();}));
        if(records.length===40)nav.append(button("More conversations",async()=>{cursors.push(records.at(-1));await paint();}));
        listBody.append(nav);
      }catch{if(request===listRequest)notify.textContent="Couldn’t load the inbox. Choose Refresh archive to retry.";}
    }
    async function show(id,moveFocus=false){
      const request=++threadRequest,record=await api.rpc("admin_guest_contact_get",{p_id:id});
      if(request!==threadRequest)return;
      if(!record)throw Error("This conversation could not be found.");
      const thread=section(record.name,e("p",labels[record.status],"notice"));
      for(const msg of record.messages){
        const article=e("article","","guest-chat-message");
        article.append(e("strong",msg.sender==="admin"?"AMORA Administration":"Guest"),e("p",msg.body),e("small",date(msg.created_at)+" EAT"));thread.append(article);
      }
      thread.append(e("p","These earlier messages are archived. For new enquiries, see the Guest contact page.","muted"));
      detail.replaceChildren(thread);
      if(moveFocus){const h=thread.firstElementChild;h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({behavior:motionBehavior(),block:"start"});}
    }
    filters.addEventListener("change",()=>{cursors.length=1;threadRequest++;detail.replaceChildren();void paint();});
    await paint();return content;
  }

  // Row actions and divider-led lists follow Primer DataTable and GOV.UK Task list.
  const announcementOrder="display_order.desc.nullslast,created_at.desc";
  function showAnnouncement(record){
    const opener=document.activeElement,dialog=e("dialog","","guide-dialog dashboard-read-dialog");
    dialog.setAttribute("aria-label",record.title);
    const close=e("button","Close","quiet-button");close.type="button";close.addEventListener("click",()=>dialog.close());
    dialog.append(e("h2",record.title),e("p",date(record.created_at),"muted"),e("p",record.message,"dashboard-message"),close);
    dialog.addEventListener("close",()=>{dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});
    document.body.append(dialog);dialog.showModal();
  }
  let announcementFilter="current";
  function manageAnnouncements(records){
    const panel=section("Announcements");
    panel.classList.add("announcement-admin");
    const live=records.filter(a=>!a.archived_at&&a.published);
    const drafts=records.filter(a=>!a.archived_at&&!a.published);
    const archived=records.filter(a=>a.archived_at).sort((a,b)=>String(b.archived_at).localeCompare(String(a.archived_at)));
    const toolbar=e("div","","dashboard-table-toolbar");
    toolbar.append(e("p","The published order is the order members see. Removed posts can be restored as drafts.","muted"));
    const fields=e("div","","dashboard-filter-fields"),label=e("label","Show");
    const select=e("select");select.setAttribute("aria-label","Announcement status");
    for(const [value,name] of [["current","Active"],["published","Published"],["draft","Drafts"],["removed","Removed"]]){const option=e("option",name);option.value=value;select.append(option);}
    select.value=announcementFilter;label.append(select);
    const searchLabel=e("label","Find an announcement"),search=e("input");search.type="search";search.placeholder="Search title or message";searchLabel.append(search);fields.append(searchLabel,label);toolbar.append(fields);
    const feedback=e("p","","dashboard-result-count");feedback.setAttribute("role","status");
    const headings=e("div","","dashboard-table-head");headings.setAttribute("aria-hidden","true");headings.append(e("span","Announcement"),e("span","Status"),e("span","Actions"));
    const listing=e("ul","","dashboard-record-list");listing.setAttribute("aria-label","Announcements");listing.setAttribute("role","list");
    const none=e("p","","dashboard-empty");
    async function change(id,name,args,message){
      if(await api.rpc(name,args)!==true){report("Nothing changed. Refresh the list and try again.");await render();return;}
      await render();report(message);
      const target=[...main.querySelectorAll(".dashboard-record-list li")].find(li=>li.dataset.record===id);
      (target?.querySelector(".dashboard-row-menu summary")||main.querySelector(".announcement-admin select"))?.focus();
    }
    function paint(){
      const type=select.value,term=search.value.trim().toLocaleLowerCase();
      const source=type==="removed"?archived:type==="draft"?drafts:type==="published"?live:[...live,...drafts];
      const visible=source.filter(a=>!term||(a.title+" "+a.message).toLocaleLowerCase().includes(term));
      feedback.textContent=visible.length+" of "+source.length+" shown";
      none.textContent=term?"No announcements match your search.":type==="removed"?"No removed announcements.":type==="draft"?"No drafts.":type==="published"?"No published announcements.":"No active announcements yet.";
      none.hidden=visible.length>0;headings.hidden=!visible.length;listing.hidden=!visible.length;listing.replaceChildren();
      for(const record of visible){
        const position=live.findIndex(a=>a.id===record.id),removed=!!record.archived_at;
        const item=e("li","","dashboard-record");item.dataset.record=record.id;
        const body=e("div","","dashboard-record-copy");
        const name=button(record.title,()=>showAnnouncement(record),"dashboard-record-title");name.title="Read "+record.title;
        const meta=position>=0?"Position "+(position+1)+" · "+date(record.created_at):date(removed?record.archived_at:record.created_at);
        body.append(name,e("p",meta,"dashboard-record-meta"));
        const state=e("span",removed?"Removed":record.published?"Published":"Draft","dashboard-state");state.dataset.state=removed?"removed":record.published?"published":"draft";
        const actions=e("div","","dashboard-row-actions");
        if(removed)actions.append(button("Restore draft",()=>change(record.id,"set_announcement_archived",{p_id:record.id,p_archived:false},"Restored as a draft."),"quiet-button"));
        else {
          if(record.published){
            for(const [label,direction,available] of [["Move up","up",position>0],["Move down","down",position>=0&&position<live.length-1]]){
              const move=button(label,()=>change(record.id,"move_announcement",{p_id:record.id,p_direction:direction},"Published order updated."),"quiet-button");if(!available){move.disabled=true;move.title=direction==="up"?"Already first":"Already last";}actions.append(move);
            }
          }
          actions.append(button(record.published?"Unpublish":"Publish",async()=>{
            await api.patch("announcements",record.id,{published:!record.published});await render();report(record.published?"Announcement unpublished.":"Announcement published.");
          },"quiet-button"),button("Remove",async()=>{
            if((await ui.confirmDialog({title:"Remove announcement?",body:"Remove this announcement from member and public views? You can restore it as a draft.",confirmLabel:"Remove",danger:true})).confirmed)await change(record.id,"set_announcement_archived",{p_id:record.id,p_archived:true},"Announcement removed.");
          },"quiet-button danger-action"));
        }
        const menu=disclosure("Actions",actions,"dashboard-row-menu");
        menu.firstElementChild.setAttribute("aria-label","Actions for "+record.title);
        item.append(body,state,menu);listing.append(item);
      }
    }
    select.addEventListener("change",()=>{announcementFilter=select.value;paint();});search.addEventListener("input",paint);
    panel.append(toolbar,feedback,headings,listing,none);paint();return panel;
  }
  function styleRecordPanel(panel){
    panel.classList.add("dashboard-record-panel");
    const records=[...panel.children].filter(node=>node.classList.contains("live-line"));
    if(!records.length)return;
    const list=e("div","","dashboard-record-group");list.setAttribute("role","list");
    for(const node of records){node.setAttribute("role","listitem");list.append(node);}
    const title=panel.querySelector("h2")?.textContent||"Records";
    list.setAttribute("aria-label",title);panel.append(list);
    if(records.length<=3)return;
    const search=e("input");search.type="search";search.placeholder="Find in "+title.toLowerCase();
    const label=e("label","Search "+title.toLowerCase(),"dashboard-list-search");label.append(search);
    const count=e("p",records.length+" shown","dashboard-result-count");count.setAttribute("role","status");
    search.addEventListener("input",()=>{
      const query=search.value.trim().toLocaleLowerCase();let shown=0;
      for(const row of records){row.hidden=!row.textContent.toLocaleLowerCase().includes(query);if(!row.hidden)shown++;}
      count.textContent=shown?shown+" of "+records.length+" shown":"No matching records.";
    });
    panel.insertBefore(label,list);panel.insertBefore(count,list);
  }
  async function adminView(){
    if(!admin())throw Error("Membership administrator privileges required.");
    const area=page;
    const load=(areas,table,query={})=>areas.includes(area)?all(table,query):Promise.resolve([]);
    const loadAdmin=()=>Promise.all([
      load(["People","Events","Communications","Recognition"],"people",{select:area==="Events"?"id,auth_id,login_id,full_name,kind,status":"id,login_id,full_name,kind,status"}),
      load(["Admin","People"],"membership_applications",area==="Admin"?{select:"id,status",status:"eq.pending"}:{}),load(["Events"],"events"),
      load(["Admin giving"],"campaigns"),load(["Communications"],"announcements",{order:announcementOrder}),
      load(["Events"],"event_suggestions"),load(["Admin","Admin giving"],"expenses",area==="Admin"?{select:"id,status",status:"eq.pending"}:{}),
      load(["Admin","Communications"],"support_requests",area==="Admin"?{select:"id,closed_at",closed_at:"is.null"}:{}),load(["Communications"],"polls"),
      load(["Recognition"],"issued_certificates"),load(["Recognition"],"member_gifts"),load(["Communications"],"assigned_tasks")
    ]);
    const [people,apps,events,campaigns,announcements,suggestions,expenses,support,polls,certificates,gifts,tasks]=await loadAdmin();
    if(area==="Admin"){
      const cards=[
        ["People","People","Review applications and manage member accounts."],
        ["Events","Events","Plan events, assign staff and view attendance."],
        ["Manage gallery","Gallery management","Organize and publish approved photos."],
      ];
      const attention=section("Needs attention");attention.classList.add("admin-attention");
      function paintAttention(apps,support,expenses){
        const queue=[["People","Membership applications",apps.filter(x=>x.status==="pending").length,"Membership applications"],["Communications","Support requests",support.filter(x=>!x.closed_at).length,"Support inbox"],["Admin giving","Expenses to review",expenses.filter(x=>x.status==="pending").length,"Expense approvals"]];
        attention.replaceChildren(e("h2","Needs attention"));
        if(queue.every(x=>!x[2])){attention.append(e("p","Nothing needs review right now.","admin-clear-note"));return;}
        const stats=e("div","","stat-row");
        for(const [target,title,count,sectionName] of queue)stats.append(ui.statCard({label:title,value:count,kind:count?"wait":"ok",onClick:async()=>{await go(target);const destination=main.querySelector('[data-admin-section="'+sectionName+'"] h2');if(destination){destination.tabIndex=-1;destination.focus({preventScroll:true});destination.scrollIntoView({block:"start",behavior:motionBehavior()});}}}));
        attention.append(stats);
      }
      paintAttention(apps,support,expenses);
      let previous=JSON.stringify([apps,support,expenses]);observeMemberData(async current=>{const next=await loadAdmin();if(!current())return;const data=[next[1],next[7],next[6]],snapshot=JSON.stringify(data);if(snapshot===previous)return;previous=snapshot;paintAttention(...data);});
      const everyday=section("Everyday tools",groupGrid(cards.map(([target,title,desc])=>shortcut(target,title,desc))));
      everyday.classList.add("admin-everyday");
      const secondary=[
        ["Communications","Communications","Announcements, support, polls and tasks."],
        ["Admin giving","Giving & expenses","Fundraising campaigns and expense approvals."],
        ["Recognition","Recognition","Certificates and gifts."],
        ["Guest inbox","Guest message archive","Read old conversations. Replies are closed."],
        ...(can("owner")?[["Settings","Settings","Payment destination and submission switches."]]:[]),
      ];
      const more=disclosure("More admin tools",groupGrid(secondary.map(([target,title,desc])=>shortcut(target,title,desc))),"admin-overview-drawer");
      const overview=box(ui.pageHeader({title:"Administration",sub:"Start here to see what needs your attention."}),attention,everyday,more);
      overview.classList.add("admin-start");return overview;
    }
    const content=box(e("h1","Administration"));
    const pendingApps=apps.filter(a=>a.status==="pending");
    const appTable=ui.dataTable({caption:"Membership applications",rows:pendingApps,columns:[{key:"date",label:"Date",type:"date",sort:true,value:a=>a.created_at},{key:"name",label:"Name",primary:true,value:a=>a.full_name},{key:"reason",label:"Why they want to join",value:a=>{const n=disclosure("Read reason",e("p",a.reason||"—"),"am-admin-text-detail");n.insertBefore(e("p",a.reason||"—","am-application-reason"),n.firstElementChild.nextSibling);return n;}},{key:"skills",label:"What they can give",value:a=>a.skills||"—"},{key:"actions",label:"Actions",value:a=>box(confirmAction("Approve & issue credentials",async()=>{const issued=await api.issueAccount({action:"approve_guest",application:a.id});await render();showCredentials(issued);report("Membership approved. Hand credentials to the member privately.");}),confirmAction("Reject application",()=>action("review_membership",{p_application:a.id,p_approve:false},"Application rejected.")))}]});
    const applications=section("Membership applications",appTable);applications.dataset.adminSection="Membership applications";applications.hidden=!pendingApps.length;content.append(applications);
    const directoryRoles=area==="People"||area==="Events"?await api.rpc("member_directory_roles"):[];
    const roleMap=new Map((directoryRoles||[]).map(r=>[r.person_id,(r.assigned_roles||[]).filter(role=>role!=="it")]));
    const assignable=[["staff","Event staff"],["treasurer","Treasurer"],...(can("owner")?[["admin","Administrator"]]:[])];
    const issue=form("Issue AMORA credentials",[field("name","Full name","text",{maxLength:150})],async (f,n)=>{
      const created=await api.issueAccount({action:"create",name:value(f,"name"),kind:"member",roles:f.getAll("roles")});
      n.reset();await render();showCredentials(created);report("Account issued. Hand the credentials to the recipient privately.");
    },"Generate membership ID & password");
    const choices=e("fieldset","","role-choices");choices.append(e("legend","Additional duties"),e("p","Every account is a member. Select any additional duties for this person.","muted"));
    for(const [id,label] of assignable){const l=e("label","","role-choice"),input=e("input");input.type="checkbox";input.name="roles";input.value=id;const check=e("span","","pack-checkmark");check.setAttribute("aria-hidden","true");l.append(input,check,e("span",label));choices.append(l);}
    issue.dataset.guide="issue-account";issue.insertBefore(choices,issue.lastElementChild||issue.children[issue.children.length-1]);
    function personActions(p){
      const assigned=roleMap.get(p.id)||[];
      const n=e("div","","am-admin-person-actions");
      if(admin()&&p.id!==person?.id&&p.status==="active"&&p.login_id)n.append(confirmAction("Reset ordinary account password",async()=>{const issued=await api.issueAccount({action:"reset",person:p.id});showCredentials(issued);report("New password issued. Previous sessions revoked.");}));
      if(p.id!==person?.id&&p.status!=="suspended")n.append(confirmAction("Suspend account",()=>action("set_portal_account_status",{p_person:p.id,p_status:"suspended"},"Account suspended.")));
      if(p.status==="suspended"){n.append(confirmAction("Activate account",()=>action("set_portal_account_status",{p_person:p.id,p_status:"active"},"Account activated.")));
        if(p.id!==person?.id&&p.kind==="member"&&p.login_id)n.append(button("Permanently delete unused account",async()=>{
          const answer=await ui.confirmDialog({title:"Permanently delete unused account?",body:"Permanent deletion is allowed only for a suspended ordinary account with no dependent records. Permanently remove this account and revoke its sessions? This cannot be undone.",reasonLabel:"Type "+p.login_id+" to confirm.",exactReason:p.login_id,confirmLabel:"Permanently delete",danger:true});const typed=answer.reason;
          if(!answer.confirmed||typed!==p.login_id)return;
          await action("delete_suspended_account",{p_person:p.id,p_confirm_id:typed},"Unused account permanently deleted.");
        },"danger-action"));
      }
      if(admin()&&p.kind==="member"&&p.login_id&&p.status==="active"&&p.id!==person?.id&&!assigned.includes("owner")&&(can("owner")||!assigned.includes("admin"))){
        const duties=e("div","","role-editor");duties.append(e("h3","Assigned duties"),e("p","Member access is always included.","muted"));
        for(const [id,label] of assignable){const enabled=assigned.includes(id),line=e("div","","role-editor-line");line.append(e("span",label+(enabled?" · assigned":" · not assigned")),confirmAction((enabled?"Remove ":"Assign ")+label,()=>action("set_portal_role",{p_person:p.id,p_role:id,p_assign:!enabled},"Role assignment updated.")));duties.append(line);}
        n.append(button("Assign duties",()=>openMemberSheet("Assign duties",duties),"section-link"));
      }
      if(!n.children.length)return e("span","—");const menu=disclosure("⋯",n,"row-menu am-ui-row-menu");menu.firstElementChild.setAttribute("aria-label","Actions for "+p.full_name);return menu;
    }
    if(area==="People"){
      const table=ui.dataTable({id:"people-directory",caption:"People directory",rows:people,columns:[{key:"name",label:"Name",primary:true,sort:true,filterValue:p=>p.full_name+" "+(p.login_id||""),value:p=>box(e("strong",p.full_name),e("small",p.login_id||"Unissued","muted"))},{key:"kind",label:"Type",filterValue:p=>p.kind,value:p=>p.kind==="member"?"Member":"Guest"},{key:"duty",label:"Duties",filterValue:p=>roleMap.get(p.id)||[],value:p=>{const roles=roleMap.get(p.id)||[];return roles.length?box(...roles.map(role=>ui.statusBadge("neutral",({staff:"Event staff",treasurer:"Treasurer",admin:"Administrator",owner:"Owner"})[role]||role))):e("span","—");}},{key:"status",label:"Status",type:"status",value:p=>p.status},{key:"actions",label:"Actions",value:personActions}],search:{placeholder:"Search name or AMORA ID",fields:["name"],always:true},filters:[{key:"kind",label:"Type",options:[["all","All people"],["member","Member"],["guest","Guest"]]},{key:"status",label:"Status",options:[["all","All statuses"],["active","Active"],["suspended","Suspended"]]},{key:"duty",label:"Duty",options:[["all","All duties"],["staff","Event staff"],["treasurer","Treasurer"],["admin","Administrator"],["owner","Owner"]]}],empty:{title:"No profiles yet",text:"Issued accounts will appear here."}});
      const stats=e("div","","stat-row am-people-stats"),metric=(label,value,key="kind",filter="all",kind="neutral")=>ui.statCard({label,value,kind,onClick:()=>table.setFilter(key,filter)});stats.append(metric("Total people",people.length),metric("Members",people.filter(p=>p.kind==="member").length,"kind","member"),metric("Guests",people.filter(p=>p.kind==="guest").length,"kind","guest"),metric("Event staff",people.filter(p=>roleMap.get(p.id)?.includes("staff")).length,"duty","staff"),metric("Treasurers",people.filter(p=>roleMap.get(p.id)?.includes("treasurer")).length,"duty","treasurer"),metric("Suspended",people.filter(p=>p.status==="suspended").length,"status","suspended","bad"));
      const add=button("Add a person",()=>openMemberSheet("Add a person",issue),"primary");add.dataset.guide="add-person";return box(ui.pageHeader({title:"People",sub:"Review requests and manage member accounts.",actions:[add]}),stats,applications,section("People directory",table));
    }
    function eventEditor(ev){
      const localTime=ev?.starts_at?new Date(Date.parse(ev.starts_at)+3*3600000).toISOString().slice(0,16):"";
      const editor=form(ev?"Edit event":"Create event",[
        field("name","Event name","text",{maxLength:120,value:ev?.name}),
        field("description","Description","textarea",{maxLength:2000,value:ev?.description}),
        field("venue","Venue","text",{maxLength:180,value:ev?.venue??""}),
        field("starts","Date and time (Tanzania)","datetime-local",{value:localTime}),
        field("price","Admission price (TZS)","number",{min:"0",max:"1000000000",step:"1",value:ev?.price_tzs}),
        field("capacity","Capacity","number",{min:"1",max:"100000",step:"1",value:ev?.capacity}),
        field("guest","Allow guests","text",{options:yesNo,value:String(ev?.guests_allowed??false)})
      ],async f=>{
        const starts=new Date(value(f,"starts")+"+03:00");
        if(Number.isNaN(starts.getTime()))throw Error("Enter an event date and time.");
        const fields={
          name:value(f,"name"),description:value(f,"description"),venue:value(f,"venue"),
          starts_at:value(f,"starts")===localTime&&ev?.starts_at?ev.starts_at:starts.toISOString(),
          price_tzs:amount(f,"price",true),capacity:amount(f,"capacity"),guests_allowed:value(f,"guest")==="true"
        };
        if(!fields.name||!fields.description||!fields.venue)throw Error("Enter a name, description and venue.");
        if(ev){
          if(ev.status==="published"&&!(await ui.confirmDialog({title:"Save changes to "+ev.name+"?",body:"Visitors will see these changes immediately.",confirmLabel:"Save changes"})).confirmed)return;
          await api.patch("events",ev.id,fields);
        }else await api.insert("events",{...fields,status:"draft"});
        await render();report(ev?"Event details saved.":"Event created as draft.");
      },ev?"Save event":"Create draft");
      const fields=[...editor.children].filter(n=>n.tagName==="LABEL");if(fields[0])editor.insertBefore(e("h3","Basics"),fields[0]);if(fields[4])editor.insertBefore(e("h3","Tickets"),fields[4]);return editor;
    }
    const newEvent=eventEditor();newEvent.dataset.guide="admin-create-event";content.append(newEvent);
    const eventAssignments=area==="Events"?await all("event_staff_assignments",{select:"event_id,user_id"}):[];
    const staffNames=new Map(people.map(p=>[p.auth_id,p.full_name]));
    const assignedStaff=new Map();
    for(const assignment of eventAssignments){
      const names=assignedStaff.get(assignment.event_id)||[];
      names.push(staffNames.get(assignment.user_id)||"Staff member");
      assignedStaff.set(assignment.event_id,names);
    }
    content.append(section("Plan and manage events"));
    content.append(form("Create fundraising campaign",[field("name","Campaign name","text",{maxLength:120}),field("amount","Goal in TZS","number",{min:"1",max:"1000000000",step:"1"})],async f=>{await api.insert("campaigns",{name:value(f,"name"),goal_tzs:amount(f),published:false});report("Campaign draft created.");await render();},"Create campaign"),section("Campaigns",...list(campaigns,"No campaigns.",c=>row(c.name,money(c.goal_tzs),confirmAction(c.published?"Unpublish campaign":"Publish campaign",async()=>{await api.patch("campaigns",c.id,{published:!c.published});report("Campaign updated.");await render();})))));
    if(area==="Communications")content.append(form("Publish announcement",[field("title","Title","text",{maxLength:120}),field("message","Message","textarea",{maxLength:2000})],async f=>{await api.insert("announcements",{title:value(f,"title"),message:value(f,"message"),published:true});await render();report("Announcement published.");},"Publish"),manageAnnouncements(announcements));
    content.append(section("Event suggestions",...list(suggestions,"No suggestions.",s=>row(s.title,s.description))));
    const staffOptions=people.filter(p=>p.status==="active"&&roleMap.get(p.id)?.includes("staff"));
    if(staffOptions.length&&events.length)content.append(form("Assign event staff",[field("person","Staff member","text",{options:staffOptions.map(p=>opt(p.id,p.full_name))}),field("event","Event","text",{options:events.map(ev=>opt(ev.id,ev.name))}),field("assign","Assign","text",{options:yesNo})],f=>action("assign_event_staff",{p_event:value(f,"event"),p_person:value(f,"person"),p_assign:value(f,"assign")==="true"},"Event staff assignment updated."),"Apply assignment"));
    if(can("owner")){const members=people.filter(p=>p.status==="active"&&p.kind==="member");if(members.length)content.append(form("Issue approved certificate",[field("person","Member","text",{options:members.map(p=>opt(p.id,p.full_name))}),field("title","Certificate title","text",{maxLength:120}),field("signer","Authorized signer","text",{maxLength:120})],async f=>{if((await ui.confirmDialog({title:"Confirm this recognition has been approved.",confirmLabel:"Issue certificate"})).confirmed)await action("issue_certificate",{p_person:value(f,"person"),p_title:value(f,"title"),p_signer:value(f,"signer")},"Certificate issued.");},"Issue certificate"));}
    content.append(section("Assigned tasks",...list(tasks,"No tasks assigned.",t=>row(t.title,(people.find(p=>p.id===t.person_id)?.full_name||"Member")+" · "+(t.done_at?"Completed":"Pending")))));
    content.append(section("Expense approvals",...list(expenses,"No expense proposals.",x=>row(x.title,money(x.amount_tzs)+" · "+x.status,...(x.status==="pending"?[confirmAction("Approve expense",()=>action("review_expense",{p_id:x.id,p_approve:true},"Expense approved.")),confirmAction("Reject expense",()=>action("review_expense",{p_id:x.id,p_approve:false},"Expense rejected."))]:[])))));
    content.append(section("Support inbox",...list(support,"No support requests.",s=>{const block=row(s.subject,s.message);if(!s.closed_at)block.append(button("Respond",()=>openMemberSheet("Respond",form("Respond",[field("response","Response","textarea",{maxLength:2000})],f=>action("answer_support",{p_request:s.id,p_response:value(f,"response")},"Support response saved."),"Send response")),"section-link"));return block;})));
    const activeMembers=people.filter(p=>p.status==="active"&&p.kind==="member");
    if(activeMembers.length){
      content.append(form("Assign a task",[field("person","Member","text",{options:activeMembers.map(p=>opt(p.id,p.full_name))}),field("title","Task","text",{maxLength:180})],async f=>{await api.insert("assigned_tasks",{person_id:value(f,"person"),title:value(f,"title")});report("Task assigned.");await render();},"Assign task"));
      content.append(form("Allocate approved gift",[field("person","Member","text",{options:activeMembers.map(p=>opt(p.id,p.full_name))}),field("title","Gift","text",{maxLength:120})],async f=>{await api.insert("member_gifts",{person_id:value(f,"person"),title:value(f,"title")});report("Gift allocation recorded. No purchase made.");await render();},"Allocate"));
    }
    content.append(section("Certificates",...list(certificates,"No issued certificates.",c=>row(c.title,c.recipient_name+" · "+(c.revoked_at?"Revoked":"Issued"),...(!c.revoked_at&&can("owner")?[confirmAction("Revoke certificate",()=>action("revoke_certificate",{p_id:c.id},"Certificate revoked."))]:[])))));
    content.append(section("Gifts",...list(gifts,"No gifts allocated.",g=>row(g.title,g.collected_at?"Collected":"Awaiting collection",...(!g.collected_at?[confirmAction("Mark gift collected",()=>action("collect_gift",{p_id:g.id},"Collection recorded."))]:[])))));
    content.append(form("Create poll",[field("question","Question","text",{maxLength:180}),field("choices","Options, one per line","textarea",{maxLength:1000}),field("closes","Closes at (Tanzania)","datetime-local")],async f=>{
      const choices=value(f,"choices").split("\n").map(s=>s.trim()).filter(Boolean);if(choices.length<2||choices.length>8||new Set(choices).size!==choices.length)throw Error("Enter 2 to 8 distinct options.");
      const date=new Date(value(f,"closes")+"+03:00");if(Number.isNaN(date.getTime())||date<=new Date())throw Error("Choose a future closing date.");
      await api.insert("polls",{question:value(f,"question"),choices,closes_at:date.toISOString()});report("Poll created.");await render();
    },"Create poll"),section("Polls",...list(polls,"No polls.",p=>row(p.question,"Closes "+date(p.closes_at)))));
    const layouts={
      People:["People","Review requests and manage member accounts.",[["Membership applications"],["People","Issue AMORA credentials"]]],
      Events:["Events","Choose an event to manage it, or create a new draft.",[["Plan and manage events","Create event","Assign event staff"],["Event suggestions"]]],
      "Admin giving":["Giving & expenses","Manage campaigns and independently approve proposed expenses.",[["Campaigns","Create fundraising campaign"],["Expense approvals"]]],
      Communications:["Communications","Publish updates and manage your community inbox.",[["Announcements","Publish announcement"],["Support inbox"],["Polls","Create poll"],["Assigned tasks","Assign a task"]]],
      Recognition:["Recognition","Manage approved recognition and gifts.",[["Certificates","Issue approved certificate"],["Gifts","Allocate approved gift"]]]
    };
    const layout=layouts[area];if(!layout)throw Error("Unknown administrative section");
    const result=arrangeSections(content,...layout);
    result.classList.add("dashboard-workspace","am-admin-workspace");
    const convert=(title,records,columns)=>{const panel=[...result.children].find(n=>n.dataset.adminSection===title);if(!panel)return;const old=panel.querySelectorAll(".live-line");const actions=new Map(records.map((record,i)=>[record.id,old[i]?.querySelector(".row-menu")]));const actionCol={key:"actions",label:"Actions",value:record=>actions.get(record.id)||e("span","—")};const table=ui.dataTable({caption:title,rows:records,columns:[...columns,...([...old].some(n=>n.querySelector(".row-menu"))?[actionCol]:[])],empty:{title:"No records",text:"Records will appear here when available."}});panel.replaceChildren(e("h2",title),table);};
    if(area==="Admin giving"){convert("Campaigns",campaigns,[{key:"name",label:"Campaign",primary:true,value:c=>c.name},{key:"goal",label:"Goal",type:"money",value:c=>c.goal_tzs},{key:"status",label:"Status",type:"status",value:c=>c.published?"published":"draft",map:{published:["ok","Published"],draft:["neutral","Draft"]}}]);convert("Expense approvals",expenses,[{key:"title",label:"Expense",primary:true,value:x=>x.title},{key:"date",label:"Date",type:"date",sort:true,value:x=>x.created_at},{key:"amount",label:"Amount",type:"money",sort:true,value:x=>x.amount_tzs},{key:"status",label:"Status",type:"status",value:x=>x.status,map:{approved:["ok","Approved"],pending:["wait","Pending"],rejected:["bad","Rejected"]}}]);}
    if(area==="Communications"){convert("Support inbox",support,[{key:"subject",label:"Subject",primary:true,value:s=>s.subject},{key:"message",label:"Message",value:s=>s.message},{key:"date",label:"Date",type:"date",value:s=>s.created_at},{key:"status",label:"Status",type:"status",value:s=>s.closed_at?"closed":"open",map:{closed:["ok","Closed"],open:["wait","Awaiting response"]}}]);convert("Assigned tasks",tasks,[{key:"title",label:"Task",primary:true,value:t=>t.title},{key:"member",label:"Member",value:t=>people.find(p=>p.id===t.person_id)?.full_name||"Member"},{key:"status",label:"Status",type:"status",value:t=>t.done_at?"done":"pending",map:{done:["ok","Completed"],pending:["wait","Pending"]}}]);}
    if(area==="Recognition"){convert("Certificates",certificates,[{key:"title",label:"Certificate",primary:true,value:c=>c.title},{key:"recipient",label:"Recipient",value:c=>c.recipient_name},{key:"date",label:"Issued",type:"date",value:c=>c.issued_at},{key:"status",label:"Status",type:"status",value:c=>c.revoked_at?"revoked":"issued",map:{issued:["ok","Issued"],revoked:["bad","Revoked"]}}]);convert("Gifts",gifts,[{key:"title",label:"Gift",primary:true,value:g=>g.title},{key:"recipient",label:"Member",value:g=>people.find(p=>p.id===g.person_id)?.full_name||"Member"},{key:"status",label:"Status",type:"status",value:g=>g.collected_at?"collected":"pending",map:{collected:["ok","Collected"],pending:["wait","Awaiting collection"]}}]);}
    for(const panel of [...result.children].slice(1))if(!panel.classList.contains("announcement-admin"))styleRecordPanel(panel);
    if(area==="Events"){
      const assignmentForm=()=>form("Assign event staff",[field("person","Staff member","text",{options:staffOptions.map(p=>opt(p.id,p.full_name))}),field("event","Event","text",{options:events.map(ev=>opt(ev.id,ev.name))}),field("assign","Assign","text",{options:yesNo})],f=>action("assign_event_staff",{p_event:value(f,"event"),p_person:value(f,"person"),p_assign:value(f,"assign")==="true"},"Event staff assignment updated."),"Apply assignment");
      const showEdit=ev=>{const editor=eventEditor(ev),status=section("Status",ui.statusBadge(ev.status==="published"?"ok":ev.status==="cancelled"?"bad":"neutral",ev.status));if(ev.status!=="cancelled"){const published=ev.status==="published";status.append(confirmAction(published?"Unpublish event":"Publish event",async()=>{await api.patch("events",ev.id,{status:published?"draft":"published"});await render();report(published?"Event unpublished.":"Event published.");}),confirmAction("Cancel event",async()=>{await api.patch("events",ev.id,{status:"cancelled"});await render();report("Event cancelled.");}));}openMemberSheet("Edit event",box(...(ev.status==="cancelled"?[]:[editor]),status));};
      const eventTable=ui.dataTable({id:"admin-events",caption:"Events",rows:events.slice().sort((a,b)=>String(b.starts_at).localeCompare(String(a.starts_at))),columns:[{key:"name",label:"Event",primary:true,sort:true,value:ev=>ev.name},{key:"date",label:"Date",type:"date",sort:true,value:ev=>ev.starts_at},{key:"venue",label:"Venue",value:ev=>ev.venue||"Venue pending"},{key:"price",label:"Price",type:"money",sort:true,value:ev=>ev.price_tzs},{key:"status",label:"Status",type:"status",value:ev=>ev.status,map:{draft:["neutral","Draft"],published:["ok","Published"],cancelled:["bad","Cancelled"]}},{key:"staff",label:"Staff assigned",value:ev=>(assignedStaff.get(ev.id)||[]).join(", ")||"No staff assigned"},{key:"actions",label:"Actions",value:ev=>{const actions=box(button("Edit",()=>showEdit(ev),"section-link"),button("Attendance",()=>showAttendance(ev.id,ev.name),"section-link"),button("Manage event photographs",()=>openEventGallery(ev.id),"section-link"));if(staffOptions.length)actions.append(button("Assign staff",()=>{const n=assignmentForm();n.elements.namedItem("event").value=ev.id;openMemberSheet("Assign event staff",n);},"section-link"));const menu=disclosure("⋯",actions,"row-menu am-ui-row-menu");menu.firstElementChild.setAttribute("aria-label","Actions for "+ev.name);return menu;}}],search:{placeholder:"Search events",fields:["name","venue"],always:true},filters:[{key:"status",label:"Status",options:[["all","All events"],["published","Published"],["draft","Draft"],["cancelled","Cancelled"]]}],empty:{title:"No events yet",text:"Create an event to save your first draft."}});
      const suggestionsTable=ui.dataTable({caption:"Event suggestions",rows:suggestions,columns:[{key:"date",label:"Date",type:"date",sort:true,value:x=>x.created_at},{key:"idea",label:"Idea",primary:true,value:x=>box(e("strong",x.title),e("p",x.description))},{key:"member",label:"Member",value:x=>people.find(p=>p.id===x.person_id)?.full_name||"Unavailable member"}]});
      const create=button("Create an event",()=>openMemberSheet("Create event",newEvent),"primary");create.dataset.guide="create-event";return box(ui.pageHeader({title:"Events",sub:"Create drafts, manage published events and assign staff.",actions:[create]}),eventTable,...(!staffOptions.length?[section("Event staff",e("p","No active members have the Event staff duty. Open People to give someone that duty first.","muted"),button("Open People",()=>go("People"),"section-link"))]:[]),section("Event suggestions",suggestionsTable));
    }
    return result;
  }
  async function financialReportsView() {
    if(!can("treasurer"))throw Error("Treasurer access required.");
    const [people,events,campaigns]=await Promise.all([
      all("people",{select:"id,full_name,kind",order:"full_name"}),
      all("events",{select:"id,name",order:"name"}),
      all("campaigns",{select:"id,name",order:"name"}),
    ]);
    const choices={
      payments:{label:"Payment register",table:"payments"},
      member:{label:"Individual member contributions",recordLabel:"Member",table:"payments",key:"person_id",options:people.filter(p=>p.kind==="member").map(p=>opt(p.id,p.full_name))},
      event:{label:"Event contributions",recordLabel:"Event",table:"payments",key:"event_id",options:events.map(ev=>opt(ev.id,ev.name))},
      campaign:{label:"Campaign contributions",recordLabel:"Campaign",table:"payments",key:"campaign_id",options:campaigns.map(c=>opt(c.id,c.name))},
      expenses:{label:"Expense report",table:"expenses"},
      ledger:{label:"Foundation ledger",table:"ledger"},
    };
    const preview=e("div","","am-report-preview");let prepared=null,previewVersion=0;const download=button("Download PDF",async()=>{if(!prepared)return;const {reportDownload}=await import("./documents.mjs");await reportDownload(prepared.title,prepared.columns,prepared.data);},"primary");download.disabled=true;
    const reportForm=form("Prepare a report",[
      field("kind","Report type","text",{options:Object.entries(choices).map(([value,data])=>opt(value,data.label))}),
      field("record","Record","text",{options:[opt("","Choose a record")],required:false}),
      field("start","From date (optional)","date",{required:false}),
      field("end","Through date (optional)","date",{required:false}),
    ],async f=>{
      const request=++previewVersion;prepared=null;download.disabled=true;
      const selection=choices[value(f,"kind")], id=value(f,"record");
      if(selection.key&&!selection.options.some(option=>option.value===id))throw Error("Choose the record for this report.");
      const from=value(f,"start"), through=value(f,"end");
      if(from&&through&&from>through)throw Error("Choose a through date on or after the starting date.");
      const timeColumn=selection.table==="payments"?"paid_at":"created_at";
      const query={order:timeColumn+".desc"};
      if(selection.key)query[selection.key]="eq."+id;
      const dateFilters=[from?`${timeColumn}.gte.${from}T00:00:00+03:00`:null,through?`${timeColumn}.lt.${new Date(Date.parse(through)+86400000).toISOString().slice(0,10)}T00:00:00+03:00`:null].filter(Boolean);
      if(dateFilters.length)query.and="("+dateFilters.join(",")+")";
      if(selection.key)query.status="eq.verified";
      const rows=await all(selection.table,query);
      if(request!==previewVersion)return;
      if(rows.length>1000)throw Error("Choose a shorter date range to export 1,000 records or fewer.");
      const name=selection.options?.find(item=>item.value===id)?.label;
      const period=from||through?" · "+(from||"Start")+" to "+(through||"Latest")+" EAT":"";
      const title=selection.label+(name?" · "+name:"")+period;
      const table=selection.table;
      const peopleNames=new Map(people.map(p=>[p.id,p.full_name]));
      const columns=table==="ledger"?[["Entry",1.4],["Amount (TZS)",1.1],["Recorded",1.4],["Ledger ID",2.4]]:
        table==="expenses"?[["Expense",2.4],["Amount (TZS)",1.2],["Status",1.1],["Requested",1.4]]:
        [["Payer",1.7],["Purpose",1.6],["Amount (TZS)",1.1],["Status",1],["Reference",1.4],["Paid",1.4]];
      const data=rows.map(item=>table==="ledger"?[item.kind,money(item.amount_tzs),date(item.created_at),item.id]:
        table==="expenses"?[item.title,money(item.amount_tzs),item.status,date(item.created_at)]:
        [peopleNames.get(item.person_id)||"Unavailable",item.purpose,money(item.amount_tzs),item.status,item.reference,date(item.paid_at)]);
      const previewColumns=table==="ledger"?[{key:"kind",label:"Entry",primary:true,value:x=>x.kind},{key:"amount",label:"Amount",type:"money",value:x=>x.amount_tzs},{key:"date",label:"Recorded",type:"date",value:x=>x.created_at},{key:"id",label:"Ledger ID",value:x=>x.id}]:table==="expenses"?[{key:"title",label:"Expense",primary:true,value:x=>x.title},{key:"amount",label:"Amount",type:"money",value:x=>x.amount_tzs},{key:"status",label:"Status",type:"status",value:x=>x.status,map:{approved:["ok","Approved"],pending:["wait","Pending"],rejected:["bad","Rejected"]}},{key:"date",label:"Requested",type:"date",value:x=>x.created_at}]:[{key:"payer",label:"Payer",primary:true,value:x=>peopleNames.get(x.person_id)||"Unavailable"},{key:"purpose",label:"Purpose",value:x=>x.purpose},{key:"amount",label:"Amount",type:"money",value:x=>x.amount_tzs},{key:"status",label:"Status",type:"status",value:x=>x.status},{key:"reference",label:"Reference",value:x=>x.reference},{key:"date",label:"Paid",type:"date",value:x=>x.paid_at}];
      preview.replaceChildren(e("h2",title),ui.dataTable({caption:title,rows,columns:previewColumns,totals:table==="payments"?{label:"Verified total",column:"amount",where:x=>x.status==="verified"}:table==="ledger"?{label:"Net movement",column:"amount"}:{label:"Total expenses",column:"amount"},empty:{title:"No records match these filters.",text:"Choose another date range or record."}}));
      if(rows.length&&table==="payments"){
        const verified=rows.filter(item=>item.status==="verified");
        data.push(["Verified total",verified.length+" transfers",money(sum(verified)),"","",""]);
      }else if(rows.length&&table==="ledger"){
        data.push(["Net movement",money(sum(rows)),"",""]);
      }
      prepared={title,columns,data};download.disabled=false;
    },"Preview");
    const kind=reportForm.querySelector('[name="kind"]'),record=reportForm.querySelector('[name="record"]');
    function updateRecords(){
      const selected=choices[kind.value];
      const options=selected?.options||[];
      const label=selected?.recordLabel||"Record";
      record.setAttribute("aria-label",label);
      const wrapper=record.parentElement;wrapper.textContent=label;wrapper.append(record);
      record.disabled=!selected?.key;
      record.parentElement.hidden=record.disabled;
      record.required=!record.disabled;
      const placeholder=e("option","Choose "+({Event:"an event",Campaign:"a campaign",Member:"a member"}[label]||"a record"));placeholder.value="";
      record.replaceChildren(placeholder,...options.map(item=>{const option=e("option",item.label);option.value=item.value;return option;}));
    }
    kind.addEventListener("change",updateRecords);updateRecords();reportForm.addEventListener("input",()=>{previewVersion++;prepared=null;download.disabled=true;preview.replaceChildren(e("p","Choose Preview to refresh the report.","muted"));});
    return box(ui.pageHeader({title:"Reports",sub:"Dates use Tanzania time. Contribution reports include only verified transfers. The payment register shows all statuses."}),reportForm,preview,download);
  }

  async function loadEvidence(id,signal,onLink){
    const link=await api.signedUrl("payment-evidence",id+"/evidence");onLink?.(link);
    const response=await fetch(link,{signal,cache:"no-store"});
    if(!response.ok)throw Error("Evidence unavailable.");
    const file=await response.blob();
    const signature=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());
    return {link,file,signature};
  }
  async function openPaymentEvidence(id, title, detail=""){
    const opener=document.activeElement;
    const dialog=e("dialog","","guide-dialog payment-evidence-dialog");
    dialog.setAttribute("aria-label",title);
    const message=e("p","Loading private evidence…","muted");message.setAttribute("role","status");
    const preview=e("div","","receipt-view"),viewport=e("div","","receipt-viewport"),tools=e("div","","receipt-tools");preview.append(tools,viewport);
    const controller=new AbortController();
    let objectUrl;
    const close=e("button","Close","primary");close.type="button";close.addEventListener("click",()=>dialog.close());
    const top=e("div","","receipt-dialog-top");top.append(e("h2",title),close);dialog.append(top,...(detail?[e("p",detail)]:[]),message,preview);
    dialog.addEventListener("close",()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});
    document.body.append(dialog);dialog.showModal();
    try{
      let original;const {file,signature}=await loadEvidence(id,controller.signal,link=>{if(!dialog.open)return;original=href("Open original file",link,"section-link");original.target="_blank";original.rel="noopener noreferrer";original.referrerPolicy="no-referrer";tools.append(original);});
      if(!dialog.open)return;
      objectUrl=URL.createObjectURL(file);
      const download=href("Download receipt",objectUrl,"section-link");
      const suffix={"image/png":"png","image/jpeg":"jpg","image/webp":"webp","application/pdf":"pdf"}[file.type]||(signature==="%PDF-"?"pdf":"bin");
      download.download="amora-payment-receipt."+suffix;tools.append(download);
      if(file.type==="application/pdf"||signature==="%PDF-"){
        message.textContent="This proof is a PDF. Open the original file to view every page.";
        original.textContent="Open PDF in a new tab";
      }else if(["image/png","image/jpeg","image/webp"].includes(file.type)){
        const image=e("img");image.alt="Submitted payment evidence";
        image.addEventListener("load",()=>{message.textContent="";},{once:true});
        image.addEventListener("error",()=>{image.remove();message.textContent="The image could not be previewed. Try opening the original file.";},{once:true});
        const fit=e("button","Fit to screen","section-link"),full=e("button","Full size","section-link");
        fit.type=full.type="button";
        const size=expanded=>{viewport.classList.toggle("receipt-full",expanded);fit.setAttribute("aria-pressed",String(!expanded));full.setAttribute("aria-pressed",String(expanded));viewport.scrollTop=viewport.scrollLeft=0;};
        fit.addEventListener("click",()=>size(false));full.addEventListener("click",()=>size(true));tools.prepend(fit,full);size(false);
        viewport.setAttribute("aria-label","Receipt image");viewport.tabIndex=0;viewport.append(image);image.src=objectUrl;
      }else{
        message.textContent="This file cannot be previewed here. Open the original file to inspect it.";
      }
    }catch{
      if(dialog.open)message.textContent="Could not load the evidence. Close this window and try again. Do not verify a transfer you have not independently confirmed.";
    }
  }

  let treasuryTab="review";
  async function treasurerView(){
    if(!can("treasurer"))throw Error("Treasurer privileges required.");
    const area=page,version=sequence,owner=person.id;
    const load=(areas,table,query={})=>areas.includes(area)?all(table,query):Promise.resolve([]);
    const loadTreasury=()=>Promise.all([load(["Treasurer","Payment queue"],"payment_proofs",{select:proofColumns}),load(["Treasurer","Payment queue","Finance history","Ledger"],"payments"),load(["Treasurer","Ledger"],"ledger"),load(["Treasurer","Expenses"],"expenses"),load(["Payment queue","Finance history","Ledger"],"people",{select:"id,full_name,kind,status"}),["Treasurer","Payment queue"].includes(area)?api.rpc("treasurer_event_parties"):Promise.resolve([])]);
    let [proofs,payments,ledger,expenses,people,parties]=await loadTreasury();
    const current=()=>sequence===version&&person?.id===owner&&can("treasurer");
    const personName=id=>people.find(p=>p.id===id)?.full_name||(id===owner?person.full_name:area==="Treasurer"?"Payer not loaded":"Former or unavailable member");
    const pending=()=>payments.filter(p=>p.status==="pending");
    const submitted=()=>proofs.filter(p=>p.status==="submitted");
    const clarification=()=>proofs.filter(p=>p.status==="clarification");
    const ready=()=>parties.filter(p=>p.stage==="ready");
    const partyFor=p=>parties.find(x=>x.proof_id===p.id);
    const normalizeReference=ref=>String(ref||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
    const duplicateMatches=(p,reference=p.reference||p.suggested_reference)=>{const normalized=normalizeReference(reference);return normalized?[...payments,...submitted(),...clarification()].filter(x=>x.id!==p.id&&normalizeReference(x.reference||x.suggested_reference)===normalized):[];};
    const stats=e("div","","stat-row");
    const jump=tab=>{treasuryTab=tab;return go("Payment queue");};
    function paintStats(overview=false){stats.replaceChildren(ui.statCard({label:"To review",value:submitted().length+(overview?pending().length:0),hint:"awaiting verification",kind:"wait",onClick:overview?()=>jump("review"):undefined}),ui.statCard({label:"Ready to send",value:ready().length,kind:"info",onClick:overview?()=>jump("ready"):undefined}),ui.statCard({label:"Waiting for member",value:clarification().length,kind:"wait",onClick:overview?()=>jump("waiting"):undefined}),...(overview?[ui.statCard({label:"Recorded ledger total",value:sum(ledger),isMoney:true,hint:"Ledger total, not a live bank balance."})]:[]));}
    const paymentColumns=[{key:"date",label:"Date paid",type:"date",sort:true,value:p=>p.paid_at},{key:"payer",label:"Payer",primary:true,value:p=>personName(p.person_id)},{key:"purpose",label:"What for",value:p=>p.purpose},{key:"reference",label:"Reference",value:p=>p.reference||"—"},{key:"amount",label:"Amount",type:"money",sort:true,value:p=>p.amount_tzs},{key:"status",label:"Status",type:"status",value:p=>p.status}];
    const newest=rows=>rows.slice().sort((a,b)=>String(b.paid_at||b.created_at).localeCompare(String(a.paid_at||a.created_at)));
    const exportReport=async(title,columns,records)=>{const {reportDownload}=await import("./documents.mjs");await reportDownload(title,columns,records);};
    const paymentReport=()=>exportReport("Payment register",[["Member / guest",2.5],["Purpose",2],["Amount (TZS)",1.3],["Status",1.2],["Reference",1.6],["Date",1.4]],payments.map(p=>[personName(p.person_id),p.purpose,money(p.amount_tzs),p.status,p.reference,date(p.paid_at)]));
    const memberReport=()=>exportReport("Member contribution summary",[["Member",3],["General giving",1.6],["Events",1.5],["Campaigns",1.5],["Verified total",1.6],["Pending",1.5]],people.filter(p=>p.kind==="member").sort((a,b)=>a.full_name.localeCompare(b.full_name)).map(member=>{const ownPayments=payments.filter(p=>p.person_id===member.id),verified=ownPayments.filter(p=>p.status==="verified");return [member.full_name,money(sum(verified.filter(p=>!p.event_id&&!p.campaign_id))),money(sum(verified.filter(p=>p.event_id))),money(sum(verified.filter(p=>p.campaign_id&&!p.event_id))),money(sum(verified)),money(sum(ownPayments.filter(p=>p.status==="pending")))];}));

    if(area==="Treasurer"){
      paintStats(true);const reviewButton=button("Review payments",()=>jump("review"),"primary"),latest=ui.dataTable({caption:"Latest payments",columns:paymentColumns.filter(c=>c.key!=="reference"),rows:newest(payments).slice(0,10),empty:{title:"No payments yet",text:"Recorded payments will appear here."}});
      reviewButton.hidden=!submitted().length&&!pending().length&&!ready().length;
      observeMemberData(async guard=>{const rows=await loadTreasury();if(!guard())return;[proofs,payments,ledger,expenses,people,parties]=rows;paintStats(true);latest.updateRows(newest(payments).slice(0,10));reviewButton.hidden=!submitted().length&&!pending().length&&!ready().length;});
      return box(ui.pageHeader({eyebrow:"TREASURY",title:"Overview"}),stats,reviewButton,section("Latest payments",latest));
    }
    const dateKey=v=>Number.isFinite(Date.parse(v))?new Date(Date.parse(v)+10800000).toISOString().slice(0,10):"";
    function dateFilter(table,rows,key){const controls=e("div","","am-treasury-filters"),from=e("input"),to=e("input");from.type=to.type="date";for(const [label,input] of [["From date (EAT)",from],["To date (EAT)",to]]){const wrap=e("label",label);wrap.append(input);controls.append(wrap);input.addEventListener("change",()=>table.updateRows(rows.filter(x=>{const day=dateKey(x[key]);return (!from.value||day>=from.value)&&(!to.value||day&&day<=to.value);})));}return controls;}
    if(area==="Finance history"){
      const history=ui.dataTable({id:"treasury-history",caption:"Payment history",columns:paymentColumns,rows:newest(payments),search:{placeholder:"Search name, purpose or reference",fields:["payer","purpose","reference"]},filters:[{key:"status",label:"Status",options:[["all","All statuses"],...["verified","pending","rejected","reversed"].map(v=>[v,v[0].toUpperCase()+v.slice(1)])]},{key:"purpose",label:"What for",options:[["all","All events and purposes"],...[...new Set(payments.map(p=>p.purpose))].filter(Boolean).map(x=>[x,x])]}],totals:{label:"Verified total",column:"amount",where:p=>p.status==="verified"},rowActions:p=>p.status==="verified"?[{label:"Reverse",variant:"danger",run:async()=>{const answer=await ui.confirmDialog({title:"Record a reversal?",danger:true,reasonLabel:"Reason for the audited reversal",confirmLabel:"Record reversal"});if(answer.confirmed)await action("reverse_verified_payment",{p_id:p.id,p_reason:answer.reason},"Reversal recorded.");}}]:[]});
      return box(ui.pageHeader({title:"Payment history"}),dateFilter(history,newest(payments),"paid_at"),history,button("Download full payment register PDF",paymentReport,"section-link"),button("Download member contribution PDF",memberReport,"section-link"));
    }
    if(area==="Ledger"){
      const contributions=await all("contributions",{select:"id,payment_id,person_id"});const names=new Map(contributions.map(c=>[c.id,personName(c.person_id)]));
      const table=ui.dataTable({caption:"Ledger",rows:ledger,columns:[{key:"date",label:"Date",type:"date",sort:true,value:l=>l.created_at},{key:"kind",label:"Entry",primary:true,value:l=>l.kind},{key:"amount",label:"Amount",type:"money",sort:true,value:l=>l.amount_tzs},{key:"id",label:"ID",value:l=>{const n=e("span",String(l.id).slice(-8));n.title=l.id;return n;}}],search:{placeholder:"Search ledger",fields:["kind","id"]},filters:[{key:"kind",label:"Entry type",options:[["all","All entries"],...[...new Set(ledger.map(l=>l.kind))].map(x=>[x,x])]}],totals:{label:"Net movement",column:"amount"}});
      return box(ui.pageHeader({title:"Ledger"}),ui.statCard({label:"Recorded ledger total",value:sum(ledger),isMoney:true,hint:"Ledger total, not a live bank balance."}),dateFilter(table,ledger,"created_at"),table,button("Download ledger PDF",()=>exportReport("Ledger report",[["Member / guest",2.5],["Entry type",1.4],["Amount (TZS)",1.4],["Date",1.6],["Entry reference",2]],ledger.map(l=>[l.contribution_id?names.get(l.contribution_id)||"Unavailable member":"Foundation expense",l.kind,money(l.amount_tzs),date(l.created_at),l.id])),"section-link"),button("Download payment register PDF",paymentReport,"section-link"),button("Download member contribution PDF",memberReport,"section-link"));
    }
    if(area==="Expenses"){
    const expenseForm=form("Record an expense",[field("amount","Expense amount (TZS)","number",{min:"1",max:"1000000000",step:"1"}),field("title","Description (optional)","text",{maxLength:180,required:false})],f=>action("propose_expense",{p_title:value(f,"title")||"Foundation expense",p_amount:amount(f)},"Expense sent for approval."),"Send for approval");
      const propose=button("Propose an expense",()=>openMemberSheet("Propose an expense",expenseForm),"primary");
      return box(ui.pageHeader({title:"Expenses",actions:[propose]}),ui.statCard({label:"Approved expense total",value:sum(expenses.filter(x=>x.status==="approved")),isMoney:true,hint:"Only approved expenses count toward spending."}),ui.dataTable({caption:"Expenses",rows:expenses,columns:[{key:"date",label:"Date",type:"date",sort:true,value:x=>x.created_at},{key:"title",label:"Title",primary:true,value:x=>x.title},{key:"amount",label:"Amount",type:"money",sort:true,value:x=>x.amount_tzs},{key:"status",label:"Status",type:"status",value:x=>x.status,map:{approved:["ok","Approved"],pending:["wait","Pending"],rejected:["bad","Rejected"]}}]}));
    }
    if(area!=="Payment queue")throw Error("Unknown treasury section");
    paintStats();
    const tabsHost=e("div"),listHost=e("div","","am-treasury-list"),detail=e("div","","am-treasury-detail"),panes=e("div","","am-treasury-panes");panes.append(listHost,detail);
    const content=box(ui.pageHeader({eyebrow:"TREASURY",title:"Payment verification",sub:"Check receipts and send tickets after approval."}),stats,tabsHost,panes);
    const groups=()=>[{key:"review",label:"To review",rows:submitted()},{key:"ready",label:"Ready to send",rows:ready()},{key:"waiting",label:"Waiting for member",rows:clarification()},...(pending().length?[{key:"earlier",label:"Earlier submissions",rows:pending()}]:[])];
    if(!groups().some(g=>g.key===treasuryTab))treasuryTab="review";
    if(treasuryTab==="review"&&!submitted().length&&ready().length)treasuryTab="ready";
    let selected=null,activePanel=detail,previewStop=()=>{},queueSheet=null,operationVersion=0,nextTimer=null;
    cleanups.push(()=>{previewStop();operationVersion++;if(nextTimer!==null)clearTimeout(nextTimer);});
    function queueEmpty(){return ui.emptyState({title:treasuryTab==="ready"?"No tickets waiting":treasuryTab==="waiting"?"No member replies waiting":treasuryTab==="earlier"?"No earlier submissions":"Nothing to review",text:treasuryTab==="ready"?"Approved event payments appear here until you send the tickets.":"New payment receipts will appear here."});}
    const rowsFor=()=>groups().find(g=>g.key===treasuryTab)?.rows||[];
    const keyOf=x=>treasuryTab==="ready"?x.proof_id:x.id;
    const labelOf=x=>personName(treasuryTab==="ready"?x.sponsor_id:x.person_id);
    function drawList(){
      tabsHost.replaceChildren(ui.tabs(groups().map(g=>({key:g.key,label:g.label,count:g.rows.length})),treasuryTab,key=>{if(busy){drawList();return;}operationVersion++;if(nextTimer!==null)clearTimeout(nextTimer);nextTimer=null;treasuryTab=key;selected=null;previewStop();drawList();detail.replaceChildren(queueEmpty());}));
      listHost.replaceChildren();const rows=rowsFor();if(!rows.length){listHost.append(queueEmpty());return;}
      listHost.append(e("h2",treasuryTab==="ready"?"Tickets ready to send":"Receipts"));
      const buttons=rows.map(x=>{const id=keyOf(x),mine=(treasuryTab==="ready"?x.sponsor_id:x.person_id)===owner,party=treasuryTab==="ready"?x:partyFor(x);const item=button("",()=>select(x,true),"treasury-receipt-row proof-review-card am-queue-item");item.dataset.queueId=id;item.setAttribute("aria-pressed",String(selected===id));item.append(e("strong",labelOf(x)),e("span",x.purpose||x.event_name||"Payment"),...(treasuryTab==="earlier"?[e("span",x.reference||"")]:[]),...(party?[ui.moneyNode(party.expected_total),ui.statusBadge("info","Event booking")]:x.amount_tzs!=null?[ui.moneyNode(x.amount_tzs)]:x.suggested_amount_tzs?[ui.moneyNode(x.suggested_amount_tzs),e("small","Unverified")]:[]),e("small",date(x.created_at||x.paid_at)),...(mine?[ui.statusBadge("neutral","Yours"),e("small","Needs another treasurer")]:[]),...(duplicateMatches(x).length?[ui.statusBadge("bad","Possible duplicate")]:[]));return item;});
      buttons.forEach((b,i)=>b.addEventListener("keydown",ev=>{if(ev.key!=="ArrowDown"&&ev.key!=="ArrowUp")return;ev.preventDefault();buttons[(i+(ev.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length].focus();}));listHost.append(...buttons);
    }
    function booking(group){const n=section("Booking",e("p",group.seats+" ticket(s)"),ui.moneyNode(group.expected_total,{big:true}));if(group.includes_member)n.append(e("p","Member: "+personName(group.sponsor_id)));else n.append(e("p","Member already has a ticket"));for(const name of group.guest_names||[])n.append(e("p","Guest: "+name));return n;}
    const ownNotice=()=>e("p","You can’t approve your own payment. Another treasurer must review it.","am-treasury-own");
    async function reload(){try{const data=await loadTreasury();if(!current())return;[proofs,payments,ledger,expenses,people,parties]=data;paintStats();drawList();}catch(err){report("Could not refresh payment records. "+(err?.message||""),true);}}
    function nextPayment(){if(nextTimer!==null)clearTimeout(nextTimer);nextTimer=null;if(queueSheet?.open)queueSheet.close();treasuryTab="review";selected=null;drawList();detail.replaceChildren(ui.emptyState({title:submitted().length?"Select a receipt":"All caught up",text:submitted().length?"Choose the next payment to review.":"No payments are waiting for you."}));if(submitted().length&&current())select(submitted()[0],true);}
    function showApproved(panel,p,group){previewStop();panel.replaceChildren();const payer=personName(group?.sponsor_id||p.person_id);if(group)panel.append(booking(group));panel.append(statusArt("completion-check"),e("h2","Approved"),e("p",group?payer+"’s payment is verified. Send the "+group.seats+" ticket(s) now.":"A receipt was issued to "+payer+"."));
      if((group?.sponsor_id||p.person_id)===owner){panel.append(ownNotice());return;}
      if(!group){panel.append(button("Next payment",nextPayment,"primary"));return;}
      const progress=ui.stepper(["Payment sent","Approved","Tickets sent"],2),error=e("p","","form-feedback");error.setAttribute("role","alert");error.hidden=true;
      const send=button("Send ticket",async()=>{error.hidden=true;send.textContent="Sending…";try{const done=await api.rpc("send_member_event_tickets",{p_id:group.proof_id});if(!current())return;progress.replaceWith(ui.stepper(["Payment sent","Approved","Tickets sent"],3));const message=done.already_sent?"Tickets were already sent.":done.count+" ticket(s) sent to the member’s My tickets.";send.remove();panel.append(e("p",done.already_sent?message:"Sent. "+done.count+" ticket(s) delivered to "+payer+"."),button("Next payment",nextPayment,"primary"));report(message);await reload();if(current()&&typeof document.visibilityState==="string"){const stamp=operationVersion;nextTimer=setTimeout(()=>{if(current()&&stamp===operationVersion&&panel.isConnected)nextPayment();},1500);}}catch(err){error.textContent=err?.message||"The operation failed.";error.hidden=false;send.textContent="Try again";}},"primary");
      send.setAttribute("aria-label","Send "+group.seats+" ticket(s) to "+payer);panel.append(progress,error,send);send.focus();
    }
    function receipt(panel,p){previewStop();const region=section("Receipt"),message=e("p","Loading private evidence…","muted"),preview=e("div","","am-inline-receipt");message.setAttribute("role","status");region.append(message,preview,button("View receipt",()=>openPaymentEvidence(p.id,"Payment receipt",p.purpose),"section-link"));panel.append(region);
      if(typeof document.visibilityState!=="string"){message.textContent="Private receipt preview available in browser.";return;}const controller=new AbortController();let url;previewStop=()=>{controller.abort();if(url)URL.revokeObjectURL(url);};
      void loadEvidence(p.id,controller.signal).then(({link,file,signature})=>{if(controller.signal.aborted||!current())return;url=URL.createObjectURL(file);const download=href("Download receipt",url,"section-link");download.download="amora-payment-receipt."+({"image/png":"png","image/jpeg":"jpg","image/webp":"webp","application/pdf":"pdf"}[file.type]||(signature==="%PDF-"?"pdf":"bin"));region.append(download);if(file.type==="application/pdf"||signature==="%PDF-"){const original=href("Open PDF in a new tab",link,"section-link");original.target="_blank";original.rel="noopener noreferrer";original.referrerPolicy="no-referrer";preview.append(original);message.textContent="This proof is a PDF. Open the original file to view every page.";}else if(["image/png","image/jpeg","image/webp"].includes(file.type)){const image=e("img");image.alt="Submitted payment evidence";image.src=url;const open=button("",()=>openPaymentEvidence(p.id,"Payment receipt",p.purpose),"am-receipt-image-button");open.setAttribute("aria-label","View receipt full size");open.append(image);preview.append(open);message.textContent="";image.addEventListener("error",()=>{open.remove();message.textContent="The image could not be previewed. Try opening the original file.";});}else message.textContent="This file cannot be previewed here. Open the original file to inspect it.";}).catch(()=>{if(!controller.signal.aborted)message.textContent="Could not load the evidence. Close this window and try again. Do not verify a transfer you have not independently confirmed.";});
    }
    function confirmation(){const label=e("label","","am-transfer-check"),input=e("input");input.type="checkbox";label.append(input,e("span","I checked this payment in the M-Pesa records."));return {label,input};}
    function responseForm(p,status,legacy=false){const denial=status==="rejected",label=denial?"Why are you denying this?":"What do you need to know?";const response=form(denial?"Deny payment":"Ask a question",[field("reason",label,"textarea",{maxLength:1000})],async f=>{const reason=value(f,"reason");if(!reason)throw Error("Enter a short reason.");if(legacy){await action("reject_payment",{p_id:p.id,p_reason:reason},"Payment rejected.");return;}await api.rpc("respond_payment_proof",{p_id:p.id,p_status:status,p_reason:reason});if(!current())return;const message=denial?"Payment denied. Member notified.":"Member notified.";report(message);await reload();nextPayment();},denial?"Send denial":"Send question");const input=response.elements.namedItem("reason"),counter=e("small","0 / 1000","am-reason-counter");counter.setAttribute("aria-live","polite");input.parentElement.append(counter);input.addEventListener("input",()=>counter.textContent=input.value.length+" / 1000");return response;}
    function select(p,openMobile=false){
      previewStop();operationVersion++;if(nextTimer!==null)clearTimeout(nextTimer);nextTimer=null;selected=keyOf(p);drawList();let panel=detail;const mobile=openMobile&&!window.matchMedia?.("(min-width:1024px)").matches;
      if(mobile){
        panel=e("div","","am-treasury-detail");queueSheet=openMemberSheet("Payment review",panel);queueSheet.classList.add("am-treasury-sheet");
        const sheet=queueSheet,id=keyOf(p),back=sheet.querySelector(".am-ui-dialog-head")?.querySelector("button");
        if(back){back.textContent="← Back";back.setAttribute("aria-label","Back to payment list");}
        sheet.addEventListener("close",()=>{
          if(queueSheet!==sheet)return;
          queueSheet=null;previewStop();if(nextTimer!==null)clearTimeout(nextTimer);nextTimer=null;
          if(current()){
            const row=[...listHost.querySelectorAll(".am-queue-item")].find(item=>item.dataset.queueId===id);
            (row||tabsHost.querySelector('[aria-selected="true"]'))?.focus({preventScroll:true});
          }
        },{once:true});
      }activePanel=panel;panel.replaceChildren();panel.append(e("h2",labelOf(p)),e("p",p.purpose||p.event_name),e("p","Sent "+date(p.created_at||p.paid_at),"muted"));
      if(treasuryTab==="ready"){showApproved(panel,p,p);return;}
      const mine=p.person_id===owner,legacy=treasuryTab==="earlier",party=partyFor(p);
      if(party)panel.append(booking(party));if(legacy){panel.append(e("p",money(p.amount_tzs)+" · "+p.reference),button("View payment proof",()=>openPaymentEvidence(p.id,"Payment proof",p.purpose),"section-link"));}else receipt(panel,p);
      if(mine){panel.append(ownNotice());return;}
      const {label,input}=confirmation();
      if(legacy){const verify=button("Verify transfer",async()=>{if(input.checked)await action("verify_payment",{p_id:p.id},"Payment verified.");},"primary");verify.disabled=true;input.addEventListener("change",()=>verify.disabled=!input.checked);panel.append(label,verify,disclosure("Reject",responseForm(p,"rejected",true)));return;}
      if(p.review_reason)panel.append(e("p","Your earlier question: "+p.review_reason,"notice"));if(p.member_reply)panel.append(e("p","Member reply: "+p.member_reply,"notice"));
      const verification=form("Check in M-Pesa",[field("amount","Amount received (TZS)","number",{min:"1",max:"1000000000",step:"1",value:party?.expected_total??p.suggested_amount_tzs??""}),field("reference","M-Pesa reference","text",{value:p.suggested_reference||"",maxLength:100}),field("paid_date","Date (EAT)","date",{value:p.suggested_date||""}),field("paid_time","Time (EAT)","time")],async f=>{
        if(!input.checked)throw Error("Tick the box to continue.");if(p.status==="clarification"&&!p.member_reply)throw Error("Wait for the member’s reply before approving.");
        const paid=new Date(value(f,"paid_date")+"T"+value(f,"paid_time")+"+03:00"),received=amount(f);if(Number.isNaN(paid.getTime()))throw Error("Use the time from the actual M-Pesa transfer.");if(!value(f,"reference")||value(f,"reference").length>100)throw Error("Enter the reference.");
        if(party&&received!==Number(party.expected_total))throw Error("The amount must match the event booking total. Do not credit it to a different event.");
        await api.rpc("review_payment_proof",{p_id:p.id,p_amount:received,p_reference:value(f,"reference"),p_paid_at:paid.toISOString()});if(!current())return;report(party?"Payment approved. Use Send ticket to issue the passes.":"Payment approved.");showApproved(panel,p,party);await reload();
      },"Approve");
      verification.classList.add("am-mpesa-check");const approve=verification.querySelector('button[type="submit"]'),feedback=verification.querySelector(".form-feedback"),amountField=verification.elements.namedItem("amount"),reference=verification.elements.namedItem("reference"),day=verification.elements.namedItem("paid_date"),time=verification.elements.namedItem("paid_time");
      if(party){amountField.readOnly=true;amountField.parentElement.append(e("small","Must match the booking total."));}time.parentElement.append(e("small","The time on the M-Pesa message."));
      const duplicates=e("div","","am-duplicate-warning");function paintDuplicates(){const matches=duplicateMatches(p,reference.value);duplicates.replaceChildren();duplicates.hidden=!matches.length;if(matches.length){duplicates.append(e("strong","This reference matches "+matches.length+" other submission(s)."),disclosure("Possible duplicate",box(...matches.map(x=>e("p",[personName(x.person_id),x.purpose,x.status,x.reference||x.suggested_reference,date(x.paid_at||x.created_at)].join(" · "))))));}}
      verification.insertBefore(e("p","Find this payment in the AMORA M-Pesa records. Then check the details below."),verification.children[1]);verification.insertBefore(duplicates,verification.children[2]);if(!p.reference&&!p.suggested_reference)verification.insertBefore(e("p","Check the original receipt for the M-Pesa reference.","muted"),feedback);
      const hint=e("p","","muted");verification.insertBefore(label,feedback);verification.insertBefore(hint,approve);
      const gate=()=>{const message=approvalMissing({checked:input.checked,time:time.value,amount:amountField.value,reference:reference.value,date:day.value,waiting:p.status==="clarification"&&!p.member_reply});approve.disabled=!!message;hint.textContent=message;};
      for(const field of [input,amountField,reference,day,time])field.addEventListener("input",()=>{gate();paintDuplicates();});input.addEventListener("change",gate);gate();paintDuplicates();verification.refreshSubmitState=gate;verification.workingLabel="Approving…";const bar=e("div","","am-treasury-action-bar"),question=disclosure(p.status==="clarification"?"Ask another question":"Ask a question",responseForm(p,"clarification")),deny=disclosure("Deny",responseForm(p,"rejected"));const revealDecision=(target,other)=>{other.open=false;target.open=true;target.scrollIntoView({block:"nearest",behavior:motionBehavior()});target.querySelector("textarea")?.focus();};const secondary=e("div","","am-treasury-secondary-actions");secondary.append(button(p.status==="clarification"?"Ask another question":"Ask a question",()=>revealDecision(question,deny),"section-link"),button("Deny",()=>revealDecision(deny,question),"section-link danger-action"));bar.append(hint,approve,secondary);verification.append(bar);panel.append(verification,question,deny);
    }
    drawList();detail.append(queueEmpty());
    if(window.matchMedia?.("(min-width:1024px)").matches&&rowsFor().length)select(rowsFor()[0]);
    observeMemberData(async guard=>{const data=await loadTreasury();if(!guard())return;const before=JSON.stringify([proofs,payments,ledger,expenses,people,parties]);if(before===JSON.stringify(data))return;[proofs,payments,ledger,expenses,people,parties]=data;paintStats();drawList();if(selected&&!rowsFor().some(x=>keyOf(x)===selected)&&!queueSheet?.open){selected=null;previewStop();detail.replaceChildren(ui.emptyState({title:"Payment status changed",text:"Select a current receipt to continue."}));}});
    return content;
  }
  function scanLabel(result) {
    return ({eligible:"Valid ticket",admitted:"Admission confirmed",checked_in:"Admission confirmed",
      already_used:"Already admitted",invalid:"Invalid ticket",wrong_event:"Ticket for another event",
      revoked:"Ticket revoked",unpaid:"Payment is unverified",forbidden:"Event access is restricted",event_unavailable:"Event is unavailable",account_unavailable:"Attendee account is unavailable",payment_invalid:"Payment is unverified"})[result]
      ||"Ticket could not be checked";
  }

  function attendancePanel(eventId, expanded=false, compact=false){
    const privateHistory=admin();
    const count=e("strong","…","admitted-total");
    const status=e("p","Loading attendance…","muted");
    const search=e("input");search.type="search";search.placeholder=privateHistory?"Find attendee, ticket, staff or result":"Find a scan by time or result";
    search.setAttribute("aria-label","Search recent scans");
    const history=e("div","","stack");
    const stats=e("dl","","attendance-stat-list");
    const detail=disclosure("Recent scans and exceptions",box(stats,search,history));
    detail.open=expanded;
    const issued=e("strong","…");const counters=e("div","","attendance-stat-list am-staff-counters");const metric=(label,n)=>{const tile=e("div");tile.append(e("span",label),n);return tile;};counters.append(metric("Admitted",count),metric("Tickets issued",issued));const panel=compact?e("section","","am-staff-attendance"):section("Confirmed admissions",count,status,detail);if(compact)panel.append(counters,status);panel.classList.add("attendance-panel");status.setAttribute("role","status");search.classList.add("attendance-search");history.classList.add("attendance-history");
    let recent=[],generation=0;
    function filtered(){
      const query=search.value.trim().toLowerCase();
      return recent.filter(item=>[item.attendee,item.staff,item.ticket_id,date(item.scanned_at),scanLabel(item.result)]
        .join(" ").toLowerCase().includes(query));
    }
    function paint(){
      history.replaceChildren(...list(filtered(),"No matching scans.",item=>row(
        scanLabel(item.result)+(privateHistory?" · "+(item.attendee||"Unknown ticket"):""),
        [date(item.scanned_at)+" EAT",item.staff,item.ticket_id].filter(Boolean).join(" · ")
      )));
    }
    search.addEventListener("input",paint);
    const download=button("Download scan report PDF",async()=>{
      const columns=privateHistory?[["Time",2],["Attendee",2],["Result",2],["Staff",2]]:[["Time",2],["Result",2]];
      const rows=filtered().map(item=>privateHistory?[date(item.scanned_at),item.attendee||"—",scanLabel(item.result),item.staff||"—"]:[date(item.scanned_at),scanLabel(item.result)]);
      if(!rows.length)throw Error("No scans match this search.");
      const {reportDownload}=await import("./documents.mjs");
      await reportDownload("Recent event scans · EAT",columns,rows);
    },"section-link");
    detail.append(download);
    async function refresh(){
      const request=++generation;
      try{
        const data=await api.rpc("event_attendance",{p_event:eventId});
        if(request!==generation)return;
        count.textContent=String(data.admitted);issued.textContent=String(data.issued);
        recent=data.recent;
        status.textContent=data.issued+" tickets issued · "+data.valid+" ready to enter · "+(data.issued?Math.round(100*data.admitted/data.issued):0)+"% admitted";
        stats.replaceChildren(...[["Revoked tickets",data.revoked],["Repeat attempts",data.duplicates],["Other declined scans",data.invalid]].map(([title,n])=>{const metric=e("div");metric.append(e("dt",title),e("dd",String(n)));return metric;}));
        paint();
      }catch{
        if(request!==generation)return;
        count.textContent="—";issued.textContent="—";status.textContent="Attendance unavailable. Check your connection and refresh.";
        stats.replaceChildren();recent=[];history.replaceChildren();
      }
    }
    if(!compact)panel.append(button("Refresh attendance",refresh,"section-link"));
    const stopRefresh=typeof document.visibilityState==="string"?startLiveRefresh(async()=>{if(panel.isConnected)await refresh();}):()=>{};
    const dispose=()=>{generation++;stopRefresh();};
    void refresh();
    return {panel,refresh,dispose};
  }

  function showAttendance(id,name){
    const opener=document.activeElement;const dialog=e("dialog","","guide-dialog attendance-dialog");
    dialog.setAttribute("aria-label","Attendance for "+name);
    const dashboard=attendancePanel(id,true);
    const header=e("header","","attendance-dialog-head");header.append(e("h2",name),button("Close",()=>dialog.close(),"section-link"));dialog.append(header,dashboard.panel);
    dialog.addEventListener("close",()=>{dashboard.dispose();dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
    cleanups.push(()=>dialog.close());
    document.body.append(dialog);dialog.showModal();
  }

  async function staffView(){
    if(!can("staff"))throw Error("Event staff privileges required.");
    const [assignments,events]=await Promise.all([all("event_staff_assignments",{select:"event_id",user_id:"eq."+user.id}),all("events",{select:"id,name",status:"eq.published"})]);
    const assigned=events.filter(ev=>assignments.some(a=>a.event_id===ev.id));
    if(!assigned.length)return box(ui.pageHeader({title:"Event admission"}),ui.emptyState({title:"No assigned events",text:"Ask an administrator to assign you to a published event."}));
    const root=e("div","","am-staff-view"),result=e("div","","am-staff-result"),sessionPanel=e("div","","am-staff-session"),eventTitle=e("h1","","am-staff-event-title");
    result.setAttribute("role","status");result.hidden=true;
    let dashboard,resetTimer=null,disposed=false,resumeAfterAdmission=false;const gate=createAdmissionGate();
    function clearCheck(){gate.clear();if(resetTimer!==null)clearTimeout(resetTimer);resetTimer=null;result.replaceChildren();delete result.dataset.verdict;result.hidden=true;}
    function verdict(record){
      const state=record?.result;
      result.dataset.verdict=state==="eligible"?"eligible":["admitted","checked_in"].includes(state)?"valid":state==="wrong_event"?"review":"declined";
      const iconName=state==="eligible"?"Status info":["admitted","checked_in"].includes(state)?"Status ok":state==="wrong_event"?"Status wait":"Status bad";
      result.hidden=false;result.replaceChildren(navIcon(iconName),e("h2",state==="wrong_event"?"Wrong event":scanLabel(state)),e("p",record?.attendee||"","am-staff-attendee"),e("p",record?.event_name||""));
      if(state==="wrong_event")result.append(e("p",scanLabel(state)));
    }
    async function verify(event,token){
      clearCheck();const generation=gate.begin();
      if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token))throw Error("Invalid ticket identifier.");
      const stillCurrent=()=>!disposed&&gate.current(generation)&&eventSelect.value===event&&tokenInput.value.trim()===token;
      async function check(admit){
        if(!stillCurrent()||(admit&&!gate.take(generation)))return;
        result.hidden=false;result.replaceChildren(e("p","Checking admission…"));
        try{
          const [record]=await api.rpc("staff_scan",{p_token:token,p_event:event,p_admit:admit});
          if(!stillCurrent())return;
          if(!admit)gate.accept(generation,record?.result);verdict(record);void dashboard.refresh();
          if(admit&&["admitted","checked_in"].includes(record?.result)){
            const restart=resumeAfterAdmission,restartGeneration=cameraAttempt;resumeAfterAdmission=false;
            if(typeof document.visibilityState==="string")resetTimer=setTimeout(()=>{if(!stillCurrent())return;clearCheck();tokenInput.value="";if(restart&&cameraAttempt===restartGeneration&&!document.hidden)void startCamera();},2000);
          }
          return record;
        }catch{
          if(stillCurrent()){result.hidden=false;result.dataset.verdict="review";result.replaceChildren(navIcon("Status wait"),e("h2","Admission unconfirmed"),e("p","Check your connection and verify the ticket again before allowing entry."),button("Try again",()=>verify(event,token),"section-link"));}
        }
      }
      const record=await check(false);
      if(record?.result==="eligible"&&stillCurrent()){const admit=button("Admit",()=>check(true),"primary am-admit");result.append(e("p","Check the name, then admit."),admit);}
    }
    const scanner=form("Verify event ticket",[field("event","Event","text",{options:assigned.map(ev=>opt(ev.id,ev.name))}),field("token","QR ticket identifier","text",{maxLength:36})],async f=>{stop();resumeAfterAdmission=false;await verify(value(f,"event"),value(f,"token"));},"Verify ticket");
    scanner.classList.add("am-staff-form");const eventSelect=scanner.elements.namedItem("event"),tokenInput=scanner.elements.namedItem("token");
    const eventLabel=eventSelect.parentElement,tokenLabel=tokenInput.parentElement,submit=scanner.querySelector('button[type="submit"]'),feedback=scanner.querySelector(".form-feedback");
    eventSelect.setAttribute("aria-label","Event");
    if(assigned.length===1)eventLabel.hidden=true;
    const manual=disclosure("Enter a code by hand",box(tokenLabel,feedback,submit),"am-staff-manual");
    scanner.append(manual);
    function selectEvent(){
      clearCheck();dashboard?.dispose();const selected=assigned.find(ev=>ev.id===eventSelect.value);
      eventTitle.textContent=selected?.name||"Event admission";dashboard=attendancePanel(eventSelect.value,false,true);
      sessionPanel.replaceChildren(dashboard.panel,button("Attendance",()=>showAttendance(eventSelect.value,selected?.name||"Event"),"section-link"));
    }
    tokenInput.addEventListener("input",()=>{clearCheck();resumeAfterAdmission=false;});
    selectEvent();cleanups.push(()=>{disposed=true;clearCheck();dashboard.dispose();});
    const camera=e("section","","scanner-stage"),cameraStatus=e("p","Choose an event, then scan its ticket.","muted");cameraStatus.setAttribute("role","status");
    const frame=e("div","","scanner-frame");frame.append(navIcon("Event staff"),e("span","Position the QR inside the frame"));camera.append(frame,cameraStatus);
    let stream=null,running=false,timer=0,video=null,cameraAttempt=0;
    const stop=()=>{cameraAttempt++;running=false;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;video?.remove();video=null;cameraStatus.textContent="Camera stopped. Enter a ticket code or start again.";};
    cleanups.push(stop);
    const loadDecoder=()=>new Promise((resolve,reject)=>{if(typeof window.jsQR==="function"){resolve(window.jsQR);return;}const script=e("script");script.src="/assets/jsqr.js";script.onload=()=>typeof window.jsQR==="function"?resolve(window.jsQR):reject(Error("QR decoder unavailable"));script.onerror=()=>reject(Error("QR decoder unavailable"));document.head.append(script);});
    const accept=async raw=>{clearCheck();const code=String(raw||"").trim();if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code)){cameraStatus.textContent="Not an AMORA ticket. Try a different QR.";return false;}const wasRunning=running;stop();resumeAfterAdmission=wasRunning;tokenInput.value=code;cameraStatus.textContent="Ticket detected. Checking admission…";if(busy){manual.open=true;cameraStatus.textContent="Ticket detected. Press Verify ticket to check admission.";return true;}busy=true;try{await verify(eventSelect.value,code);cameraStatus.textContent="Ticket checked. Review the result below.";}catch(error){report(error.message,true);}finally{busy=false;}return true;};
    const decode=async(source)=>{const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;if(!w||!h)return null;const c=e("canvas");const scale=Math.min(1,720/Math.max(w,h));c.width=Math.round(w*scale);c.height=Math.round(h*scale);const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(source,0,0,c.width,c.height);const decoder=await loadDecoder();return decoder(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"attemptBoth"})?.data;};
    async function startCamera(){if(running||disposed)return;clearCheck();tokenInput.value="";if(!navigator.mediaDevices?.getUserMedia){cameraStatus.textContent="Camera is unavailable in this browser. Upload a QR image or enter its code.";return;}running=true;const generation=++cameraAttempt;try{await loadDecoder();if(generation!==cameraAttempt)return;const opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});if(generation!==cameraAttempt){opened.getTracks().forEach(track=>track.stop());return;}stream=opened;if(!running||!camera.isConnected){stop();return;}video=e("video");video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=stream;frame.prepend(video);await video.play();if(generation!==cameraAttempt)return;cameraStatus.textContent="Scanning…";const tick=async()=>{if(!running)return;try{const raw=await decode(video);if(generation!==cameraAttempt)return;if(running&&raw&&await accept(raw))return;}catch{}if(running&&generation===cameraAttempt)timer=setTimeout(tick,250);};void tick();}catch{if(generation!==cameraAttempt)return;stop();cameraStatus.textContent="Camera could not start. Allow camera access, upload a QR image or enter the code.";}}
    const startButton=button("Start camera",startCamera,"primary"),stopButton=button("Stop camera",()=>{resumeAfterAdmission=false;stop();},"section-link");camera.append(startButton,stopButton);
    const upload=e("input");upload.type="file";upload.accept="image/*";const label=e("label","Scan a saved QR image","am-staff-upload");label.append(upload);camera.append(label);
    upload.addEventListener("change",async()=>{const file=upload.files?.[0];if(!file)return;clearCheck();resumeAfterAdmission=false;if(file.size>8*1024*1024){cameraStatus.textContent="Choose an image smaller than 8 MB.";return;}stop();const generation=cameraAttempt;upload.value="";const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const raw=await decode(image);if(generation===cameraAttempt&&!await accept(raw))cameraStatus.textContent="No valid ticket detected. Try a clearer image.";}catch{if(generation===cameraAttempt)cameraStatus.textContent="Image could not be scanned. Enter the ticket code instead.";}finally{URL.revokeObjectURL(url);}});
    eventSelect.addEventListener("change",()=>{stop();resumeAfterAdmission=false;tokenInput.value="";upload.value="";cameraStatus.textContent="Event changed. Scan a ticket for the selected event.";selectEvent();});
    scanner.insertBefore(sessionPanel,manual);scanner.insertBefore(camera,manual);scanner.insertBefore(result,manual);root.append(eventTitle,scanner);return root;
  }
  let galleryEvent="";
  function openEventGallery(eventId){
    galleryEvent=eventId;
    return go("Manage gallery");
  }
  async function galleryAdminView(){
    if(!admin()||await api.rpc("can_manage_gallery")!==true)return box(workspaceHeading("Gallery management","Your session is not authorized to manage photographs."),section("Access restricted",e("p","Sign in with an authorized administrator account."),button("Account security",()=>go("Account"),"section-link"),button("Return to overview",()=>go("Admin"),"section-link")));
    const [albums,photos,events]=await Promise.all([all("gallery_albums"),all("gallery_photos"),all("events",{select:"id,name"})]);
    const content=box();
    const metrics=e("div","","stat-row");
    for(const [label,count] of [["Published albums",albums.filter(a=>a.published).length],["Draft albums",albums.filter(a=>!a.published).length],["Approved photos",photos.filter(p=>p.approved).length],["Unapproved photos",photos.filter(p=>!p.approved).length]]){metrics.append(ui.statCard({label,value:count}));}
    content.append(metrics);
    const collection=e("div","","am-admin-album-grid"),filters=section("Find an album");
    const search=e("input");search.type="search";search.placeholder="Album title";const searchLabel=e("label","Search albums");searchLabel.append(search);
    const eventFilter=e("select"),eventLabel=e("label","Linked event");eventLabel.append(eventFilter);
    for(const entry of [opt("","All events"),opt("unlinked","No linked event"),...events.map(ev=>opt(ev.id,ev.name))]){const option=e("option",entry.label);option.value=entry.value;eventFilter.append(option);}
    const count=e("p","","muted");count.setAttribute("aria-live","polite");filters.append(searchLabel,eventLabel,count);
    const albumCards=[];
    const applyFilters=()=>{let visible=0;for(const [album,node] of albumCards){const eventMatches=!eventFilter.value||(eventFilter.value==="unlinked"?!album.event_id:album.event_id===eventFilter.value);node.hidden=!(eventMatches&&String(album.title).toLowerCase().includes(search.value.trim().toLowerCase()));if(!node.hidden)visible++;}count.textContent=visible+" of "+albums.length+" albums";};
    search.addEventListener("input",applyFilters);eventFilter.addEventListener("change",applyFilters);
    const createAlbum=form("Create album",[field("title","Album title","text",{maxLength:100}),field("description","Description","textarea",{required:false,maxLength:1500}),field("category","Category","text",{options:[opt("event","Event"),opt("charity","Charity"),opt("memory","Foundation memories")]}),field("date","Photo date","date"),field("event","Linked event","text",{required:false,options:[opt("","None"),...events.map(ev=>opt(ev.id,ev.name))]})],async f=>{
      await api.insert("gallery_albums",{title:value(f,"title"),description:value(f,"description"),category:value(f,"category"),photo_date:value(f,"date"),event_id:value(f,"event")||null,published:false});report("Album draft created.");await render();
    },"Create album");
    if(events.some(ev=>ev.id===galleryEvent)){
      eventFilter.value=galleryEvent;
      createAlbum.elements.namedItem("event").value=galleryEvent;
    }
    eventFilter.addEventListener("change",()=>{
      galleryEvent=eventFilter.value;
      createAlbum.elements.namedItem("event").value=galleryEvent==="unlinked"?"":galleryEvent;
    });
    const create=button("Create album",()=>openMemberSheet("Create album",createAlbum),"primary");create.dataset.guide="create-album";content.prepend(ui.pageHeader({title:"Gallery management",sub:"Create event-linked albums, review approved photographs and manage publication.",actions:[create]}));content.append(filters,collection);
    if(!albums.length)collection.append(section("Albums",e("p","No albums yet. Create an album above to upload event photographs.","empty")));
    for(const album of albums){
      const items=photos.filter(p=>p.album_id===album.id).sort((a,b)=>a.position-b.position);
      const controls=section(album.title,e("p",album.published?"Published":"Draft"),confirmAction(album.published?"Unpublish album":"Publish album",async()=>{
        if(!album.published&&!items.some(p=>p.approved))throw Error("Approve at least one uploaded photograph first.");
        await api.patch("gallery_albums",album.id,{published:!album.published});report("Album updated.");await render();
      }));
      controls.append(e("p",(events.find(ev=>ev.id===album.event_id)?.name||"No linked event")+" · "+items.length+" photographs","muted"));
      controls.append(formDisclosure(form("Edit album details",[field("title","Album title","text",{maxLength:100,value:album.title}),field("description","Description","textarea",{required:false,maxLength:1500,value:album.description||""}),field("event","Linked event","text",{required:false,options:[opt("","None"),...events.map(ev=>opt(ev.id,ev.name))],value:album.event_id||""})],async f=>{
        await api.patch("gallery_albums",album.id,{title:value(f,"title"),description:value(f,"description"),event_id:value(f,"event")||null});report("Album details updated.");await render();
      },"Save album details")));
      const previews=e("div","","stack"),progress=e("p","","muted");
      progress.setAttribute("role","status");
      const upload=form("Upload photographs",[
        field("file","Photographs • up to 4 MB each","file",{accept:"image/jpeg,image/png,image/webp"}),
        field("download","Permit original download","text",{options:yesNo,value:"false"}),
      ],async f=>{
        const files=f.getAll("file");
        if(!files.length||files.some(file=>!(file instanceof File)||!file.size||file.size>4194304||
          !["image/jpeg","image/png","image/webp"].includes(file.type)))throw Error("Choose JPEG, PNG or WebP files up to 4 MB each.");
        const captions=files.map((_,index)=>value(f,"caption"+index));
        if(captions.some(caption=>!caption))throw Error("Write a descriptive caption for each photograph.");
        if(!(await ui.confirmDialog({title:"Confirm authorized upload",body:"Confirm you are authorized to upload these photographs. They stay private until you approve each one for publication.",confirmLabel:"Upload photographs"})).confirmed)return;
        let completed=0;
        const start=items.reduce((max,item)=>Math.max(max,item.position+1),0);
        picker.disabled=true;
        try{
          for(const [index,file] of files.entries()){
            progress.textContent="Uploading "+(index+1)+" of "+files.length;
            const canvas=e("canvas");
            const bitmap=await createImageBitmap(file);
            try{
              const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
              canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
              canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
              canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
            }finally{bitmap.close();}
            const preview=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.83));
            if(!preview||preview.type!=="image/webp"||preview.size>4194304)throw Error("Preview unavailable");
            const metadata=(await api.insert("gallery_photos",{album_id:album.id,caption:captions[index],position:start+index,
              approved:false,featured:false,is_cover:false,allow_download:value(f,"download")==="true"}))?.[0];
            if(!metadata?.preview_path||!metadata.original_path)throw Error("Missing paths");
            await api.upload("amora-gallery",metadata.original_path,file);
            await api.upload("amora-gallery",metadata.preview_path,preview);
            completed++;
          }
          report("Uploaded "+completed+" of "+files.length+" photographs as drafts. Preview and approve them when ready.");
        }catch{
          report("Confirmed "+completed+" of "+files.length+" uploads. Check the album for drafts before retrying the remaining files.",true);
        }finally{picker.disabled=false;}
        await render();
      },"Upload photos");
      const picker=upload.elements.namedItem("file");
      picker.multiple=true;
      const urls=[];
      function clearPreviews(){
        for(const url of urls)URL.revokeObjectURL(url);
        urls.length=0;
        previews.replaceChildren();
      }
      cleanups.push(clearPreviews);
      picker.addEventListener("change",()=>{
        clearPreviews();
        for(const [index,file] of Array.from(picker.files).entries()){
          const thumbnail=e("img");
          thumbnail.width=110;thumbnail.height=90;thumbnail.style.objectFit="contain";
          thumbnail.alt=file.name;thumbnail.loading="lazy";
          if(file.size<=4194304&&["image/jpeg","image/png","image/webp"].includes(file.type)){
            const url=URL.createObjectURL(file);urls.push(url);thumbnail.src=url;
          }
          const label=e("label","Photo caption "+(index+1));
          const input=e("input");input.name="caption"+index;input.maxLength=240;input.required=true;
          input.placeholder="Describe this image for visitors";
          label.append(input);previews.append(thumbnail,label);
        }
      });
      upload.insertBefore(previews,upload.querySelector(".form-feedback"));
      upload.insertBefore(progress,upload.querySelector(".form-feedback"));
      controls.append(formDisclosure(upload,"Upload photographs"));
      for(const p of items){
        const line=row(p.caption,(p.approved?"Approved":"Unapproved draft")+(p.is_cover?" · Album cover":""));
        line.append(button("Preview photograph",async()=>{
          let link;
          try{link=await api.signedUrl("amora-gallery",p.preview_path);}catch{throw Error("The preview is unavailable. Check the upload before approving this photograph.");}
          const dialog=e("dialog","","guide-dialog");
          dialog.setAttribute("aria-label","Photograph preview");
          const image=e("img");image.alt=p.caption;image.style.cssText="display:block;width:auto;max-width:100%;max-height:60vh;object-fit:contain";
          const opener=document.activeElement;
          const message=e("p","Loading preview…","muted");message.setAttribute("role","status");
          image.addEventListener("load",()=>{message.textContent="";});
          image.addEventListener("error",()=>{message.textContent="Could not load this photograph. Check the upload before approving it.";});
          dialog.append(e("h2",p.caption),message,image,button("Close preview",()=>dialog.close(),"primary"));
          dialog.addEventListener("close",()=>{dialog.remove();if(opener?.isConnected)opener.focus();},{once:true});
          document.body.append(dialog);dialog.showModal();image.src=link;
        },"section-link"));
        line.append(form("Photo details",[
          field("caption","Edit caption","text",{maxLength:240,value:p.caption}),
          field("position","Display order","number",{min:0,max:32767,step:1,value:p.position}),
        ],async f=>{
          const caption=value(f,"caption");
          if(!caption)throw Error("Enter a descriptive caption.");
          await api.patch("gallery_photos",p.id,{caption,position:Number(f.get("position"))});
          report("Photograph details saved.");await render();
        },"Save photo details"));
        if(p.approved)line.append(confirmAction("Unpublish photograph",async()=>{
          await api.patch("gallery_photos",p.id,{approved:false,is_cover:false,featured:false});
          report("Photo unpublished.");await render();
        }));
        else line.append(button("Approve photograph",async()=>{
          if(!(await ui.confirmDialog({title:"Publish photograph?",body:"Do you have permission to publish this photograph, including any required guardian consent?",confirmLabel:"Approve photograph"})).confirmed)return;
          await Promise.all([p.original_path,p.preview_path].map(path=>api.signedUrl("amora-gallery",path)));
          await api.patch("gallery_photos",p.id,{approved:true});
          report("Photograph approved.");await render();
        }));
        if(p.approved)line.append(confirmAction("Set as album cover",async()=>{for(const previous of items.filter(x=>x.is_cover&&x.id!==p.id))await api.patch("gallery_photos",previous.id,{is_cover:false});await api.patch("gallery_photos",p.id,{is_cover:true});report("Cover updated.");await render();}));
        line.append(confirmAction("Remove photograph",async()=>{await api.patch("gallery_photos",p.id,{approved:false});await api.removeObjects("amora-gallery",[p.preview_path,p.original_path]);await api.remove("gallery_photos",p.id);report("Photograph removed.");await render();}));
        controls.append(line);
      }
      compactRows(controls);const tile=section(album.title,ui.statusBadge(album.published?"ok":"neutral",album.published?"Published":"Draft"),e("p",events.find(ev=>ev.id===album.event_id)?.name||"No linked event","muted"),e("p",items.length+" photographs · "+items.filter(p=>p.approved).length+" approved","muted"),button("Manage album",()=>openMemberSheet(album.title,controls),"primary"));tile.classList.add("am-admin-album");const cover=items.find(p=>p.approved&&p.is_cover)||items.find(p=>p.approved);if(cover&&typeof document.visibilityState==="string"){const art=e("div","","am-admin-album-cover"),img=e("img");img.alt=cover.caption||album.title;img.loading="lazy";img.decoding="async";art.append(img);tile.insertBefore(art,tile.firstElementChild);let disposed=false;const load=async()=>{try{const link=await api.signedUrl("amora-gallery",cover.preview_path);if(!disposed&&tile.isConnected)img.src=link;}catch{art.hidden=true;}};img.addEventListener("error",()=>art.hidden=true);if(typeof IntersectionObserver==="function"){const watch=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){watch.disconnect();void load();}});watch.observe(tile);cleanups.push(()=>{disposed=true;watch.disconnect();});}else {art.hidden=true;}}collection.append(tile);albumCards.push([album,tile]);
    }
    applyFilters();return content;
  }
  function setupView(){
    const content=box(ui.pageHeader({title:"Activate foundation ownership",sub:"This page is only for the first authorized owner, not ordinary members."}),
      section("Before you start",e("p","1. Obtain the private, one-use activation code from the authorized project administrator in Supabase. It is not your password or your AMORA ID."),e("p","2. Enter that code here, choose an AMORA ID and create a private password. Do not share the code or password."),e("p","3. Sign in to Administration with your AMORA ID. You can then issue member and staff accounts."),href("Already activated? Open administration","/admin","back-link")));
    content.append(form("Create the first owner account",[field("code","One-time activation code","password",{maxLength:64,autocomplete:"off"}),field("id","Choose an AMORA ID","text",{value:"AMR-OWNER",maxLength:24,autocomplete:"username"}),field("name","Your name","text",{maxLength:150}),field("password","Private password (14 or more characters)","password",{maxLength:72,autocomplete:"new-password"}),field("confirm","Repeat private password","password",{maxLength:72,autocomplete:"new-password"})],async(f,n)=>{
      const pwd=String(f.get("password")||"");if(pwd!==String(f.get("confirm")||""))throw Error("The passwords do not match.");
      const id=value(f,"id").toUpperCase();if(!/^AMR-[A-Z0-9]{4,20}$/.test(id))throw Error("Use AMR- followed by 4 to 20 letters or digits.");
      const result=await api.issueAccount({action:"bootstrap",code:value(f,"code"),id,name:value(f,"name"),password:pwd});
      if(result?.created!==true)throw Error("Owner activation was not confirmed.");
      n.reset();content.replaceChildren(e("h1","Owner account created"),e("p","Your ID is "+id+". Sign in to the admin workspace to manage accounts."),href("Open administration","/admin","portal-link"));
    },"Activate owner"));
    return content;
  }
  function verificationView(){
    const params=new URLSearchParams(location.search);
    const type=params.get("verify"),token=params.get("token")||"";
    const result=e("div","","verification-result");result.setAttribute("role","status");
    const fields=[field("kind","Document type","text",{options:[opt("member","Membership card"),opt("receipt","Contribution receipt"),opt("certificate","Certificate")],value:["member","receipt","certificate"].includes(type)?type:"member"}),field("token","Verification token","text",{maxLength:36,value:token})];
    const verify=async (kind,token)=>{if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token))throw Error("Paste the full verification code from your AMORA document.");
      const valid=await api.rpc("verify_document",{p_kind:kind,p_token:token},false);
      result.replaceChildren(e("strong",valid===true?"Document verified":"Invalid or revoked document"),e("p","Verification checks the current AMORA record, not the appearance of the document."));
      result.dataset.valid=String(valid===true);
    };
    const content=box(ui.pageHeader({title:"Verify a document",sub:"Scan the QR on your AMORA document or paste its verification code below. For event tickets, show your QR to staff at the entrance."}),form("Document verification",fields,f=>verify(value(f,"kind"),value(f,"token")),"Verify document"),result);
    content.classList.add("document-check");
    if(["member","receipt","certificate"].includes(type)&&token)void verify(type,token).catch(error=>{result.textContent=error.message;});
    return content;
  }
  async function galleryView(){
    const [albums,photos]=await Promise.all([all("gallery_albums",{select:"id,title,description,photo_date,category",published:"eq.true"},false),all("gallery_photos",{select:"id,album_id,caption,preview_path,position,is_cover,allow_download",approved:"eq.true",order:"position.asc"},false)]);
    const content=box();const hero=ui.pageHeader({eyebrow:"THE AMORA ARCHIVE",title:"Moments that matter.",sub:"A collection of our gatherings, service and shared memories. Only approved foundation photographs appear here."});hero.classList.add("gallery-hero","am-public-gallery-heading");content.append(hero);
    const filter=e("div","","gallery-filters"),grid=e("div","","album-grid am-public-album-grid");content.classList.add("am-public-gallery");
    const search=e("input");search.type="search";search.placeholder="Search album titles or descriptions";
    const searchLabel=e("label","Search the archive");searchLabel.append(search);
    const resultCount=e("p","","muted");resultCount.setAttribute("aria-live","polite");
    const yearLabel=e("label","Year"),yearSelect=e("select");yearSelect.setAttribute("aria-label","Filter albums by year");yearLabel.append(yearSelect);const allYears=e("option","All years");allYears.value="all";yearSelect.append(allYears);for(const year of [...new Set(albums.map(a=>String(a.photo_date||"").match(/^\d{4}/)?.[0]).filter(Boolean))].sort().reverse()){const o=e("option",year);o.value=year;yearSelect.append(o);}yearSelect.value="all";content.append(searchLabel,yearLabel,filter,resultCount,grid);
    // Sign only a bounded number of album covers per page, at most four at once.
    let offset=0;const pageSize=12;
    let category="all";
    const categories=[["all","All albums"],["event","Events"],["charity","Community impact"],["memory","Memories"]];
    const available=albums.filter(a=>photos.some(p=>p.album_id===a.id)).sort((a,b)=>String(b.photo_date).localeCompare(String(a.photo_date)));
    filter.hidden=!available.length;
    filter.setAttribute("role","group");filter.setAttribute("aria-label","Album category");
    const categoryButtons=categories.filter(([id])=>id==="all"||available.some(a=>a.category===id)).map(([id,label])=>{
      const control=e("button",label,"gallery-filter");control.type="button";
      control.addEventListener("click",()=>{category=id;offset=0;void paint();});
      filter.append(control);return {id,control};
    });
    async function showAlbum(album,initial=0){
      const pictures=photos.filter(p=>p.album_id===album.id);
      const opener=document.activeElement,block=e("dialog","","gallery-dialog");block.setAttribute("aria-label",album.title);const caption=e("p"),img=e("img");img.alt="";img.decoding="async";let index=initial,version=0;
      const title=e("h2",album.title),count=e("span","","muted");count.setAttribute("aria-live","polite");
      async function update(){const request=++version,photo=pictures[index];caption.textContent=photo.caption;count.textContent=(index+1)+" / "+pictures.length;img.removeAttribute("src");img.alt=photo.caption;try{const url=await api.signedUrl("amora-gallery",photo.preview_path,false);if(request===version&&block.open)img.src=url;}catch{if(request===version)caption.textContent="Photo unavailable. Try the next photograph.";}}
      const move=n=>{index=(index+n+pictures.length)%pictures.length;void update();};
      const controls=e("div","","gallery-view-controls");controls.append(button("Previous",()=>move(-1)),count,button("Next",()=>move(1)),button("Close",()=>block.close(),"primary"));
      img.addEventListener("error",()=>{caption.textContent="Photo unavailable. Try the next photograph.";});
      let touchStart=null;img.addEventListener("touchstart",ev=>{touchStart=ev.changedTouches[0]?.clientX??null;},{passive:true});img.addEventListener("touchend",ev=>{if(touchStart===null)return;const delta=ev.changedTouches[0].clientX-touchStart;touchStart=null;if(Math.abs(delta)>45)void move(delta<0?1:-1);},{passive:true});block.append(title,img,caption,controls);block.addEventListener("keydown",ev=>{if(ev.key==="ArrowLeft")void move(-1);if(ev.key==="ArrowRight")void move(1);});block.addEventListener("close",()=>{block.remove();if(opener?.isConnected)opener.focus();},{once:true});document.body.append(block);block.showModal();void update();
    }
    const extras=[];
    async function paint(){
      for(const extra of extras)extra.hidden=category!=="all"||yearSelect.value!=="all"||!!search.value.trim();
      for(const {id,control} of categoryButtons)control.setAttribute("aria-pressed",String(id===category));
      grid.replaceChildren();const query=search.value.trim().toLowerCase();const chosen=available.filter(a=>(category==="all"||a.category===category)&&(yearSelect.value==="all"||String(a.photo_date||"").startsWith(yearSelect.value))&&(!query||[a.title,a.description].some(value=>String(value||"").toLowerCase().includes(query)))).sort((a,b)=>String(b.photo_date||"").localeCompare(String(a.photo_date||"")));
      resultCount.textContent=chosen.length+" "+(chosen.length===1?"album":"albums");
      if(!chosen.length){const empty=e("div","","gallery-empty");empty.append(navIcon("Gallery"),e("h2",available.length?"No matching albums":"No photo albums yet"),e("p",available.length?"Try another search or category.":"Approved photographs will appear here once the foundation publishes them."));grid.append(empty);return;}
      const jobs=[];
      for(const album of chosen.slice(offset,offset+pageSize)){
        const pictures=photos.filter(p=>p.album_id===album.id),cover=pictures.find(p=>p.is_cover)||pictures[0];
        const tile=button("",()=>showAlbum(album),"album-tile");const image=e("img");image.alt=cover.caption;image.loading="lazy";
        const art=e("div","","album-cover");art.append(image);const copy=e("div","","album-copy");copy.append(e("span",album.category.toUpperCase()+" / "+pictures.length+" PHOTOS","eyebrow"),e("h3",album.title),e("p",date(album.photo_date)),e("p",album.description||""),e("span","Explore album ↗","tile-action"));tile.append(art,copy);grid.append(tile);
        image.decoding="async";
        const loadCover=async()=>{try{image.src=await api.signedUrl("amora-gallery",cover.preview_path,false);}catch{image.remove();art.append(navIcon("Gallery"));}};loadCover.image=image;jobs.push(loadCover);
      }
      if(chosen.length>pageSize){const pager=e("div","","gallery-pagination");const prev=button("Previous albums",async()=>{offset=Math.max(0,offset-pageSize);await paint();});prev.disabled=offset===0;const next=button("Next albums",async()=>{offset+=pageSize;await paint();});next.disabled=offset+pageSize>=chosen.length;pager.append(prev,e("span",(offset+1)+"–"+Math.min(offset+pageSize,chosen.length)+" of "+chosen.length),next);grid.append(pager);}
      // Covers appear progressively, without blocking navigation on slow networks.
      void (async()=>{for(let i=0;i<jobs.length;i+=4){if(i>0&&!grid.contains(jobs[i].image))break;await Promise.allSettled(jobs.slice(i,i+4).map(run=>run()));}})();
    }
    yearSelect.addEventListener("change",()=>{offset=0;void paint();});
    let searchTimer=0;search.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(content.isConnected){offset=0;void paint();}},250);});
    cleanups.push(()=>clearTimeout(searchTimer));
    await paint();
    if(available.length){
      const album=available[0],pictures=photos.filter(p=>p.album_id===album.id).slice(0,12);
      const feature=e("section","","gallery-feature"),track=e("div","","amora-coverflow");feature.append(e("span","FEATURED ALBUM","eyebrow"),e("h2",album.title),track);
      track.tabIndex=0;track.setAttribute("role","region");track.setAttribute("aria-label","Featured album carousel");
      let activeIndex=0;const count=e("p","","muted");
      const cards=pictures.map((p,index)=>{const c=button("",async()=>{if(index===activeIndex)await showAlbum(album,index);else{activeIndex=index;paintFlow();}},"coverflow-photo");const img=e("img");img.alt=p.caption;img.loading="lazy";img.decoding="async";c.append(img,e("span",p.caption));void api.signedUrl("amora-gallery",p.preview_path,false).then(url=>{img.src=url;}).catch(()=>{img.remove();});return c;});
      function paintFlow(){cards.forEach((c,index)=>{const delta=index-activeIndex;c.dataset.offset=String(Math.max(-3,Math.min(3,delta)));c.hidden=Math.abs(delta)>2;c.tabIndex=delta===0?0:-1;c.setAttribute("aria-current",delta===0?"true":"false");});count.textContent=(activeIndex+1)+" / "+pictures.length;if(reducedMotion()&&cards[activeIndex]?.isConnected)cards[activeIndex].scrollIntoView({behavior:"auto",block:"nearest",inline:"center"});}
      function move(n){activeIndex=Math.max(0,Math.min(pictures.length-1,activeIndex+n));paintFlow();}
      track.append(...cards);track.addEventListener("keydown",event=>{if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();move(event.key==="ArrowLeft"?-1:1);}});
      let startX=null;track.addEventListener("touchstart",ev=>{startX=ev.changedTouches[0]?.clientX??null;},{passive:true});track.addEventListener("touchend",ev=>{if(startX===null)return;const delta=ev.changedTouches[0].clientX-startX;startX=null;if(Math.abs(delta)>45)move(delta<0?1:-1);},{passive:true});
      const controls=e("div","","gallery-view-controls");controls.append(button("Previous photo",()=>move(-1)),count,button("Next photo",()=>move(1)),button("Open album",()=>showAlbum(album,activeIndex),"primary"));extras.push(feature);feature.append(controls);paintFlow();content.insertBefore(feature,filter);
    }
    if(adapters.gallery&&available.length&&!reducedMotion()){
      const immersive=e("section","","section");immersive.append(e("h2","Immersive gallery"));content.append(immersive);extras.push(immersive);
      const album=available[0],display=[];for(const p of photos.filter(p=>p.album_id===album.id).slice(0,12)){try{display.push({id:p.id,caption:p.caption,src:await api.signedUrl("amora-gallery",p.preview_path,false)});}catch{}}
      if(display.length)requestAnimationFrame(()=>{if(!immersive.isConnected)return;const stop=adapters.gallery(immersive,{title:album.title,date:album.photo_date,description:album.description,photos:display});if(typeof stop==="function")cleanups.push(stop);});
    }
    return content;
  }
  async function render(){
    const version=++sequence;cleanups.forEach(fn=>fn());cleanups=[];drawShell();const loading=ui.skeleton("table");main.replaceChildren(status,loading);
    let result;
    try{
      if(scope&&!user)result=loginView();
      else if(user&&person?.must_change_password)result=accountView();
      else if(scope&&user&&!inScope())result=accountView();
      else if(page==="Home")result=await homeView();
      else if(page==="Guest")result=await guestView();
      else if(page==="Public events")result=await publicEvents();
      else if(page==="Gallery")result=await galleryView();
      else if(page==="Verify")result=verificationView();
      else if(page==="Guide")result=guideContent("public");
      else if(page==="Credits")result=creditView();
      else if(page==="Setup"&&!user)result=setupView();
      else if(page==="Sign in"&&!user)result=loginView();
      else if(page==="Account"&&user)result=accountView();
      else if(!active())result=section("Account unavailable",e("p","Sign in with an active profile to continue."));
      else if(page==="Giving")result=await givingView();
      else if(page==="Tickets")result=await ticketsView();
      else if(page==="Member events")result=await memberEventsView();
      else if(page==="Certificates")result=certificateView(await own("issued_certificates"));
      else if(page==="Tasks")result=box(ui.pageHeader({title:"Assigned tasks",sub:"See what needs your attention."}),taskList(await own("assigned_tasks")));
      else if(page==="Membership")result=await membershipView();
      else if(page==="Updates")result=await updatesView();
      else if(page==="Settings")result=await settingsView();
      else if(page==="Guest inbox")result=await guestInboxView();
      else if(adminPages.includes(page)&&page!=="Manage gallery")result=await adminView();
      else if(page==="Manage gallery")result=await galleryAdminView();
      else if(page==="Finance reports")result=await financialReportsView();
      else if(treasuryPages.includes(page))result=await treasurerView();
      else if(page==="Event staff")result=await staffView();
      else result=section("Unavailable",e("p","You are not authorized for this page."));
    }catch(error){result=section("We couldn’t load this page",e("p",error?.message||"The request failed.","muted"),button("Try again",render,"primary"),button("Back to overview",()=>user?go(inScope()?workspaceHome:"Account"):go("Home"),"section-link"));}
    if(version===sequence){
      if(!user)result.classList.add("am-public-page");
      status.hidden=!status.textContent&&!status.children.length;
      if(user&&page==="Account"&&!person.must_change_password){
        for(const node of [...result.children].filter(n=>n.tagName==="FORM"&&["Profile","Change your password","Change your membership login ID"].includes(n.querySelector("h2")?.textContent))){const fold=formDisclosure(node);result.append(fold);}
      }
      if((user&&inScope()&&["Admin","Treasurer","Event staff"].includes(page))||(!user&&page==="Guest")){
        const panel=tourPanel(currentTour());
        if(panel){if(page==="Event staff")result.append(panel);else result.insertBefore(panel,result.children[1]||null);}
      }
      if(user&&!person?.must_change_password&&["Updates","Membership","Tickets","Treasurer","Payment queue"].includes(page)){const refresh=button("Refresh",()=>render(),"section-link refresh-view");refresh.setAttribute("aria-label","Refresh "+labelFor(page));const controls=e("div","","view-utilities");controls.append(refresh,button("Help",()=>openPageHelp(),"section-link"));result.append(controls);}
      main.replaceChildren(status,result,...(!user?[publicFooter()]:[]));
      if ((user && (inScope() || person?.must_change_password) || page === "Guest") && typeof mountPageGuide === "function") {
        const disposeGuide = mountPageGuide(result, person?.must_change_password ? "Account" : page, person?.id);
        if (disposeGuide) cleanups.push(disposeGuide);
      }
      if(!user&&page==="Home"&&!reducedMotion()){
        let cancelled=false,dispose;cleanups.push(()=>{cancelled=true;dispose?.();});
        void import("./ui/public-motion.mjs").then(module=>module.startPublicMotion(result,{e,reducedMotion,isCurrent:()=>!cancelled&&version===sequence&&result.isConnected})).then(stop=>{if(cancelled)stop();else dispose=stop;}).catch(()=>{});
      }
      if(!reducedMotion()&&!(!user&&page==="Home")){
        result.classList.add("am-ui-page-enter");
      }
      if(adapters.decorate)try{const dispose=adapters.decorate(result,page,{reduced:reducedMotion()});if(typeof dispose==="function")cleanups.push(dispose);}catch{}
    }
  }
  async function start(){
    const verifyIntake=async()=>{
      try{intake=await api.rpc("intake_is_open",{},false)===true&&!adapters.intakeLocked;}
      catch{intake=false;}
    };
    if(scope&&api.restore){
      const intakeCheck=verifyIntake();
      try{
        const restored=await api.restore();
        if(restored){await intakeCheck;await signedIn(restored);}
        else{user=null;person=null;roles=[];permitted=[];page="Sign in";await render();}
      }catch{
        user=null;person=null;roles=[];permitted=[];page="Sign in";
        report("Session could not be checked. Reconnect and try again.",true);await render();
      }
    }else{
      if(path==="guest")await verifyIntake();
      else if(path==="events")void verifyIntake();
      await render();
    }
    const params=new URLSearchParams(location.search);const kind=params.get("verify"),token=params.get("token");
    if(path!=="verify"&&["member","receipt","certificate"].includes(kind)&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token||"")){
      history.replaceState(null,"",location.pathname);
      try{const valid=await api.rpc("verify_document",{p_kind:kind,p_token:token},false);report(valid===true?"AMORA document verified.":"This document is invalid or revoked.",valid!==true);}catch{report("Document verification is currently unavailable.",true);}
    }
  }
  window.addEventListener?.("popstate",()=>{menuOpen=false;menuSync?.();if(!scope||!user)return;let next=scope.home;try{next=decodeURIComponent((location.hash||"").slice(1))||scope.home;}catch{}page=allowedTabs().includes(next)?next:allowedTabs()[0]||"Account";workspaceHome=workspaceFor(page);menuOpen=false;void render().then(focusPage);});
  window.addEventListener?.("pageshow",event=>{
    if(event.persisted&&scope&&api.restore){main.replaceChildren(e("p","Checking your session…","muted"));void start();}
  });
  window.addEventListener?.("storage", event=>{
    if(event.key!==signOutKey||event.newValue!=="1"||!user)return;
    api.clearSession();user=null;person=null;roles=[];permitted=[];menuOpen=false;page=scope?"Sign in":"Home";void render();
  });
  let syncingRoles=false;
  async function syncAssignedRoles(){
    if(!scope||!user||busy||syncingRoles||document.visibilityState==="hidden")return;
    syncingRoles=true;const prior=roles.join("|")+":"+permitted.join("|")+":"+memberPayments;
    try{await refreshIdentity();if(prior!==roles.join("|")+":"+permitted.join("|")+":"+memberPayments){if(!allowedTabs().includes(page)){page=inScope()?scope.home:"Account";workspaceHome=workspaceFor(page);}await render();report("Your assigned workspaces have been updated.");}}
    catch(error){if(error.status===401||error.status===403||!active()){api.clearSession();user=null;person=null;roles=[];permitted=[];page="Sign in";await render();}}
    finally{syncingRoles=false;}
  }
  // A single set of listeners survives renders; close menus on outside tap or Escape.
  document.addEventListener?.("pointerdown",event=>{if(menuOpen&&!nav.contains?.(event.target)&&!menuButton?.contains?.(event.target)){menuOpen=false;menuSync?.();}});
  document.addEventListener?.("keydown",event=>{if(menuOpen&&event.key==="Escape"){event.preventDefault?.();menuOpen=false;menuSync?.();menuButton?.focus();}});
  window.addEventListener?.("resize",()=>{menuSync?.();});
  window.addEventListener?.("scroll",()=>{if(menuOpen)menuSync?.();},{passive:true});
  window.addEventListener?.("focus",()=>{void (async()=>{await syncAssignedRoles();if(user&&!busy&&["Membership","Certificates","Tasks"].includes(page)&&!document.querySelector("dialog[open]")&&!document.activeElement?.closest("form"))await render();})();});
  document.addEventListener?.("visibilitychange",()=>void syncAssignedRoles());
  void start();
}
