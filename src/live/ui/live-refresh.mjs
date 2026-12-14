// Schedule data-only refreshes. Caller owns queries, DOM patching, and stale-result guards.
export function startLiveRefresh(refreshFn,{every=20000}={}){
 let timer=null,stopped=false,running=false,lastInteraction=Date.now(),pending=false;
 const interval=()=>Date.now()-lastInteraction>=300000?60000:every;
 const available=()=>document.visibilityState==="visible"&&navigator.onLine;
 const clear=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
 const schedule=()=>{clear();if(!stopped&&available()&&!running)timer=setTimeout(()=>void tick(),interval());};
 async function tick(){
  clear();if(stopped||!available())return;
  if(running){pending=true;return;}
  running=true;
  try{await refreshFn();}catch{/* Keep existing content on temporary network failure. */}
  finally{running=false;if(stopped)return;if(pending){pending=false;if(available()){void tick();return;}}schedule();}
 }
 const wake=()=>{if(available())void tick();else{pending=false;clear();}};
 const interact=()=>{const idle=Date.now()-lastInteraction>=300000;lastInteraction=Date.now();if(idle)schedule();};
 const events=["click","keydown","touchstart"];
 for(const event of events)document.addEventListener(event,interact,{passive:true});
 document.addEventListener("visibilitychange",wake);
 window.addEventListener("online",wake);
 window.addEventListener("offline",wake);
 schedule();
 return ()=>{stopped=true;pending=false;clear();for(const event of events)document.removeEventListener(event,interact);document.removeEventListener("visibilitychange",wake);window.removeEventListener("online",wake);window.removeEventListener("offline",wake);};
}
