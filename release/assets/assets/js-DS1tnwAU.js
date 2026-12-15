const D=(t="img")=>{const e=new Set;return document.querySelectorAll(t).forEach(o=>{const a=o.currentSrc||o.src||getComputedStyle(o).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];a&&e.add(a)}),Promise.all([...e].map(o=>{const a=new Image;return a.src=o,a.decode().catch(()=>{})}))},c={duration:.7,stagger:.28,delay:.15,closeSpeed:1.5,depth:100,blur:.08,fringe:.95,focus:8,wave:{duration:1.6,width:200,ripples:3,bend:240,refraction:6,glow:.16}},F=`
uniform float uWave; // Radius of the wavefront (px on screen)
uniform float uWaveAmount; // Strength of the front: 1 when it bursts out, 0 when it's gone
uniform float uWake; // Strength of the ripples it leaves behind, 0 once they've calmed down
uniform float uWaveWidth;

// The front: a bump around the wavefront
float waveFront(float r) {
  float x = (r - uWave) / uWaveWidth;
  return exp(-x * x) * uWaveAmount;
}

// The ripples behind it, fading the further behind they are
float waveRipples(float r) {
  float x = (r - uWave) / uWaveWidth;
  if (x > 0.0) return 0.0;
  return sin(x * 2.2) * exp(x / 4.0) * (1.0 - smoothstep(-1.0, 0.0, x)) * uWake;
}

float waveAt(float r) {
  return waveFront(r) + waveRipples(r);
}

// Its slope, which is how much it refracts (like a lens)
float waveSlope(float r) {
  return (waveAt(r + 1.0) - waveAt(r - 1.0)) * 0.5 * uWaveWidth;
}
`,re=`#version 300 es
in vec2 aUv;

uniform vec2 uViewport; // Viewport size in CSS px
uniform float uPerspective; // Same as the scenes' CSS perspective
uniform vec2 uOrigin; // The grid's center: the vanishing point and where the wave starts (px from the viewport center, y up)
uniform vec4 uRect; // Image center (px from the viewport center, y up) and size
uniform float uProgress; // 0 = far away, 1 = at rest
uniform float uShutter; // How far back in progress the motion blur reaches (negative when closing)
uniform float uDepth;
uniform float uBend;
${F}

out vec2 vRest; // Position at rest, from the grid's center

#define EASE(p) (1.0 - pow(1.0 - (p), 3.0)) // power3.out: rushes in, then settles

float scaleAt(float p) {
  return uPerspective / (uPerspective + uDepth * (1.0 - EASE(p)));
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  float before = clamp(p - uShutter, 0.0, 1.0);
  vec2 center = uRect.xy - uOrigin;

  // Grow the quad so it covers the image's streak (and the wave's bulge)
  float reach = length(center) + 0.5 * length(uRect.zw);
  float margin = reach * abs(1.0 - scaleAt(p) / scaleAt(before)) + uWaveAmount * uWaveWidth * 0.5 + 2.0;
  vec2 uv = (aUv - 0.5) * (1.0 + 2.0 * margin / uRect.zw) + 0.5;
  vec2 rest = center + (uv - 0.5) * uRect.zw;

  // Flying in from far away, and pushed towards the viewer where the wave rolls through
  float z = -uDepth * (1.0 - EASE(p));
  z += waveAt(length(rest) * scaleAt(p)) * uBend;

  // Same projection as CSS perspective around the grid's center, so z = 0 is pixel for pixel
  float w = (uPerspective - z) / uPerspective;
  gl_Position = vec4(
    (rest.x + uOrigin.x * w) / (uViewport.x * 0.5),
    (rest.y + uOrigin.y * w) / (uViewport.y * 0.5),
    -z / 8000.0 * w,
    w
  );

  vRest = rest;
}
`,ae=`#version 300 es
precision highp float;

uniform sampler2D uTexture;
uniform vec2 uOrigin;
uniform vec4 uRect;
uniform float uPerspective;
uniform float uProgress;
uniform float uShutter;
uniform float uDepth;
uniform float uRadius; // Border radius of the DOM tile (px)
uniform float uAlpha; // The DOM image's opacity (it's lower on hover)
uniform float uFringe;
uniform float uFocus;
uniform float uRefraction;
uniform float uGlow;
uniform vec3 uBg; // Page background color
${F}

in vec2 vRest;

out vec4 outColor;

const int MAX_SAMPLES = 16;

#define EASE(p) (1.0 - pow(1.0 - (p), 3.0))

float scaleAt(float p) {
  return uPerspective / (uPerspective + uDepth * (1.0 - EASE(p)));
}

// The image (with its rounded corners) at a position from the grid's center
vec4 image(vec2 rest, float bias) {
  vec2 local = rest - (uRect.xy - uOrigin);
  vec2 q = abs(local) - uRect.zw * 0.5 + uRadius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float mask = clamp(0.5 - d, 0.0, 1.0);
  vec3 color = texture(uTexture, local / uRect.zw + 0.5, bias).rgb;
  return vec4(color * mask, mask);
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  float far = 1.0 - EASE(p);
  float bias = uFocus * far; // Focus pull: far away images are sampled from smaller mipmaps
  float scale = scaleAt(p);
  float r = length(vRest) * scale; // On screen, from the center
  vec2 outwards = r > 0.001 ? vRest / length(vRest) : vec2(0.0);

  // The wave refracts the picture as its front passes (in px at rest)
  vec2 refraction = outwards * waveSlope(r) * uRefraction / scale;

  // Motion blur along the rush towards the viewer: the point at this pixel was further out
  // earlier, so average the image along that streak, with as many samples as it's long
  float before = clamp(p - uShutter, 0.0, 1.0);
  float streak = length(vRest) * abs(scale / scaleAt(before) - 1.0) * scale; // px on screen
  int samples = int(clamp(ceil(streak / 2.0), 1.0, float(MAX_SAMPLES)));

  vec4 sum = vec4(0.0);
  vec2 fringe = vec2(0.0); // Red leans towards the end of the streak, blue towards its start
  vec2 weights = vec2(0.0);
  for (int i = 0; i < MAX_SAMPLES; i++) {
    if (i >= samples) break;
    float t = samples > 1 ? float(i) / float(samples - 1) : 0.5;
    float q = mix(p, before, t);
    vec4 c = image(vRest * scale / scaleAt(q) + refraction, bias);
    vec2 w = vec2(1.0) + vec2(1.0, -1.0) * uFringe * (2.0 * t - 1.0);
    sum += c;
    fringe += vec2(c.r, c.b) * w;
    weights += w;
  }
  vec3 color = vec3(fringe.x / weights.x, sum.g / float(samples), fringe.y / weights.y);
  float alpha = sum.a / float(samples);

  // The wavefront lights the images up as it passes
  color += waveFront(r) * uGlow * alpha;

  // Far away images sink into the background
  color = mix(color, uBg * alpha, 0.7 * far);

  float fade = uAlpha * smoothstep(0.0, 0.15, p);
  outColor = vec4(color * fade, alpha * fade);
}
`,oe=`#version 300 es
uniform vec2 uViewport;

out vec2 vPos; // px from the viewport center, y up

void main() {
  // One triangle covering the screen
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
  vPos = (v * 2.0 - 1.0) * uViewport * 0.5;
}
`,ne=`#version 300 es
precision highp float;

uniform vec2 uOrigin;
uniform float uGlow;
${F}

in vec2 vPos;

out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 d = vPos - uOrigin;
  float r = length(d);
  vec2 around = r > 0.001 ? d / r : vec2(0.0);

  // The front wobbles a little, so it reads as bent space rather than a perfect circle
  float wobble = (noise(around * 1.6 + uWave * 0.003) - 0.5) * min(uWaveWidth * 0.5, uWave * 0.12);
  float x = (r + wobble - uWave) / (uWaveWidth * 0.5);

  // A thin bright rim with its colors slightly apart, and a soft halo
  vec3 rim = vec3(
    exp(-pow(x - 0.15, 2.0) * 6.0),
    exp(-x * x * 6.0),
    exp(-pow(x + 0.15, 2.0) * 6.0)
  );
  vec3 halo = vec3(exp(-x * x * 0.4)) * 0.2;

  // Light added on top of what's behind (alpha 0 with premultiplied blending)
  vec3 light = (rim + halo) * uWaveAmount;

  // and the ripples behind it, barely
  light += vec3(max(waveRipples(r + wobble), 0.0)) * 0.12;

  outColor = vec4(light * uGlow, 0.0);
}
`,A=24,se=900,ie=[15/255,14/255,14/255],Y=(t,e,o)=>{const a=t.createProgram();if([[t.VERTEX_SHADER,e],[t.FRAGMENT_SHADER,o]].forEach(([r,s])=>{const l=t.createShader(r);if(t.shaderSource(l,s),t.compileShader(l),!t.getShaderParameter(l,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(l));t.attachShader(a,l)}),t.linkProgram(a),!t.getProgramParameter(a,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(a));const n={},i=t.getProgramParameter(a,t.ACTIVE_UNIFORMS);for(let r=0;r<i;r++){const{name:s}=t.getActiveUniform(a,r);n[s]=t.getUniformLocation(a,s)}return{program:a,uniforms:n}},ce=(t,e)=>{const o=[],a=[];for(let r=0;r<=A;r++)for(let s=0;s<=A;s++)o.push(s/A,r/A);for(let r=0;r<A;r++)for(let s=0;s<A;s++){const l=r*(A+1)+s;a.push(l,l+1,l+A+1,l+1,l+A+2,l+A+1)}const n=t.createVertexArray();t.bindVertexArray(n),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array(o),t.STATIC_DRAW);const i=t.getAttribLocation(e,"aUv");return t.enableVertexAttribArray(i),t.vertexAttribPointer(i,2,t.FLOAT,!1,0,0),t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ELEMENT_ARRAY_BUFFER,new Uint16Array(a),t.STATIC_DRAW),{vao:n,count:a.length}},le=t=>getComputedStyle(t).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1],ue=()=>{const t=document.createElement("canvas");t.className="grid-canvas";const e=t.getContext("webgl2",{premultipliedAlpha:!0,antialias:!0});if(!e)return null;let o,a;try{o=Y(e,re,ae),a=Y(e,oe,ne)}catch(p){return console.warn(p),null}document.body.prepend(t);const n=ce(e,o.program),i=e.createVertexArray();e.useProgram(o.program);const r=o.uniforms;e.uniform1f(r.uPerspective,se),e.uniform3fv(r.uBg,ie),e.uniform1f(r.uFringe,c.fringe),e.uniform1f(r.uFocus,c.focus),e.uniform1f(r.uBend,c.wave.bend),e.uniform1f(r.uRefraction,c.wave.refraction),e.uniform1f(r.uGlow,c.wave.glow),e.uniform1f(r.uWaveWidth,c.wave.width),e.useProgram(a.program);const s=a.uniforms;e.uniform1f(s.uGlow,c.wave.glow),e.uniform1f(s.uWaveWidth,c.wave.width),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0);const l=e.getExtension("EXT_texture_filter_anisotropic"),g=new Map;let v=[];const u={radius:0,amount:0,wake:0};let T=[0,0];const U=()=>{const p=Math.min(window.devicePixelRatio,2);t.width=Math.round(window.innerWidth*p),t.height=Math.round(window.innerHeight*p),e.viewport(0,0,t.width,t.height)};U(),window.addEventListener("resize",U);const J=(p,d,m)=>{const f=document.createElement("canvas");f.width=d,f.height=m;const x=f.getContext("2d");x.imageSmoothingQuality="high";const y=p.naturalHeight/p.naturalWidth*d;x.drawImage(p,0,(m-y)/2,d,y);const b=e.createTexture();return e.bindTexture(e.TEXTURE_2D,b),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,f),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),l&&e.texParameterf(e.TEXTURE_2D,l.TEXTURE_MAX_ANISOTROPY_EXT,4),b},P=()=>{e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT);const p=[window.innerWidth,window.innerHeight];e.useProgram(a.program),e.bindVertexArray(i),e.uniform2fv(s.uViewport,p),e.uniform2fv(s.uOrigin,T),e.uniform1f(s.uWave,u.radius),e.uniform1f(s.uWaveAmount,u.amount),e.uniform1f(s.uWake,u.wake),(u.amount>0||u.wake>0)&&e.drawArrays(e.TRIANGLES,0,3),e.useProgram(o.program),e.bindVertexArray(n.vao),e.uniform2fv(r.uViewport,p),e.uniform2fv(r.uOrigin,T),e.uniform1f(r.uWave,u.radius),e.uniform1f(r.uWaveAmount,u.amount),e.uniform1f(r.uWake,u.wake),[...v].sort((d,m)=>d.progress-m.progress).forEach(d=>{e.bindTexture(e.TEXTURE_2D,d.texture),e.uniform4fv(r.uRect,d.rect),e.uniform1f(r.uDepth,c.depth),e.uniform1f(r.uProgress,d.progress),e.uniform1f(r.uShutter,d.shutter),e.uniform1f(r.uAlpha,d.alpha),e.uniform1f(r.uRadius,d.radius),e.drawElements(e.TRIANGLES,n.count,e.UNSIGNED_SHORT,0)})},ee=p=>{g.forEach(m=>e.deleteTexture(m)),g.clear();const d=Math.min(window.devicePixelRatio,2);return Promise.all([...p.querySelectorAll(".grid__item-image")].map(m=>{const f=new Image;return f.src=le(m),f.decode().then(()=>{const{width:x,height:y}=m.getBoundingClientRect();g.set(m,J(f,Math.ceil(x*d),Math.ceil(y*d)))}).catch(()=>{})})).then(()=>{v=[...g.values()].map(m=>({texture:m,rect:[0,0,1,1],progress:1,shutter:0,alpha:0,radius:0})),Object.assign(u,{radius:0,amount:1e-4,wake:0}),P(),v=[],u.amount=0,P()})};let w=null;return{prepare:ee,animate:(p,d,m)=>{const f=d==="in",x=[...p.querySelectorAll(".grid__item")],y=x.map(h=>h.querySelector(".grid__item-caption"));if(w){if(!f&&w.isIn&&w.preview===p)return w.captions.kill(),gsap.to(y,{autoAlpha:0,duration:.25,ease:"sine.in"}),v.forEach(h=>h.shutter=-Math.abs(h.shutter)),Object.assign(w,{isIn:!1,onComplete:m}),w.tl.timeScale(c.closeSpeed).reverse(),w.tl;w.tl.kill(),w.captions?.kill(),w.end()}const b=p.querySelector(".grid").getBoundingClientRect();T=[b.left+b.width/2-window.innerWidth/2,window.innerHeight/2-(b.top+b.height/2)],v=x.map(h=>{const I=h.querySelector(".grid__item-image"),N=g.get(I);if(!N)return null;const M=I.getBoundingClientRect(),V=M.left+M.width/2-window.innerWidth/2,z=window.innerHeight/2-(M.top+M.height/2);return{image:I,texture:N,rect:[V,z,M.width,M.height],distance:Math.hypot(V-T[0],z-T[1]),shutter:(f?1:-1)*c.blur/c.duration,alpha:f?1:parseFloat(getComputedStyle(I).opacity),radius:parseFloat(getComputedStyle(h).borderRadius)||0,progress:f?0:1}}).filter(Boolean);const B=Math.hypot(window.innerWidth/2+Math.abs(T[0]),window.innerHeight/2+Math.abs(T[1]))+c.wave.width*2;v.forEach(({image:h})=>h.classList.add("is-drawn")),Object.assign(u,f?{radius:0,amount:0,wake:0}:{radius:B,amount:0,wake:0}),P(),gsap.ticker.add(P);const S={preview:p,isIn:f,onComplete:m,captions:null};S.end=()=>{gsap.ticker.remove(P),S.onComplete?.(),v.forEach(({image:h})=>h.classList.remove("is-drawn")),v=[],Object.assign(u,{amount:0,wake:0}),P(),w===S&&(w=null)};const X=Math.max(...v.map(({distance:h})=>h))||1,te=c.delay+c.stagger+c.duration,G=h=>(1-(v[h]?.distance??X)/X)*c.stagger;return S.tl=gsap.timeline({paused:!0,onComplete:S.end,onReverseComplete:S.end}).fromTo(u,{radius:0},{radius:B,duration:c.wave.duration,ease:"power2.out"},0).fromTo(u,{amount:0},{amount:1,duration:.12,ease:"power1.out"},0).to(u,{amount:0,duration:c.wave.duration-.12,ease:"power1.in"},.12).fromTo(u,{wake:0},{wake:c.wave.ripples,duration:.2,ease:"power1.out"},0).to(u,{wake:0,duration:te-.2,ease:"sine.inOut"},.2).fromTo(v,{progress:0},{progress:1,duration:c.duration,ease:"none",stagger:G},c.delay),w=S,f?(S.tl.play(),S.captions=gsap.fromTo(y,{autoAlpha:0,y:8},{autoAlpha:1,y:0,duration:.5,ease:"sine",stagger:G,delay:c.delay+c.duration*.8})):(S.captions=gsap.to(y,{autoAlpha:0,duration:.25,ease:"sine.in"}),S.tl.progress(1,!0).timeScale(c.closeSpeed).reverse()),S.tl}}};gsap.registerPlugin(ScrollTrigger,ScrollSmoother,SplitText);const R=window.matchMedia("(prefers-reduced-motion: reduce)").matches,W=ScrollSmoother.create({smooth:R?0:1,effects:!R,normalizeScroll:{allowNestedScroll:!0}}),C=document.querySelector(".scene-wrapper"),q=document.querySelector(".frame");let _=!1,L=null;const k=R?null:ue(),O=new Map,E={spread:.05,maxSpread:180,lean:.006,maxLean:20,stiffness:120,damping:14,spin:.12,spinSmoothing:.6,spinInertia:.35},pe=(t,e)=>{const o=360/t;return Array.from({length:t},(a,n)=>`rotateY(calc(${n*o}deg + var(--spin, 0deg))) translateZ(calc(${e}px + var(--spread, 0px) + var(--spin-spread, 0px)))`)},de=t=>{const e=t.closest(".scene"),o=parseFloat(e.dataset.radius)||500,a=t.querySelectorAll(".carousel__cell"),n=pe(a.length,o);a.forEach((i,r)=>{i.style.transform=n[r]})},fe=t=>{const e=t.closest(".scene"),o=t.querySelectorAll(".card"),a=e.querySelector(".scene__title span"),i=O.get(a)?.chars||[],r=R?1/3:1;return t._timeline=gsap.timeline({defaults:{ease:"sine.inOut"},scrollTrigger:{trigger:e,start:"top bottom",end:"bottom top",scrub:!0}}),t._timeline.fromTo(t,{rotationY:-90+90*r},{rotationY:-90-90*r},0).fromTo(t,{rotationZ:3*r,rotationX:3*r},{rotationZ:-3*r,rotationX:-3*r},0).fromTo(o,{filter:"brightness(250%)"},{filter:"brightness(80%)",ease:"power3"},0).fromTo(o,{rotationZ:10*r},{rotationZ:-10*r,ease:"none"},0),i.length>0&&j(i,"in",{scrollTrigger:{trigger:e,start:"top center",toggleActions:"play none none reverse"}}),t._timeline},me=()=>{document.querySelectorAll(".scene__title span, .preview__title span, .preview__close").forEach(t=>{const e=SplitText.create(t,{type:"words, chars",charsClass:"char",aria:t.hasAttribute("aria-label")?"hidden":"auto"});O.set(t,e)})},he=t=>{if(k){k.animate(t,"in");return}gsap.fromTo(t.querySelectorAll(".grid__item"),{autoAlpha:0},{autoAlpha:1,duration:.6,ease:"sine",stagger:.03})},ge=t=>{const e=()=>gsap.set(t,{pointerEvents:"none",autoAlpha:0});return k?k.animate(t,"out",e):gsap.to(t.querySelectorAll(".grid__item"),{autoAlpha:0,duration:.4,ease:"sine.in",onComplete:e})},ve=t=>(t.reversed()?t.time():t.duration()-t.time())/Math.abs(t.timeScale()),Z=t=>{const e=t.closest(".scene"),o=e?.querySelector(".carousel"),a=o?.querySelectorAll(".card"),n=t.querySelector("span"),i=O.get(n)?.chars||[];return{wrapper:e,carousel:o,cards:a,span:n,chars:i}},we=t=>{const e=`#${t.id}`,a=document.querySelector(`.scene__title a[href="${e}"]`)?.closest(".scene__title");return{...Z(a),titleEl:a}},j=(t,e="in",o={})=>{const a={autoAlpha:e==="in"?1:0,duration:.02,ease:"none",stagger:{each:.04,from:e==="in"?"start":"end"},...o};gsap.fromTo(t,{autoAlpha:e==="in"?0:1},a)},K=(t,e="in",o=".preview__title span, .preview__close")=>{t.querySelectorAll(o).forEach(a=>{const n=O.get(a)?.chars||[];j(n,e)})},Q=(t,e,o)=>{gsap.timeline({defaults:{duration:.5,ease:"power1.inOut"},onComplete:o}).to(C,{autoAlpha:e?0:1},0).to(q,{autoAlpha:e?0:1},0).to(t,{autoAlpha:e?1:0,pointerEvents:e?"auto":"none"},0)},Se=t=>{if(t.preventDefault(),_)return;_=!0;const e=t.currentTarget,{wrapper:o,carousel:a,cards:n,chars:i}=Z(e),r=e.querySelector("a")?.getAttribute("href"),s=document.querySelector(r);L=s,W.paused(!0);const l=()=>{_=!1,s.querySelector(".preview__close").focus({preventScroll:!0})};(k?k.prepare(s):D(`${r} .grid__item-image`)).then(()=>{if(R){Q(s,!0,l);return}const v=W.offset(o,"center center");ScrollTrigger.getAll().forEach(u=>u.disable(!1)),gsap.killTweensOf(i),gsap.timeline({defaults:{duration:1.5,ease:"power2.inOut"},onComplete:()=>{ScrollTrigger.getAll().forEach(u=>u.enable()),a._timeline.scrollTrigger.scroll(v),l()}}).to(W,{scrollTop:v}).to(q,{autoAlpha:0,duration:.6,ease:"power1.inOut"},0).to(i,{autoAlpha:0,duration:.02,ease:"none",stagger:{each:.04,from:"end"}},0).to(a,{rotationX:90,rotationY:-360,z:-2e3},0).to(a,{duration:2.5,ease:"power3.inOut",z:1500,rotationZ:270,onComplete:()=>gsap.set(C,{autoAlpha:0})},.7).to(n,{rotationZ:0},0).add(()=>{gsap.set(s,{pointerEvents:"auto",autoAlpha:1}),he(s),K(s,"in")},"<+=1.9")})},$=t=>{if(_||!t)return;_=!0,L=null,document.activeElement.blur();const{carousel:e,cards:o,chars:a,titleEl:n}=we(t),i=()=>{W.paused(!1),_=!1,n.querySelector("a").focus({preventScroll:!0})};if(R){Q(t,!1,i);return}K(t,"out");const r=ge(t);gsap.set(C,{autoAlpha:1}),gsap.timeline({delay:Math.max(ve(r)-.2,0),defaults:{duration:1.3,ease:"expo"},onComplete:i}).to(q,{autoAlpha:1,duration:.8,ease:"power1.inOut"},0).fromTo(a,{autoAlpha:0},{autoAlpha:1,duration:.02,ease:"none",stagger:{each:.04,from:"start"}}).fromTo(e,{z:-550,rotationX:0,rotationY:-720,rotationZ:0,yPercent:300},{rotationY:-90,yPercent:0},0).fromTo(o,{autoAlpha:0},{autoAlpha:1},.3)},Ae=()=>{document.querySelectorAll(".scene__title").forEach(t=>{t.addEventListener("click",Se)}),document.querySelectorAll(".preview__close").forEach(t=>{t.addEventListener("click",e=>$(e.currentTarget.closest(".preview")))}),window.addEventListener("keydown",t=>{t.key==="Escape"&&$(L)})},Ee=()=>{document.querySelectorAll(".carousel").forEach(t=>{de(t),fe(t)})},H=(t,e)=>{const o={spread:{value:0,velocity:0},lean:{value:0,velocity:0}};let a=!0;return(n,i)=>{const r={spread:Math.min(Math.abs(n)*E.spread,E.maxSpread),lean:gsap.utils.clamp(-20,E.maxLean,-n*E.lean)};let s=!1;Object.entries(o).forEach(([l,g])=>{g.velocity+=(E.stiffness*(r[l]-g.value)-E.damping*g.velocity)*i,g.value+=g.velocity*i,(Math.abs(r[l]-g.value)>.01||Math.abs(g.velocity)>.01)&&(s=!0)}),!(!s&&a)&&(a=!s,a&&(o.spread.value=o.lean.value=0),t.style.setProperty(`--${e}spread`,`${o.spread.value}px`),t.style.setProperty(`--${e}lean`,`${o.lean.value}deg`))}},ye=()=>{const t=H(C,""),e=[...document.querySelectorAll(".carousel")].map(o=>({carousel:o,update:H(o,"spin-"),last:0}));gsap.ticker.add((o,a)=>{const n=Math.min(a/1e3,.03333333333333333),i=_||L;t(i?0:W.getVelocity(),n),e.forEach(r=>{const s=r.carousel._spin.value,l=a>0?(s-r.last)/a*1e3:0;r.last=s,r.update(i?0:-l/E.spin,n)})})},_e=()=>{const t=[...document.querySelectorAll(".carousel")];let e=null,o=!1;t.forEach(n=>{n._spin={value:0,target:0},n._spinTo=gsap.quickTo(n._spin,"value",{duration:E.spinSmoothing,ease:"power3",onUpdate:()=>n.style.setProperty("--spin",`${n._spin.value}deg`)})});const a=n=>{!e||_||L||(o=!0,e._spin.target+=n*E.spin,e._spinTo(e._spin.target))};ScrollTrigger.observe({target:C,type:"pointer,touch",lockAxis:!0,dragMinimum:4,onPress:n=>{e=n.event.target.closest(".scene")?.querySelector(".carousel")??null},onDragStart:()=>document.body.classList.add("is-dragging"),onChangeX:n=>a(n.deltaX),onDragEnd:n=>{document.body.classList.remove("is-dragging"),Math.abs(n.velocityX)>Math.abs(n.velocityY)&&a(n.velocityX*E.spinInertia)}}),window.addEventListener("pointerdown",()=>o=!1,!0),window.addEventListener("click",n=>{o&&(n.preventDefault(),n.stopPropagation(),o=!1)},!0)},Te=()=>{me(),Ee(),Ae(),_e(),R||ye()};Promise.all([D(".card__face"),document.fonts.ready]).then(()=>{document.body.classList.remove("loading"),Te(),D(".grid__item-image")});
