const q=new URLSearchParams(location.search),kind=q.get("kind"),name=q.get("name"),loop=q.get("loop")==="1";
const lottieNames=["award-badge","certificate","charity","giving-heart","payment-success","payment-error","payment-spinner","payment-success-alternate","completion-check","notification-bell","empty-notifications","loading-spinner","loading-error","generic-error","transactions"];
const configs={"toggle":["New Artboard","State Machine 1"],"checkmark-box":["Artboard","State Machine 1"],"kellia-button":["Button","State Machine 1"],"ryuhei-button":["button","State Machine"],"download-progress":["DownloadIcon","DownloadIcon SM"],"interactive-progress":["Artboard","State Machine 1"]};
const canvas=document.getElementById("canvas"),fallback=document.getElementById("fallback");
function ready(){canvas.hidden=false;fallback.hidden=true;}
let player,disposed=false;function destroy(){disposed=true;try{player?.destroy?.();player?.cleanup?.();}catch{}}
addEventListener("pagehide",destroy,{once:true});
try{
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!navigator.connection?.saveData){
 if(kind==="lottie"&&lottieNames.includes(name)){
   const mod=await import("https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@0.83.2/+esm");
   if(!disposed){mod.DotLottie.setWasmUrl("https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@0.83.2/dist/dotlottie-player.wasm");player=new mod.DotLottie({canvas,src:location.origin+"/pack/"+name+".lottie",autoplay:true,loop});player.addEventListener("render",ready);}
 }else if(kind==="rive"&&Object.hasOwn(configs,name)){
   const mod=await import("https://cdn.jsdelivr.net/npm/@rive-app/canvas@2.59.0/+esm");if(!disposed){mod.RuntimeLoader.setWasmUrl("https://cdn.jsdelivr.net/npm/@rive-app/canvas@2.59.0/rive.wasm");mod.RuntimeLoader.setWasmFallbackUrl?.("https://cdn.jsdelivr.net/npm/@rive-app/canvas@2.59.0/rive_fallback.wasm");const [artboard,stateMachine]=configs[name];player=new mod.Rive({canvas,src:location.origin+"/pack/"+name+".riv",artboard,stateMachines:stateMachine,autoplay:true,enableRiveAssetCDN:false,onLoad(){player.resizeDrawingSurfaceToCanvas();ready();}});}
 }
 }
}catch{canvas.hidden=true;fallback.hidden=false;}
