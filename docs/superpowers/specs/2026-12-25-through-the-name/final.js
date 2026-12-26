{
const root=document.documentElement,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=t=>t*t*(3-2*t);
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,slim=matchMedia('(max-aspect-ratio:9/10),(max-width:760px)');
const set=m=>{for(const w of m.split('-')){if(w==='day'||w==='night')root.dataset.theme=w;if(w==='brass'||w==='teal')root.dataset.tone=w}};root.dataset.theme='day';root.dataset.tone='brass';set(location.hash.slice(1));
const ps=$$('.p'),city=$('#city');let W=innerWidth,H=innerHeight,E=null,flying=true,dive=0,first=null;

/* ---------- headlines: every line fills the measure ---------- */
const fit=()=>{for(const p of ps){const ls=[...p.querySelectorAll('.l')],h=ls[0].parentElement;ls.forEach(l=>{l.style.setProperty('--s','100px');l.style.animation='none'});
 const cap=H*(p.classList.contains('hero')?(slim.matches?.105:.2):slim.matches?.075:.12);const w=ls.map(l=>l.offsetWidth);ls.forEach((l,i)=>{l.style.animation='';l.style.setProperty('--s',Math.min(h.clientWidth/w[i]*100,cap)+'px')})}};
$$('[data-split]').forEach(l=>{const t=l.textContent;l.innerHTML=`<span class="vh">${t} </span><span aria-hidden="true">${[...t].map(c=>c===' '?' ':`<i>${c}</i>`).join('')}</span>`});

/* ---------- a few words act out what they say ---------- */
const letters=(el,f)=>[...el.querySelectorAll('i')].forEach(f),acts={
 stack:el=>letters(el,(c,i)=>c.animate([{transform:`translateY(-1.35em) rotate(${i%2?9:-7}deg)`,opacity:0},{opacity:1,offset:.2},{transform:'none',offset:.6,easing:'ease-out'},{transform:'scaleY(.78)',offset:.7},{transform:'scaleY(1.05)',offset:.86},{transform:'none',opacity:1}],{duration:760,delay:260+i*48,easing:'cubic-bezier(.6,0,.9,.5)',fill:'backwards'})),
 wave:el=>letters(el,(c,i)=>c.animate([{transform:'none'},{transform:'translateY(-.16em) rotate(-6deg)'},{transform:'translateY(.03em) rotate(3deg)'},{transform:'none'}],{duration:640,delay:900+i*60,easing:'ease-in-out'})),
 fast:el=>el.animate([{transform:'translateX(-130%) skewX(-30deg)',opacity:0},{transform:'translateX(8px) skewX(-12deg)',opacity:1,offset:.5},{transform:'none'}],{duration:620,delay:700,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}),
 count(el){const t0=performance.now()+760,f=n=>{const p=clamp((n-t0)/900);el.textContent=Math.round(190*(1-(1-p)**3))+'+';if(p<1&&el.closest('.on'))requestAnimationFrame(f);else el.textContent='190+'};requestAnimationFrame(f)},
 fewer:el=>el.animate([{transform:'scaleY(1.67)'},{transform:'scaleY(1.67)',offset:.45},{transform:'none'}],{duration:1500,delay:760,easing:'cubic-bezier(.6,0,.2,1)',fill:'backwards'})};

/* ---------- the page follows the city ---------- */
const max=()=>Math.max(1,root.scrollHeight-innerHeight);let api=null; // the city's own module, once it has come
const go=i=>{if(E)return E.scrollToSection(api.SECTION_IDS[i]);const at=i/4;scrollTo({top:at*max(),behavior:still?'auto':'smooth'})};
const dots=['Arrival','Experience','Projects','Skills','Contact'].map((n,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',n);b.title=n;b.onclick=()=>go(i);$('.stops').append(b);return b});let active=-1;
const show=(ops,now)=>{root.style.setProperty('--near',clamp(ops[0]).toFixed(3));ps.forEach((p,i)=>{const was=p.classList.contains('on'),on=!flying&&ops[i]>.55;if(on===was)return;p.classList.toggle('on',on);p.classList.toggle('off',!on);p.inert=!on;
  if(on){if(!still)p.querySelectorAll('[data-act]').forEach(e=>acts[e.dataset.act](e))}else setTimeout(()=>p.classList.contains('on')||p.classList.remove('off'),420)});
 if(now!==active){active=now;dots.forEach((b,i)=>b.setAttribute('aria-current',i===now))}};
const alone=()=>{if(E)return;const T=clamp(scrollY/max())*4,i=Math.round(T);show([0,1,2,3,4].map(k=>k===i&&Math.abs(T-k)<.36?1:0),i)};
addEventListener('scroll',()=>requestAnimationFrame(alone),{passive:true});

/* ---------- opening: the city as mist, clear only through the name, then through the name itself ---------- */
const sh=$('#sheet'),g=sh.getContext('2d'),mist={};for(const k in MIST){mist[k]=new Image;mist[k].src=MIST[k]}
let ls=[],eye,prog=0,shown=0,phase='load',t0=0,dpr=1,ready=false,born=performance.now();root.classList.add('opening');const css=n=>getComputedStyle(root).getPropertyValue(n).trim();
const layout=()=>{dpr=Math.min(2,devicePixelRatio||1);sh.width=W*dpr;sh.height=H*dpr;g.fontStretch='expanded';const pad=Math.max(18,W*.05);g.font='900 100px Archivo';
 const rows=(W/H<.8?[['HARSH',.33],['VARDHAN',.33],['SINGH',.33]]:[['HARSHVARDHAN',.34],['SINGH',.6]]).map(([w,part])=>{const m=g.measureText(w),cap=m.actualBoundingBoxAscent,f=Math.min((W-pad*2)/m.width,H*.74*part/cap)*100;return{w,f,wide:m.width*f/100,cap:cap*f/100}}),gap=H*.032;let y=(H-rows.reduce((a,r)=>a+r.cap,gap*(rows.length-1)))/2-H*.015;ls=[];
 for(const r of rows){y+=r.cap;let x=(W-r.wide)/2;for(const c of r.w){const m=g.measureText(c);ls.push({c,x,y,f:r.f});if(r.w==='SINGH'&&c==='I')eye=[x+(m.actualBoundingBoxRight-m.actualBoundingBoxLeft)/2*r.f/100,y-r.cap/2];x+=m.width*r.f/100}y+=gap}};
const each=fn=>ls.forEach(l=>{g.font=`900 ${l.f}px Archivo`;g[fn](l.c,l.x,l.y)});
const cover=()=>{const i=mist[root.dataset.theme+(W/H<.75?'-tall':'')];g.fillStyle=`rgb(${css('--mist')})`;g.fillRect(0,0,W,H);if(i.complete&&i.naturalWidth){const s=Math.max(W/i.naturalWidth,H/i.naturalHeight)*1.06,w=i.naturalWidth*s,h=i.naturalHeight*s;g.imageSmoothingQuality='high';g.drawImage(i,(W-w)/2,(H-h)/2,w,h);g.fillStyle=`rgba(${css('--mist')},${root.dataset.theme==='day'?.5:.42})`;g.fillRect(0,0,W,H)}};
const sheet=n=>{if(phase==='done')return;const acc=css('--fill'),t=n-t0;let k=1,e=0,full=1,gone=0;
 if(phase==='open'){full=1-smooth(clamp(t/700));const z=clamp((t-800)/1900);e=smooth(z);k=Math.exp(z*z*Math.log(slim.matches?200:85));gone=smooth(clamp((z-.52)/.42));if(E)dive=1-smooth(clamp((t-500)/2700));if(z>=1)return arrive()}
 shown+=(prog-shown)*.075;g.setTransform(dpr,0,0,dpr,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,W,H);cover();
 g.setTransform(dpr*k,0,0,dpr*k,dpr*(eye[0]+(W/2-eye[0])*e-eye[0]*k),dpr*(eye[1]+(H/2-eye[1])*e-eye[1]*k));g.lineJoin='round';
 if(phase==='load'){g.fillStyle=acc;g.globalAlpha=.2;each('fillText');g.globalAlpha=1;g.save();g.beginPath();g.rect(0,0,W*(.04+shown*.96),H);g.clip();each('fillText');g.restore();
  if(ready&&shown>.985||n-born>6500){phase='open';t0=n;$('.wait').style.opacity=0;$('.wait').inert=true}}
 else{ // clear glass where the letters are, held in a rim of metal
  g.lineWidth=(W<700?3:5)/k;g.strokeStyle=acc;g.globalAlpha=1-gone;each('strokeText');g.globalAlpha=1;g.globalCompositeOperation='destination-out';each('fillText');g.globalCompositeOperation='source-over';if(full>0){g.fillStyle=acc;g.globalAlpha=full;each('fillText');g.globalAlpha=1}
  if(gone>0){g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-out';g.globalAlpha=gone;g.fillRect(0,0,sh.width,sh.height);g.globalAlpha=1}}
 if(phase==='open'&&sh.style.background!=='none')sh.style.background='none';requestAnimationFrame(sheet)};
const arrive=()=>{if(!flying)return;flying=false;phase='done';sh.remove();$('.wait').remove();root.classList.remove('opening');root.style.overflow='';window.landed=performance.now();if(!E)alone();else if(first)show(first.opacities,first.active);if(dive>0){const f=()=>{dive*=.9;if(dive>.002)requestAnimationFrame(f);else dive=0};f()}};
$('#skip').onclick=arrive;addEventListener('keydown',e=>{if(flying&&['Escape','Enter',' '].includes(e.key)&&e.target===document.body)arrive()});for(const k of['wheel','touchmove'])addEventListener(k,()=>flying&&performance.now()-born>1200&&arrive(),{passive:true});

/* ---------- the city itself ---------- */
const load=()=>new Promise((y,n)=>{const s=document.createElement('script');s.src='halcyon/engine.js';s.onload=()=>y(window.CITY);s.onerror=n;document.head.append(s)});
const build=async()=>{try{api=await load();const tier=window.tier=api.detectTier(api.readSignals());if(tier==='off'){prog=1;ready=true;return}
 const C=JSON.parse($('#city-content').textContent),e=await api.createEngine(city,{tier,auto:true,mood:()=>root.dataset.theme,content:api.sceneContent(C),base:'halcyon/',spacer:$('#space')},{progress:p=>prog=Math.max(prog,p),frame:f=>{if(!E)return;first=f;show(f.opacities,f.active)},error:x=>{console.warn('3D stopped',x);E=null;city.classList.remove('live');alone()}});
 const rig=inside.rig,apply=rig.apply;rig.apply=function(c,...a){apply.call(this,c,...a);if(dive>0){c.translateZ(dive*190);c.updateMatrixWorld()}};
 if(phase==='load')dive=still?0:1;else city.classList.add('fade');E=window.E=e;city.classList.add('live');
 const face=()=>{const k=Math.max(0,C.projects.findIndex(p=>p.slug===e.projects.front()));$('#pname').textContent=C.projects[k].name;$('#pcount').textContent=`${k+1} of ${C.projects.length}`};face();e.projects.listen(face);$('#prev').onclick=()=>e.projects.step(-1);$('#next').onclick=()=>e.projects.step(1);
 const cs=$$('#cats button'),lit=()=>cs.forEach((b,i)=>b.setAttribute('aria-pressed',i-1===e.skills.chosen));cs.forEach((b,i)=>b.onclick=()=>e.skills.show(i?i-1:null));e.skills.listen(lit);lit();prog=1;ready=true;window.cityReady=performance.now()}
 catch(x){console.warn('No 3D',x);prog=1;ready=true}};
addEventListener('message',e=>{if(typeof e.data!=='string')return;set(e.data);E?.setMood(root.dataset.theme)});
const menu=$('#menu'),list=$('#list'),shut=()=>{list.hidden=true;menu.setAttribute('aria-expanded','false')};menu.onclick=()=>{list.hidden=!list.hidden;menu.setAttribute('aria-expanded',String(!list.hidden))};addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){shut();menu.focus()}});addEventListener('pointerdown',e=>e.target.closest('nav')||shut());
$$('[data-go]').forEach(a=>a.onclick=e=>{e.preventDefault();shut();go(+a.dataset.go)});ps.forEach(p=>p.inert=true);
(async()=>{await Promise.race([Promise.all([document.fonts.load('900 40px Archivo'),document.fonts.load("600 16px 'Instrument Sans'"),...Object.values(mist).map(i=>i.decode().catch(()=>0))]),new Promise(r=>setTimeout(r,2500))]);
 fit();layout();root.style.overflow='hidden';addEventListener('resize',()=>{W=innerWidth;H=innerHeight;fit();if(flying)layout()});document.fonts.ready.then(fit);if(still)arrive();else requestAnimationFrame(sheet);build()})();
}
