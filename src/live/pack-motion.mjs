// Decorative motion only: never authenticates a user, verifies payment, or awards recognition.
// Each player runs in a sandboxed opaque-origin frame and receives only a public asset name.
const names=["award-badge","certificate","charity","giving-heart","payment-success","payment-error","payment-spinner","payment-success-alternate","completion-check","notification-bell","empty-notifications","loading-spinner","loading-error","generic-error","transactions"];
const riveNames=["toggle","checkmark-box","kellia-button","ryuhei-button","download-progress","interactive-progress"];
function art(name,label,{loop=false,kind="lottie"}={}){
  const box=document.createElement("div");box.className="pack-motion";
  const frame=document.createElement("iframe");frame.title=label+" animation";frame.setAttribute("sandbox","allow-scripts");frame.referrerPolicy="no-referrer";frame.loading="lazy";frame.setAttribute("aria-hidden","true");frame.tabIndex=-1;
  const params=new URLSearchParams({kind,name,loop:loop?"1":"0"});frame.src="/motion-player?"+params;
  const text=document.createElement("span");text.textContent=label;box.append(frame,text);return box;
}
function appendIf(root,selector,name,label,options){const target=root.querySelector(selector);if(target){const animation=art(name,label,options);if(options?.feature)animation.classList.add("feature-art");target.append(animation);}}
function addWoven(root){
  const target=root.querySelector(".pack-rewards");
  if(!target)return;
  const panel=document.createElement("details");panel.className="form-disclosure woven-panel";
  const summary=document.createElement("summary");summary.textContent="Explore the woven cloth animation";
  const stage=document.createElement("div");stage.className="woven-stage";
  const label=document.createElement("p");label.className="muted";label.textContent="An interactive textile artwork from ThreeUI. Decorative only; it does not represent an earned certificate.";
  panel.append(summary,label,stage);target.after(panel);
  panel.addEventListener("toggle",()=>{if(!panel.open){stage.replaceChildren();return;}if(stage.children.length)return;const frame=document.createElement("iframe");frame.title="Woven Cloth by ThreeUI";frame.setAttribute("sandbox","allow-scripts");frame.referrerPolicy="no-referrer";frame.src="/woven-artwork";stage.append(frame);});
}

export function decoratePack(root,page,{reduced=false}={}){
  if(reduced||navigator.connection?.saveData)return;
  // The real status and real document buttons are always available, even if a player fails.
  if(page==="Home"&&root.querySelector(".editorial-mission"))appendIf(root,".editorial-mission","charity","A community built around service.",{loop:true,feature:true});
  if(page==="Membership"){
    appendIf(root,'.pack-rewards[data-earned="true"]',"award-badge","Recognition earned.",{});
    appendIf(root,'.pack-certificates[data-earned="true"]',"certificate","Issued certificates.",{});
    addWoven(root);
  }
  if(page==="Giving"&&root.querySelector(".pending-summary"))appendIf(root,".pending-summary","transactions","Recorded transfers and pending reviews.",{});
  if(page==="Updates"){
    const target=root.querySelector("section");if(target)target.append(art("notification-bell","Your foundation updates."));
  }
  if(page==="Treasurer")appendIf(root,".workspace-heading","transactions","Financial records.",{});
  if(page==="Guest")appendIf(root,".guest-hero","giving-heart","Giving and community.",{});
  return ()=>root.querySelectorAll(".pack-motion iframe,.woven-stage iframe").forEach(f=>f.remove());
}
