// Imported only by the signed-out homepage, after the DOM is visible.
export async function startPublicMotion(root,{e,reducedMotion,isCurrent}){
 if(reducedMotion()||!isCurrent())return ()=>{};
 const [animation,scroll]=await Promise.all([import("gsap"),import("gsap/ScrollTrigger")]);
 if(reducedMotion()||!isCurrent())return ()=>{};
 const gsap=animation.gsap||animation.default,ScrollTrigger=scroll.ScrollTrigger||scroll.default;
 gsap.registerPlugin(ScrollTrigger);
 const heading=root.querySelector(".amora-home-hero h1"),photo=root.querySelector(".amora-home-scene img");
 const original=heading?.textContent||"";
 let context,observer,words=[];
 function restore(){if(heading&&original){heading.replaceChildren(original);heading.removeAttribute("aria-label");}root.classList.remove("js-reveal");}
 try{
  root.classList.add("js-reveal");
  if(heading&&original){
   const content=[];original.split(/\s+/).forEach((word,i)=>{if(i)content.push(" ");const span=e("span",word,"am-hero-word");words.push(span);content.push(span);});
   heading.replaceChildren(...content);heading.setAttribute("aria-label",original);
  }
  context=gsap.context(()=>{},root);
  context.add(()=>{
   if(words.length)gsap.from(words,{y:24,opacity:0,duration:.6,stagger:.06,ease:"power2.out"});
   if(photo)gsap.fromTo(photo,{scale:1.08},{scale:1,duration:1.6,ease:"power2.out",clearProps:"scale"});
   const precise=window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
   if(photo&&precise){
    gsap.set(photo,{blockSize:"109%"});
    gsap.to(photo,{yPercent:-8,ease:"none",scrollTrigger:{trigger:root.querySelector(".amora-home-hero"),start:"top top",end:"bottom top",scrub:true}});
   }
   for(const section of root.querySelectorAll(".amora-home-mission, .amora-home-feature")){
    gsap.from(section,{y:24,opacity:0,duration:.6,ease:"power2.out",scrollTrigger:{trigger:section,start:"top 85%",once:true}});
   }
   const cards=root.querySelectorAll(".amora-home-card");
   if(cards.length)gsap.from(cards,{y:24,opacity:0,duration:.6,stagger:.08,ease:"power2.out",scrollTrigger:{trigger:root.querySelector(".amora-home-ways"),start:"top 85%",once:true}});
  });
  const news=[...root.querySelectorAll(".amora-home-news")],seen=new WeakSet();
  const reveal=()=>{if(!isCurrent()||reducedMotion())return;for(const region of news){if(region.hidden||seen.has(region))continue;seen.add(region);context.add(()=>gsap.from(region,{y:16,opacity:0,duration:.45,ease:"power2.out",scrollTrigger:{trigger:region,start:"top 90%",once:true}}));}};
  if(typeof MutationObserver==="function"){observer=new MutationObserver(reveal);for(const region of news)observer.observe(region,{attributes:true,attributeFilter:["hidden"],childList:true});}reveal();
 }catch(error){observer?.disconnect();context?.revert();restore();throw error;}
 return ()=>{observer?.disconnect();context?.revert();restore();};
}
