/* Shared engine: one loop, every value is a pure function of time and scroll. */
(function(){
const q=new URLSearchParams(location.search), FILM=q.has('film');
if(q.get('sb'))document.documentElement.style.setProperty('--sb',q.get('sb')+'px');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), lerp=(a,b,t)=>a+(b-a)*t, range=(v,a,b)=>clamp((v-a)/(b-a));
const out=t=>1-Math.pow(1-t,4), inOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2, back=t=>{const c=1.5;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
const rnd=s=>{let x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const subs=[], mouse={x:0,y:0,tx:0,ty:0};
const cues=[{t:-9,i:0,d:1}];                        // every change of product, with its time
function state(t){let k=0;for(let j=0;j<cues.length;j++)if(cues[j].t<=t)k=j;const c=cues[k];return{cur:c.i,prev:k?cues[k-1].i:-1,p:t-c.t,d:c.d}}
let T=0,t0=performance.now();
function go(i,n,d){const s=state(T);i=(i+n)%n;if(i===s.cur||s.p<.35)return;cues.push({t:T,i,d:d||1})}
function run(){const s=state(T);for(const f of subs)f(T,s)}
function live(now){T=(now-t0)/1000;mouse.x+=(mouse.tx-mouse.x)*.06;mouse.y+=(mouse.ty-mouse.y)*.06;run();requestAnimationFrame(live)}
const key=(k,t)=>{if(t<=k[0][0])return k[0].slice(1);for(let j=1;j<k.length;j++)if(t<=k[j][0]){const a=k[j-1],b=k[j],e=inOut((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,n)=>lerp(v,b[n+1],e))}return k[k.length-1].slice(1)};
const Core={FILM,clamp,lerp,range,out,inOut,back,rnd,mouse,cues,state,go,key,onFrame:f=>subs.push(f),time:()=>T,
  start(plan){
    const c=document.createElement('div');c.id='cur';c.innerHTML='<svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 2.5v17l4.6-4.3 2.9 6.5 3-1.3-2.9-6.4 6.3-.4z" fill="#111" stroke="#fff" stroke-width="1.4"/></svg>';document.body.append(c);
    const imgs=[...document.images].map(i=>i.decode().catch(()=>{}));
    const ready=Promise.all([document.fonts.ready,...imgs]);
    if(FILM){document.documentElement.classList.add('film');const P=plan(),V=parent!==window&&parent.PLAN;if(V)Object.assign(P,V(P,window));P.cues.forEach(x=>cues.push({d:1,...x}));
      window.DUR=P.dur;
      window.seek=t=>{T=t;const sc=P.scroll?key(P.scroll,t)[0]:0;scrollTo(0,sc);const m=key(P.cursor,t);mouse.x=(m[0]/innerWidth-.5)*2;mouse.y=(m[1]/innerHeight-.5)*2;
        const hit=P.cues.some(x=>t>=x.t-.06&&t<x.t+.12);c.style.transform=`translate(${m[0]}px,${m[1]}px) scale(${hit?.8:1})`;run();return true};
      ready.then(()=>{seek(0);window.READY=true})}
    else{addEventListener('pointermove',e=>{mouse.tx=(e.clientX/innerWidth-.5)*2;mouse.ty=(e.clientY/innerHeight-.5)*2},{passive:true});
      ready.then(()=>{t0=performance.now();window.READY=true;requestAnimationFrame(live)})}
  },
  /* Floating pieces in three depths. set = list of file names, spots = [x%,y%,size(vmin),depth] */
  pieces(box,sets,spots,o={}){
    const all=sets.map((set,i)=>spots.map((s,k)=>{const im=new Image();im.src='img/'+set[k%set.length];im.alt='';im.className='pc';const z=s[3];
      im.style.cssText=`position:absolute;left:${s[0]}%;top:${s[1]}%;width:${s[2]}vmin;margin-left:${-s[2]/2}vmin;margin-top:${-s[2]/2}vmin;will-change:transform;visibility:hidden;filter:${z>.85?'blur('+(z*3.2).toFixed(1)+'px)':z<.3?'blur(1.6px) brightness(.93)':'drop-shadow(0 1.6vmin 1.4vmin #0003)'};z-index:${Math.round(z*10)}`;
      box.append(im);return{im,s,z,a:rnd(i*31+k)*360,w:rnd(i*17+k*3)*2-1,ph:rnd(k*7+i)*6.28}}));
    return (t,s,scroll=0)=>all.forEach((arr,i)=>arr.forEach((e,k)=>{const on=i===s.cur,off=i===s.prev&&s.p<1.3;if(!on&&!off){e.im.style.visibility='hidden';return}
      const dl=rnd(k*5+i)*.28;let y=0,sc=1,r=0;
      if(on){const q=out(range(s.p,dl+.12,dl+1.25));y=(1-q)*-(95+40*e.z);r=(1-q)*-160*e.w;sc=lerp(.7,1,q)}
      else{const q=range(s.p,dl*.6,dl*.6+.75);y=q*q*(130+30*e.z);r=q*170*e.w}
      const dx=Math.sin(t*.55+e.ph)*1.1-mouse.x*e.z*3.2,dy=Math.cos(t*.7+e.ph)*1.5-mouse.y*e.z*2.4-scroll*(40+130*e.z);
      e.im.style.visibility='visible';e.im.style.transform=`translate3d(${dx}vmin,${(y+dy).toFixed(2)}vh,0) rotate(${(e.a+t*9*e.w+r).toFixed(2)}deg) scale(${sc.toFixed(3)})`}))},
  /* Fit a word to a width by measuring it */
  fit(el,w,max=1e9){el.style.fontSize='100px';const r=el.scrollWidth||el.getBoundingClientRect().width;el.style.fontSize=Math.min(max,100*w/r)+'px'},
};
window.Core=Core;
})();
