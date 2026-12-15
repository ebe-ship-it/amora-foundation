(()=>{
'use strict';
const css=`
#app .scanner-stage{box-sizing:border-box;width:100%;max-width:100%;min-width:0;grid-template-columns:minmax(0,1fr);padding:clamp(10px,3vw,18px);gap:12px;overflow:hidden}
#app .scanner-stage > *{box-sizing:border-box;min-width:0;max-width:100%}
#app .scanner-frame{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:4/3;max-height:360px;margin:0;display:grid;grid-template-columns:minmax(0,1fr);place-content:center;justify-items:center;gap:8px;padding:12px;text-align:center;background:#17212b}
#app .scanner-frame:after{inset:14% 17%;border:2px solid #f4e9d5;border-radius:14px}
#app .scanner-frame > span{position:relative;z-index:0;max-width:100%;font-size:clamp(12px,3.4vw,15px);line-height:1.35;white-space:normal;overflow-wrap:anywhere;padding-inline:10%;color:#f4e9d5}
#app .scanner-frame:has(video) > :is(span,svg){visibility:hidden}
#app .scanner-stage > p{margin:0;line-height:1.45;font-size:.88rem;overflow-wrap:anywhere}
#app .scanner-stage > button{width:100%;min-height:44px;margin:0;white-space:normal}
#app .scanner-stage input[type=file]{box-sizing:border-box;width:100%;max-width:100%;min-width:0;font-size:.8rem;padding:8px}
#app .scanner-stage label{display:grid;gap:6px;min-width:0}
#app form:has(.scanner-stage){min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr)}
#app form:has(.scanner-stage) :is(input,select){min-width:0;max-width:100%;box-sizing:border-box}
#app.home-editorial-mode{--home-paper:#f8f3eb;--home-text:#3b2028;--home-muted:#57484a;--home-line:#e5d9d1;--home-card:#fffdf9;--home-accent:#731b36;--home-red:#731b36;background:var(--home-paper)}
html[data-theme=dark] #app.home-editorial-mode{--home-paper:#201a1d;--home-text:#fff0e5;--home-muted:#dac9c8;--home-line:#58434a;--home-card:#2f2529;--home-accent:#ffbacb}
#app.home-editorial-mode>.live-header{background:#fffaf3!important;color:#731b36!important;position:relative;inset:auto;min-height:64px;border-bottom:1px solid #e5d9d1;justify-content:space-between}
#app.home-editorial-mode>.live-header :is(.amora-brand,.brand-words strong,.brand-words small,.am-public-brand,.am-public-brand-words){color:#731b36!important}
#app.home-editorial-mode>.live-header :is(.amora-home-header-links,.amora-home-header-login,.am-public-center,.am-public-sign-in){display:none!important}
#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu,.theme-control){color:#731b36!important;background:transparent!important;border:1px solid #d9c5c9!important;border-radius:8px;min-height:44px;min-width:44px}
#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu){font-size:0!important;position:relative}
#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu)::after{content:'⋮';font-size:26px;line-height:1;display:block;color:#731b36}
#app.home-editorial-mode .amora-home-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);min-height:calc(100svh - 64px);padding:0;align-items:center;overflow:hidden;background:#2c3929;color:#fffaf2}
#app.home-editorial-mode .amora-home-scene{position:absolute;inset:0;width:100%;height:100%;min-height:0;z-index:-2;margin:0}
#app.home-editorial-mode .amora-home-scene img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center}
#app.home-editorial-mode .amora-home-hero::after{display:block;content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,#15241bd9 0%,#19261b94 50%,#1a281a17 100%)}
#app.home-editorial-mode .amora-home-hero-copy{position:relative;z-index:1;max-width:760px;width:100%;min-width:0;box-sizing:border-box;padding:clamp(24px,7vw,100px);gap:16px}
#app.home-editorial-mode .amora-home-hero h1{font-size:clamp(42px,7.3vw,104px)!important;line-height:1;max-width:13ch;color:#fffaf2!important;letter-spacing:-.045em}
#app.home-editorial-mode .amora-home-hero .amora-home-intro{color:#fffaf2!important;font-size:clamp(15px,2vw,20px);max-width:36ch;line-height:1.55}
#app.home-editorial-mode .amora-home-hero h1::after{background:#eacb94}
#app.home-editorial-mode .amora-home-actions{display:flex;flex-wrap:wrap;gap:10px}
#app.home-editorial-mode .amora-home-actions .amora-home-button{min-height:48px;border-radius:9px;padding:12px 18px;white-space:normal;text-align:center;font-size:14px}
#app.home-editorial-mode .amora-home-red{background:#731b36;color:#fff}
#app.home-editorial-mode .amora-home-outline{background:#fffaf2;color:#731b36;border-color:#fffaf2}
#app.home-editorial-mode .amora-home-actions .amora-home-text-link{display:none}
#app.home-editorial-mode .amora-home-mission{padding-block:clamp(42px,7vw,94px)}
#app.home-editorial-mode .amora-home-feature,#app.home-editorial-mode .amora-home-footer{background:#54182e;color:#fff8ef}
#app.home-editorial-mode .amora-home-event-art{background:#401322}
#app.home-editorial-mode .amora-home-card{border-radius:14px}
#app.home-editorial-mode .amora-home-card-icon{background:#eee2d6;color:#731b36}
#app.home-editorial-mode .amora-home-band{background:#54182e}
@media(max-width:600px){#app.home-editorial-mode .amora-home-hero::after{background:linear-gradient(0deg,#17251ce8 0%,#19261b8f 55%,#19261b30 100%)}#app.home-editorial-mode .amora-home-hero{align-items:end}#app.home-editorial-mode .amora-home-hero-copy{padding:30px 20px 52px}#app.home-editorial-mode .amora-home-actions{display:grid;grid-template-columns:minmax(0,1fr);width:100%;max-width:340px}#app.home-editorial-mode .amora-home-scene img{object-position:58% center}}
@keyframes amora-soft-reveal{from{opacity:.65;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes amora-warm-section{from{background-color:transparent}to{background-color:#a86e5810}}
@supports(animation-timeline:view()){ @media(prefers-reduced-motion:no-preference){#app.home-editorial-mode :is(.amora-home-mission,.amora-home-ways,.amora-home-feature){animation:amora-soft-reveal linear both;animation-timeline:view();animation-range:entry 0% entry 65%}#app.home-editorial-mode .amora-home-card{animation:amora-warm-section linear both;animation-timeline:view();animation-range:entry 0% cover 35%}}}
@media(prefers-reduced-motion:reduce){#app.home-editorial-mode *{animation:none!important;transition:none!important}}
`;
const style=document.createElement('style');style.id='amora-frontend-polish';style.textContent=css;document.head.append(style);
function polish(){const home=document.querySelector('#app.home-editorial-mode');if(!home)return;const first=home.querySelector('.amora-home-actions .amora-home-red');if(first&&first.getAttribute('href')==='/events'){first.setAttribute('href','/member');first.textContent='Member sign in';}const menu=home.querySelector('.workspace-menu-toggle,.am-public-menu');if(menu&&!menu.hasAttribute('aria-label'))menu.setAttribute('aria-label','Open navigation menu');}
new MutationObserver(polish).observe(document.documentElement,{childList:true,subtree:true});polish();
})();
