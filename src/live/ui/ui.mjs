// Presentational components. Callers retain authorization, validation and RPCs.
const formatter=new Intl.NumberFormat("en-TZ",{maximumFractionDigits:0});
export function money(v){const n=BigInt(v??0);return (n<0n?"−":"")+"TZS "+formatter.format(n<0n?-n:n);}
export function tableRecords(rows,columns,query="",fields=[],filters=[],order=null){
 const get=(r,k)=>columns.find(c=>c.key===k)?.value?.(r)??r[k];
 const q=query.trim().toLowerCase();
 const result=rows.filter(r=>(!q||fields.some(k=>String(get(r,k)??"").toLowerCase().includes(q)))&&filters.every(f=>f.value==="all"||String(get(r,f.key))===f.value));
 const col=columns.find(c=>c.key===order?.key&&c.sort);
 if(col)result.sort((a,b)=>{const x=get(a,col.key),y=get(b,col.key);let c;
 if(col.type==="money"||col.type==="integer"){const i=BigInt(x??0),j=BigInt(y??0);c=i<j?-1:i>j?1:0;}
 else if(col.type==="date"){const i=Date.parse(x),j=Date.parse(y);if(!Number.isFinite(i))return Number.isFinite(j)?1:0;if(!Number.isFinite(j))return -1;c=i-j;}
 else c=String(x??"").localeCompare(String(y??""),"en",{numeric:true});return order.desc?-c:c;});
 return result;
}
const dates=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Dar_es_Salaam"});
const times=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Africa/Dar_es_Salaam"});
export function createUI({e,navIcon,reducedMotion=()=>false,evidenceFile,privateReceiptPreview,doc=globalThis.document,onError=()=>{}}){
 const isNode=v=>!!v&&typeof v==='object'&&(typeof v.nodeType==='number'||typeof v.tagName==='string');
 const add=(n,...children)=>{for(const c of children.flat())if(c!=null)n.append(c);return n;};
 const btn=(label,run,kind="secondary")=>{const b=e("button",label,"am-ui-btn am-ui-"+kind);b.type="button";if(run)b.addEventListener("click",async()=>{if(b.disabled)return;b.disabled=true;try{await run();}catch(error){onError(error);}finally{b.disabled=false;}});return b;};
 const icon=name=>navIcon?.(name)||e("span","");
 function moneyNode(v,{big=false}={}){const n=BigInt(v??0);return add(e("span","","money am-ui-money"+(big?" am-ui-money-big":"")+(n<0n?" am-ui-negative":"")),e("span",n<0n?"−TZS":"TZS","money-cur"),e("span",formatter.format(n<0n?-n:n),"money-num"));}
 function statusBadge(kind,label){if(!["ok","wait","bad","info","neutral"].includes(kind))kind="neutral";const n=e("span","","badge badge-"+kind+" am-ui-badge");const mark=navIcon?icon(({ok:"Status ok",wait:"Status wait",bad:"Status bad",info:"Status info",neutral:"Status info"})[kind]):e("span",({ok:"✓",wait:"◷",bad:"×",info:"•",neutral:"•"})[kind]);mark.setAttribute("aria-hidden","true");return add(n,mark,e("span",label));}
 function statCard({label,value,hint,kind,icon:iconName,onClick,isMoney=false}){const n=onClick?btn("",onClick):e("article");n.classList.add("am-ui","am-ui-stat");if(kind)n.dataset.kind=kind;const title=e("span","","am-ui-stat-label");if(iconName)title.append(icon(iconName));title.append(e("span",label));return add(n,title,add(e("span","","am-ui-stat-value"),isMoney?moneyNode(value,{big:true}):isNode(value)?value:e("span",value)),hint?e("span",hint,"am-ui-hint"):null);}
 function pageHeader({eyebrow,title,sub,actions=[]}){return add(e("header","","am-ui am-ui-page-header"),add(e("div"),eyebrow?e("p",eyebrow,"am-ui-eyebrow"):null,e("h1",title),sub?e("p",sub,"am-ui-sub"):null),actions.length?add(e("div","","am-ui-actions"),actions):null);}
 function emptyState({icon:iconName,title,text,action}){return add(e("section","","am-ui am-ui-empty"),iconName?icon(iconName):null,e("h2",title),e("p",text),action);}
 function skeleton(kind="table"){const n=e("div","","am-ui am-ui-skeleton");n.setAttribute("role","status");n.setAttribute("aria-label","Loading…");if(reducedMotion())n.dataset.static="true";for(let i=0;i<(kind==="stat-row"?3:kind==="detail"?3:5);i++){const row=add(e("div","","am-ui-skeleton-row"),e("span"),e("span"));row.setAttribute("aria-hidden","true");n.append(row);}return n;}
 let toastNode,timer;
 function toast(message,{kind="ok",action}={}){toastNode?.remove();clearTimeout(timer);if(!message)return;const n=e("div","","am-ui am-ui-toast");n.dataset.kind=kind;n.setAttribute("role",kind==="bad"?"alert":"status");const close=()=>{if(toastNode===n){n.remove();toastNode=null;clearTimeout(timer);}};add(n,e("span",message),action?btn(action.label,()=>{close();action.run();},"quiet"):null,btn("Dismiss",close,"quiet"));doc.body.append(n);toastNode=n;if(kind!=="bad")timer=setTimeout(close,5000);return close;}
 let serial=0;
 function dialog(title,cls){const opener=doc.activeElement,n=e("dialog","","am-ui am-ui-dialog "+cls);const h=e("h2",title);h.id="am-ui-dialog-"+(++serial);n.setAttribute("aria-labelledby",h.id);n.append(add(e("header","","am-ui-dialog-head"),h,btn("Close",()=>n.close(),"quiet")));if(reducedMotion())n.dataset.static="true";n.addEventListener("close",()=>{n.remove();if(opener?.isConnected)opener.focus();},{once:true});return n;}
 function confirmDialog({title,body,confirmLabel="Confirm",danger=false,reasonLabel}){return new Promise(resolve=>{const n=dialog(title,"am-ui-confirm"),content=e("div","","am-ui-dialog-body");if(body)content.append(isNode(body)?body:e("p",body));let reason,answer={confirmed:false};const confirm=btn(confirmLabel,()=>{if(reason&&!reason.value.trim())return;answer={confirmed:true,...(reason?{reason:reason.value.trim()}:{})};n.close();},danger?"danger":"primary");if(reasonLabel){reason=e("textarea");reason.maxLength=1000;reason.required=true;content.append(add(e("label",reasonLabel,"am-ui-label"),reason));confirm.disabled=true;reason.addEventListener("input",()=>{confirm.disabled=!reason.value.trim();});}add(n,content,add(e("footer","","am-ui-dialog-footer"),btn("Cancel",()=>n.close()),confirm));n.addEventListener("close",()=>resolve(answer),{once:true});doc.body.append(n);n.showModal();});}
 function sheet({title,content,footer}){const n=dialog(title,"am-ui-sheet");add(n,add(e("div","","am-ui-dialog-body"),content),footer?add(e("footer","","am-ui-dialog-footer"),footer):null);doc.body.append(n);n.showModal();return n;}
 function stepper(steps,currentIndex){const n=e("ol","","am-ui am-ui-stepper");n.setAttribute("aria-label","Progress");steps.forEach((step,i)=>{const li=e("li","","am-ui-step");li.dataset.state=i<currentIndex?"done":i===currentIndex?"current":"future";if(i===currentIndex)li.setAttribute("aria-current","step");const dot=e("span",i<currentIndex?"✓":String(i+1),"am-ui-step-circle");dot.setAttribute("aria-hidden","true");n.append(add(li,dot,e("span",typeof step==="string"?step:step.label)));});return n;}
 function tabs(items,activeKey,onChange){const n=e("div","","am-ui am-ui-tabs");n.setAttribute("role","tablist");const buttons=items.map(item=>{const b=btn(item.label,null,"quiet");b.setAttribute("role","tab");if(item.count!=null)b.append(e("span",item.count,"am-ui-tab-count"));return b;});const select=(i,notify)=>{buttons.forEach((b,j)=>{b.tabIndex=i===j?0:-1;b.setAttribute("aria-selected",String(i===j));});if(notify)onChange?.(items[i].key);};buttons.forEach((b,i)=>{b.addEventListener("click",()=>select(i,true));b.addEventListener("keydown",ev=>{let k;if(ev.key==="ArrowRight")k=(i+1)%items.length;else if(ev.key==="ArrowLeft")k=(i+items.length-1)%items.length;else if(ev.key==="Home")k=0;else if(ev.key==="End")k=items.length-1;else return;ev.preventDefault();select(k,true);buttons[k].focus();});n.append(b);});if(items.length)select(Math.max(0,items.findIndex(x=>x.key===activeKey)),false);return n;}
 function dataTable({id,caption,columns,rows=[],rowActions,search,filters=[],pageSize=20,totals,empty,onRowClick}){
 const n=e("section","","am-ui am-ui-data");if(id)n.id=id;const bar=e("div","","am-ui-filterbar"),count=e("p","","am-ui-count"),wrap=e("div","","am-ui-table-wrap");count.setAttribute("role","status");const primary=columns.find(c=>c.primary)||columns[0];let query="",limit=pageSize,order=null,input,sort;const choices=filters.map(f=>({...f,value:"all"}));const reset=()=>{limit=pageSize;paint();};const more=btn("Show "+pageSize+" more",()=>{limit+=pageSize;paint();});
 if(search&&rows.length>10){input=e("input");input.type="search";input.placeholder=search.placeholder||"Search";input.setAttribute("aria-label",input.placeholder);input.addEventListener("input",()=>{query=input.value;reset();});bar.append(input);}
 const option=(value,label)=>{const o=e("option",label);o.value=value;return o;};
 choices.forEach(f=>{const s=e("select");f.control=s;for(const [v,l] of f.options)s.append(option(v,l));if(!f.options.some(([v])=>v==="all"))s.prepend(option("all","All"));s.value="all";s.addEventListener("change",()=>{f.value=s.value;reset();});bar.append(add(e("label",f.label,"am-ui-label"),s));});
 if(columns.some(c=>c.sort)){sort=e("select");sort.append(option("","Default"));for(const c of columns.filter(c=>c.sort))for(const desc of [false,true])sort.append(option(c.key+":"+Number(desc),c.label+(desc?" (descending)":" (ascending)")));sort.addEventListener("change",()=>{const [key,d]=sort.value.split(":");order=key?{key,desc:d==="1"}:null;reset();});bar.append(add(e("label","Sort by","am-ui-label am-ui-mobile-sort"),sort));}
 const clear=btn("Clear",()=>{query="";order=null;if(input)input.value="";if(sort)sort.value="";choices.forEach(f=>{f.value="all";f.control.value="all";});reset();},"quiet");add(bar,clear);add(n,bar,count,wrap,more);
 function paint(){const selected=tableRecords(rows,columns,query,search?.fields||[],choices,order),shown=selected.slice(0,limit);count.textContent="Showing "+shown.length+" of "+selected.length;more.hidden=shown.length>=selected.length;clear.hidden=!query&&!order&&!choices.some(f=>f.value!=="all");wrap.replaceChildren();
 if(!selected.length){wrap.append(emptyState(empty||{title:"No records",text:"Records will appear here when available."}));return;}
 const table=e("table","","am-ui-table");table.setAttribute("role","table");const head=e("thead"),hr=e("tr"),tbody=e("tbody");head.setAttribute("role","rowgroup");tbody.setAttribute("role","rowgroup");hr.setAttribute("role","row");
 for(const c of columns){const th=e("th");th.scope="col";th.setAttribute("role","columnheader");if(c.type==="money"||c.align==="right")th.classList.add("am-ui-align-right");if(c.sort){th.setAttribute("aria-sort",order?.key===c.key?(order.desc?"descending":"ascending"):"none");th.append(btn(c.label+(order?.key===c.key?(order.desc?" ↓":" ↑"):""),()=>{order={key:c.key,desc:order?.key===c.key?!order.desc:false};if(sort)sort.value=c.key+":"+Number(order.desc);reset();wrap.querySelectorAll("thead th")[columns.indexOf(c)]?.querySelector("button")?.focus();},"quiet"));}else th.textContent=c.label;hr.append(th);}
 if(rowActions){const th=e("th","Actions");th.scope="col";th.setAttribute("role","columnheader");hr.append(th);}head.append(hr);
 for(const r of shown){const tr=e("tr");tr.setAttribute("role","row");for(const c of columns){const td=e("td","","am-ui-cell");td.setAttribute("role","cell");td.dataset.type=c.type||"text";td.dataset.label=c.label;if(c===primary)td.classList.add("am-ui-primary-cell");else if(["money","date","status"].includes(c.type)&&columns.find(x=>x!==primary&&x.type===c.type)===c)td.dataset.layout=c.type;if(c.type==="money"||c.align==="right")td.classList.add("am-ui-align-right");const label=e("span",c.label,"am-ui-cell-label");label.setAttribute("aria-hidden","true");td.append(label);const v=c.value(r);let val;
 if(c.type==="money")val=moneyNode(v);else if(c.type==="status")val=statusBadge(...(c.map?.[v]||({verified:["ok","Verified"],pending:["wait","Pending"],submitted:["wait",r.review_started_at?"Under review":"Submitted"],clarification:["wait","Reply needed"],uploading:["wait","Upload incomplete"],rejected:["bad","Rejected"],reversed:["bad","Reversed"],active:["ok","Active"],suspended:["bad","Suspended"],issued:["info","Ticket issued"],used:["neutral","Admitted"],revoked:["bad","Revoked"]}[v])||["neutral","Status unavailable"]));else if(c.type==="date"&&v&&Number.isFinite(Date.parse(v)))val=add(e("span"),e("span",dates.format(new Date(v))),String(v).includes("T")?e("small",times.format(new Date(v)),"am-ui-date-time"):null);else val=isNode(v)?v:e("span",v??"—");
 if(c===primary&&onRowClick)val=add(btn("",()=>onRowClick(r),"quiet"),val);td.append(val);tr.append(td);}
 if(rowActions){const td=e("td","","am-ui-row-actions");td.setAttribute("role","cell");const buttons=(rowActions(r)||[]).map(a=>btn(a.label,()=>a.run(),a.variant||"secondary"));if(buttons.length>2){const summary=e("summary","⋯");summary.setAttribute("aria-label","Actions for "+String(primary.value(r)?.textContent??primary.value(r)));td.append(add(e("details","","row-menu am-ui-row-menu"),summary,add(e("div","","am-ui-menu-actions"),buttons)));}else add(td,buttons);tr.append(td);}tbody.append(tr);}
 if(totals){const tr=e("tr","","am-ui-total");tr.setAttribute("role","row");const col=columns.find(c=>c.key===totals.column);const total=selected.filter(totals.where||(()=>true)).reduce((a,r)=>a+BigInt(col.value(r)??0),0n);for(const c of columns){const td=e("td","","am-ui-cell");td.setAttribute("role","cell");if(c===col){td.classList.add("am-ui-align-right");td.append(moneyNode(total));}else if(c===primary)td.textContent=totals.label;tr.append(td);}if(rowActions){const td=e("td");td.setAttribute("role","cell");tr.append(td);}tbody.append(tr);}
 wrap.append(add(table,e("caption",caption||id||"Records","am-ui-sr-only"),head,tbody));}
 paint();return n;}
 function fileDrop({accept,maxBytes,onFile,validate}){
 const n=e("div","","am-ui am-ui-filedrop"),input=e("input");input.type="file";input.name="evidence";input.accept=accept;input.className="am-ui-sr-only";input.tabIndex=-1;
 const pick=btn("Tap to choose your M-Pesa screenshot",()=>input.click()),preview=privateReceiptPreview?privateReceiptPreview(input):e("div","","receipt-file-preview am-ui-file-preview"),size=e("p","","am-ui-hint"),error=e("p","","am-ui-file-error");error.setAttribute("role","alert");
 let seq=0;
 input.addEventListener("change",async()=>{
  const f=input.files?.[0];if(!f)return;const current=++seq;error.textContent="";size.textContent="";
  try{
   if(f.size>maxBytes)throw Error("File is too large.");
   let checked=f;
   if(evidenceFile){const form=new FormData();form.set("evidence",f);checked=await evidenceFile(form);}
   if(validate)await validate(checked);
   if(current!==seq)return;
   await onFile(checked);
   if(current!==seq)return;
   if(!privateReceiptPreview)preview.replaceChildren(e("span",checked.name));
   size.textContent=Math.ceil(checked.size/1024)+" KB";
   pick.textContent="Change";
  }catch(err){if(current!==seq)return;error.textContent=err?.message||"Unable to use this file.";input.value="";preview.hidden=true;pick.textContent="Tap to choose your M-Pesa screenshot";}
 });
 return add(n,input,pick,e("p","PNG, JPEG, WebP or PDF. Up to 4 MB.","am-ui-hint"),preview,size,error);
 }
 function themeToggle({dark,onToggle}){const b=btn("",onToggle,"quiet");b.append(navIcon?icon(dark?"Theme sun":"Theme moon"):e("span",dark?"☀":"☾"));b.setAttribute("aria-label","Toggle light and dark appearance");b.setAttribute("aria-pressed",String(dark));return b;}
 function bellButton({count=0,onClick}){const b=btn("",onClick,"quiet");b.append(icon("Updates"));b.setAttribute("aria-label",count?"Updates, "+count+" unread":"Updates");if(count)b.append(e("span",count,"am-ui-tab-count"));return b;}
 function avatarMenu({name,id,items=[]}){const n=e("details","","am-ui am-ui-avatar"),s=e("summary",String(name||"").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase());s.setAttribute("aria-label","Profile menu");return add(n,s,add(e("div","","am-ui-avatar-menu"),e("strong",name),e("p",id),items.map(x=>btn(x.label,()=>{n.open=false;x.run();},"quiet"))));}
 return {moneyNode,statusBadge,statCard,pageHeader,dataTable,emptyState,skeleton,toast,confirmDialog,sheet,stepper,tabs,fileDrop,themeToggle,bellButton,avatarMenu};
}
