
"use strict";
/* ===================== WEATHER ENGINE ===================== */
(function(){
if(typeof WEATHER_DEFS==="undefined"||typeof state==="undefined")return;
const TAU=Math.PI*2;
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const rm=matchMedia("(prefers-reduced-motion: reduce)");
const FX_KEY="max_click_simulator_weather_fx";
let fxOn=read(FX_KEY)!=="off";

const SCHED={
  windy: {w:28,min:60,max:110,txt:"#1f8f7a"},
  rainy: {w:26,min:70,max:120,txt:"#2a64b8"},
  frozen:{w:20,min:60,max:100,txt:"#1d86b8"},
  stormy:{w:16,min:50,max:85, txt:"#5a45c9"},
  fog:   {w:22,min:60,max:100,txt:"#5d7388"},
  snowy: {w:18,min:70,max:120,txt:"#3b7fb5"},
  sunny: {w:18,min:70,max:120,txt:"#c08a00"},
  heatwave:{w:10,min:60,max:100,txt:"#d2491f"},
  // RARE: aurora < meteor in rarity order  aurora (rare) > goldshower (rarer) > rainbowshower (rarest)
  meteor:{w:5,  min:50,max:85, txt:"#ff9a4d"},
  aurora:{w:6,  min:60,max:100,txt:"#128a5c"},
  goldshower:{w:2.5,min:50,max:80,txt:"#b8860b"},
  rainbowshower:{w:.7,min:45,max:70,txt:"#c23fb0"},
  heavenly:{w:.03,min:45,max:60,txt:"#b58a00"}
};
const WX={manual:false,sid:0,type:null,phase:"clear",level:0,target:0,until:0,nextAt:performance.now()+rand(12000,28000),pending:null,wind:0,gust:.4,last:null,ls:0,dirty:false,cardOn:false};

/* ---------- DOM ---------- */
const back=document.createElement("canvas");back.id="wx-back";
const front=document.createElement("canvas");front.id="wx-front";
back.setAttribute("aria-hidden","true");front.setAttribute("aria-hidden","true");
document.body.insertBefore(back,document.body.firstChild);
document.body.append(front);
const bctx=back.getContext("2d"),fctx=front.getContext("2d");
const wxStatus=document.createElement("span");wxStatus.id="weather-status";
const mutStatus=document.createElement("span");mutStatus.id="mutation-status";mutStatus.hidden=true;
$("power-income").after(wxStatus,mutStatus);
const frameEl=$("max-frame");

/* ---------- sizing ---------- */
let W=innerWidth,H=innerHeight,DPR=1;
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;
  for(const c of [back,front]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR)}
  bctx.setTransform(DPR,0,0,DPR,0,0);fctx.setTransform(DPR,0,0,DPR,0,0);
  sizeRain();sizeSnow();sizeWind();initClouds();buildStars();buildFrost();
}

/* ---------- helpers ---------- */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gust(t){return clamp(.5+.5*(Math.sin(t*.55)*.55+Math.sin(t*1.27+1.7)*.3+Math.sin(t*2.9+.4)*.15),0,1)}

/* ---------- clouds ---------- */
const PAL={gold:{hi:[255,246,205],lo:[214,170,80]},light:{hi:[255,255,255],lo:[176,190,206]},mid:{hi:[178,188,200],lo:[92,104,120]},dark:{hi:[98,104,124],lo:[22,26,40]},ice:{hi:[255,255,255],lo:[184,210,236]}};
const WX_PAL={windy:"light",rainy:"mid",frozen:"ice",stormy:"dark",aurora:"dark",fog:"light",meteor:"dark",goldshower:"gold",rainbowshower:"light",snowy:"ice",sunny:"light",heatwave:"light"};
const CLOUD_SPEED={windy:70,rainy:22,frozen:12,stormy:48,aurora:5,fog:9,meteor:0,goldshower:16,rainbowshower:14,snowy:10,sunny:0,heatwave:0};
const CLOUD_ALPHA={windy:.6,rainy:.95,frozen:.75,stormy:1,aurora:0,fog:.5,meteor:0,goldshower:.62,rainbowshower:.55,snowy:.7,sunny:0,heatwave:0};
const cloudSets={};
function makeCloud(p,seed){
  const c=document.createElement("canvas");c.width=640;c.height=300;const g=c.getContext("2d");const r=rng(seed);
  const n=16,puffs=[];
  for(let i=0;i<n;i++){const t=i/(n-1),bump=Math.sin(t*Math.PI),rad=34+r()*40+bump*40;puffs.push({x:60+t*520+(r()-.5)*30,y:215-bump*60-r()*34-rad*.25,r:rad})}
  for(const q of puffs){
    const gr=g.createRadialGradient(q.x,q.y+q.r*.25,q.r*.1,q.x,q.y+q.r*.25,q.r);
    gr.addColorStop(0,`rgba(${p.lo},.95)`);gr.addColorStop(1,`rgba(${p.lo},0)`);
    g.fillStyle=gr;g.beginPath();g.arc(q.x,q.y+q.r*.25,q.r,0,TAU);g.fill();
  }
  for(const q of puffs){
    const cx=q.x-q.r*.12,cy=q.y-q.r*.28,gr=g.createRadialGradient(cx,cy,q.r*.05,cx,cy,q.r*.85);
    gr.addColorStop(0,`rgba(${p.hi},.9)`);gr.addColorStop(.6,`rgba(${p.hi},.35)`);gr.addColorStop(1,`rgba(${p.hi},0)`);
    g.fillStyle=gr;g.beginPath();g.arc(cx,cy,q.r*.85,0,TAU);g.fill();
  }
  g.globalCompositeOperation="destination-in";
  const m=g.createLinearGradient(0,0,0,300);m.addColorStop(0,"#000");m.addColorStop(.72,"#000");m.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=m;g.fillRect(0,0,640,300);
  return c;
}
function cloudSet(pal){return cloudSets[pal]||(cloudSets[pal]=[makeCloud(PAL[pal],11),makeCloud(PAL[pal],23),makeCloud(PAL[pal],37)])}
let clouds=[];
function initClouds(){
  clouds=[];const n=clamp(Math.round(W/150),7,16),k=clamp(W/1100,.7,1.5);
  for(let i=0;i<n;i++){const layer=Math.random();clouds.push({layer,sc:(.55+layer*.75+rand(0,.25))*k,x:rand(-300,W),y:rand(-.22,.12)*H+layer*H*.13,a:.55+layer*.45,sp:.35+layer*.9,v:Math.floor(rand(0,3))})}
  clouds.sort((a,b)=>a.layer-b.layer);
}
function drawClouds(dt,lv,type){
  const aMul=CLOUD_ALPHA[type];if(!aMul)return;
  const set=cloudSet(WX_PAL[type]),speed=CLOUD_SPEED[type]*(1+WX.wind*1.2);
  for(const c of clouds){
    const w=640*c.sc;c.x+=speed*c.sp*dt;if(c.x>W+w*.2)c.x=-w*1.1;
    const a=lv*c.a*aMul;if(a<.01)continue;
    bctx.globalAlpha=a;bctx.drawImage(set[c.v],c.x,c.y,w,w*.47);
  }
  bctx.globalAlpha=1;
}

/* ---------- sky tint ---------- */
const SKY={
  windy:["rgba(105,150,172,.5)","rgba(160,198,212,.28)","rgba(215,235,240,.12)"],
  rainy:["rgba(58,72,92,.62)","rgba(92,108,126,.45)","rgba(120,138,155,.32)"],
  frozen:["rgba(100,158,212,.55)","rgba(160,202,238,.4)","rgba(215,236,252,.3)"],
  stormy:["rgba(20,24,38,.82)","rgba(42,48,66,.66)","rgba(66,74,94,.5)"],
  aurora:["rgba(2,5,20,.95)","rgba(5,14,38,.9)","rgba(8,24,46,.8)"],
  fog:["rgba(188,199,210,.55)","rgba(206,215,224,.5)","rgba(226,232,238,.42)"],
  meteor:["rgba(4,6,22,.93)","rgba(10,14,40,.86)","rgba(22,24,56,.72)"],
  snowy:["rgba(150,180,215,.5)","rgba(196,216,238,.4)","rgba(232,243,252,.3)"],
  sunny:["rgba(255,214,102,.34)","rgba(255,232,150,.24)","rgba(255,246,208,.16)"],
  heatwave:["rgba(255,146,72,.3)","rgba(255,180,104,.21)","rgba(255,220,164,.14)"],
  goldshower:["rgba(255,170,30,.46)","rgba(255,203,86,.34)","rgba(255,232,150,.26)"],
  rainbowshower:["rgba(84,146,232,.46)","rgba(172,142,236,.32)","rgba(255,192,222,.26)"]
};
function drawSky(lv,type){
  const s=SKY[type],g=bctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,s[0]);g.addColorStop(.55,s[1]);g.addColorStop(1,s[2]);
  bctx.globalAlpha=lv;bctx.fillStyle=g;bctx.fillRect(0,0,W,H);bctx.globalAlpha=1;
}

/* ---------- aurora ---------- */
let strips=null;
function makeStrip(h1,h2){
  const c=document.createElement("canvas");c.width=8;c.height=256;const g=c.getContext("2d"),gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,`hsla(${h2},100%,60%,0)`);gr.addColorStop(.35,`hsla(${h2},95%,60%,.16)`);
  gr.addColorStop(.7,`hsla(${(h1+h2)/2},100%,58%,.42)`);gr.addColorStop(.93,`hsla(${h1},100%,64%,.85)`);gr.addColorStop(1,`hsla(${h1},100%,70%,0)`);
  g.fillStyle=gr;g.fillRect(0,0,8,256);return c;
}
const RIBS=[{s:0,y:.34,h:.32,sp:.22,ph:0,al:.85},{s:1,y:.27,h:.28,sp:.3,ph:2.1,al:.7},{s:2,y:.4,h:.22,sp:.17,ph:4.3,al:.5}];
let stars=[],shoot=null;
function buildStars(){stars=[];const n=clamp(Math.round(W*H/9000),60,200);for(let i=0;i<n;i++)stars.push({x:rand(0,W),y:rand(0,H*.75),r:rand(.7,1.7),ph:rand(0,TAU),sp:rand(.8,2.6)})}
function drawAurora(t,dt,lv){
  if(!strips)strips=[makeStrip(135,285),makeStrip(165,255),makeStrip(310,200)];
  // stars
  bctx.fillStyle="#fff";
  for(const s of stars){const tw=.5+.5*Math.sin(t*s.sp+s.ph);bctx.globalAlpha=lv*(.25+.75*tw*tw);bctx.fillRect(s.x,s.y,s.r,s.r)}
  if(!shoot&&Math.random()<dt*.12&&!rm.matches)shoot={x:rand(W*.1,W*.8),y:rand(0,H*.25),vx:rand(420,700),vy:rand(160,300),life:0};
  if(shoot){
    shoot.life+=dt;shoot.x+=shoot.vx*dt;shoot.y+=shoot.vy*dt;
    const a=Math.max(0,1-shoot.life/.9)*lv;
    if(a<=0)shoot=null;else{
      const L=70,k=Math.hypot(shoot.vx,shoot.vy),g=bctx.createLinearGradient(shoot.x,shoot.y,shoot.x-shoot.vx/k*L,shoot.y-shoot.vy/k*L);
      g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(1,"rgba(255,255,255,0)");
      bctx.globalAlpha=1;bctx.strokeStyle=g;bctx.lineWidth=1.6;bctx.beginPath();bctx.moveTo(shoot.x,shoot.y);bctx.lineTo(shoot.x-shoot.vx/k*L,shoot.y-shoot.vy/k*L);bctx.stroke();
    }
  }
  bctx.globalCompositeOperation="lighter";
  const pulse=.6+.4*Math.sin(t*.35);
  let g=bctx.createRadialGradient(W*.5,H*.28,0,W*.5,H*.28,Math.max(W,H)*.65);
  g.addColorStop(0,`rgba(60,255,170,${.16*pulse})`);g.addColorStop(.5,`rgba(90,100,255,${.07*pulse})`);g.addColorStop(1,"rgba(0,0,0,0)");
  bctx.globalAlpha=lv;bctx.fillStyle=g;bctx.fillRect(0,0,W,H);
  const step=W>1400?8:6,cw=step+1.5;
  for(const rb of RIBS){
    const strip=strips[rb.s],al=lv*rb.al;
    for(let x=-8;x<W+8;x+=step){
      const u=x/W,wav=Math.sin(u*5.2+t*rb.sp+rb.ph)*.045+Math.sin(u*11.3-t*rb.sp*1.7+rb.ph*2)*.018+Math.sin(u*2.1+t*.11)*.04;
      const baseY=H*(rb.y+wav),hh=H*rb.h*(.6+.4*(.5+.5*Math.sin(u*9+t*.6+rb.ph*2)));
      bctx.globalAlpha=al*(.55+.45*Math.sin(u*37+t*2.4+rb.ph));
      bctx.drawImage(strip,0,0,8,256,x,baseY-hh,cw,hh);
    }
  }
  g=bctx.createLinearGradient(0,H,0,H*.6);
  g.addColorStop(0,`rgba(70,255,190,${.14*pulse})`);g.addColorStop(1,"rgba(70,255,190,0)");
  bctx.globalAlpha=lv;bctx.fillStyle=g;bctx.fillRect(0,H*.6,W,H*.4);
  bctx.globalCompositeOperation="source-over";bctx.globalAlpha=1;
}

/* ---------- rain ---------- */
const RAIN=[],SPL=[];let rainN=0;
function sizeRain(){rainN=clamp(Math.round(W*H/2300),220,950);while(RAIN.length<rainN)RAIN.push({on:false,x:0,y:0,z:0,v:0,len:0,g:0})}
function dropReset(d,init,storm){
  d.z=Math.random();d.x=rand(-W*.2,W*1.15);d.y=init?rand(-H,H*.9):rand(-80,-5);
  d.v=(430+d.z*620)*(storm?1.2:1);d.len=(9+d.z*20)*(storm?1.25:1);d.g=H*(.78+.22*d.z)+rand(-6,6);d.on=true;
}
function drawRain(dt,lv,storm){
  const want=Math.round(rainN*lv*(storm?1:.55)),slant=storm?(.18+WX.wind*.55):(.05+WX.wind*.2),k=Math.hypot(slant,1);
  const paths=[new Path2D(),new Path2D(),new Path2D()];
  for(let i=0;i<RAIN.length;i++){
    const d=RAIN[i];
    if(!d.on){if(i<want)dropReset(d,true,storm);else continue}
    d.x+=d.v*slant*dt;d.y+=d.v*dt;
    if(d.y>=d.g){
      if(d.z>.2&&SPL.length<160)SPL.push({x:d.x,y:d.g,z:d.z,age:0});
      if(i<want)dropReset(d,false,storm);else{d.on=false;continue}
    }
    const p=paths[d.z<.34?0:d.z<.67?1:2];
    p.moveTo(d.x,d.y);p.lineTo(d.x-d.len*slant/k,d.y-d.len/k);
  }
  const cols=storm?["rgba(205,218,240,.26)","rgba(215,228,248,.4)","rgba(230,240,255,.58)"]:["rgba(190,208,232,.22)","rgba(200,218,240,.34)","rgba(215,230,248,.52)"];
  const lw=[.7,1,1.5];fctx.lineCap="round";
  for(let b=0;b<3;b++){fctx.strokeStyle=cols[b];fctx.lineWidth=lw[b];fctx.stroke(paths[b])}
  for(let i=SPL.length-1;i>=0;i--){
    const s=SPL[i];s.age+=dt;
    if(s.age>.38){SPL[i]=SPL[SPL.length-1];SPL.pop();continue}
    const r=2+s.age*60*(.5+s.z),a=(1-s.age/.38)*.5*(.4+.6*s.z);
    fctx.strokeStyle=`rgba(215,228,245,${a})`;fctx.lineWidth=1;fctx.beginPath();fctx.ellipse(s.x,s.y,r,r*.3,0,0,TAU);fctx.stroke();
  }
  const mg=fctx.createLinearGradient(0,H*.7,0,H);
  mg.addColorStop(0,"rgba(190,205,222,0)");mg.addColorStop(1,`rgba(190,205,222,${(storm?.3:.22)*lv})`);
  fctx.fillStyle=mg;fctx.fillRect(0,H*.7,W,H*.3);
}

/* ---------- snow / frost ---------- */
const SNOW=[];let snowN=0,flakeSprite=null,frost=null;
function sizeSnow(){snowN=clamp(Math.round(W*H/5200),140,460);while(SNOW.length<snowN)SNOW.push({on:false,x:0,y:0,z:0,r:0,vy:0,ph:0,sw:0,big:false})}
function makeFlake(){
  const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d"),gr=g.createRadialGradient(16,16,0,16,16,16);
  gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.35,"rgba(255,255,255,.95)");gr.addColorStop(.55,"rgba(232,245,255,.8)");gr.addColorStop(.78,"rgba(150,195,235,.35)");gr.addColorStop(1,"rgba(150,195,235,0)");
  g.fillStyle=gr;g.fillRect(0,0,32,32);return c;
}
function flakeReset(f,init){f.z=Math.random();f.r=1.3+f.z*f.z*4.2;f.x=rand(-40,W+40);f.y=init?rand(-H,H):rand(-40,-5);f.vy=22+f.z*52+rand(-6,6);f.ph=rand(0,TAU);f.sw=8+f.z*26;f.big=f.z>.9;f.on=true}
function drawSnow(t,dt,lv){
  if(!flakeSprite)flakeSprite=makeFlake();
  const want=Math.round(snowN*lv);
  for(let i=0;i<SNOW.length;i++){
    const f=SNOW[i];
    if(!f.on){if(i<want)flakeReset(f,true);else continue}
    f.y+=f.vy*dt;f.x+=(Math.sin(t*.8+f.ph)*f.sw+WX.wind*60*(.4+f.z))*dt;
    if(f.y>H+12||f.x>W+60||f.x<-60){if(i<want)flakeReset(f,false);else{f.on=false;continue}}
    const s=f.r*3.2;fctx.globalAlpha=.45+.5*f.z;fctx.drawImage(flakeSprite,f.x-s/2,f.y-s/2,s,s);
    if(f.big){
      fctx.globalAlpha=.9;fctx.strokeStyle="rgba(255,255,255,.95)";fctx.lineWidth=1.1;fctx.beginPath();
      const a0=t*.3+f.ph,L=f.r*2.6;
      for(let j=0;j<3;j++){const a=a0+j*Math.PI/3;fctx.moveTo(f.x-Math.cos(a)*L,f.y-Math.sin(a)*L);fctx.lineTo(f.x+Math.cos(a)*L,f.y+Math.sin(a)*L)}
      fctx.stroke();
    }
  }
  fctx.globalAlpha=1;
}
function buildFrost(){
  const c=document.createElement("canvas");c.width=Math.max(2,Math.round(W));c.height=Math.max(2,Math.round(H));const g=c.getContext("2d");
  const gr=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.hypot(W,H)*.52);
  gr.addColorStop(0,"rgba(220,242,255,0)");gr.addColorStop(.6,"rgba(205,235,255,.18)");gr.addColorStop(1,"rgba(235,248,255,.7)");
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.strokeStyle="rgba(255,255,255,.75)";g.lineCap="round";
  const r=rng(7);
  function fern(x,y,ang,len,depth,w){
    if(depth<=0||len<4)return;
    const x2=x+Math.cos(ang)*len,y2=y+Math.sin(ang)*len;
    g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
    fern(x2,y2,ang+(r()-.5)*.35,len*.78,depth-1,w*.8);
    if(depth>1)for(const s of [-1,1])fern(x+Math.cos(ang)*len*.55,y+Math.sin(ang)*len*.55,ang+s*(.8+r()*.25),len*.5,depth-2,w*.7);
  }
  const n=Math.round((W+H)/18);
  for(let i=0;i<n;i++){
    const e=Math.floor(r()*4);let x,y,a;
    if(e===0){x=r()*W;y=0;a=Math.PI/2}else if(e===1){x=r()*W;y=H;a=-Math.PI/2}else if(e===2){x=0;y=r()*H;a=0}else{x=W;y=r()*H;a=Math.PI}
    fern(x,y,a+(r()-.5)*.5,28+r()*Math.min(W,H)*.1,5,1.4);
  }
  frost=c;
}
const GL=[];
function drawGlints(dt,lv){
  if(!rm.matches&&GL.length<16&&Math.random()<dt*6*lv)GL.push({x:rand(0,W),y:rand(0,H),age:0,life:rand(.5,1.1),s:rand(4,9)});
  for(let i=GL.length-1;i>=0;i--){
    const q=GL[i];q.age+=dt;if(q.age>q.life){GL.splice(i,1);continue}
    const a=Math.sin(q.age/q.life*Math.PI),s=q.s*(.6+.6*a);
    fctx.strokeStyle=`rgba(255,255,255,${a})`;fctx.lineWidth=1.3;fctx.beginPath();
    fctx.moveTo(q.x-s,q.y);fctx.lineTo(q.x+s,q.y);fctx.moveTo(q.x,q.y-s);fctx.lineTo(q.x,q.y+s);fctx.stroke();
    fctx.fillStyle=`rgba(190,235,255,${a*.7})`;fctx.beginPath();fctx.arc(q.x,q.y,s*.35,0,TAU);fctx.fill();
  }
}

/* ---------- wind ---------- */
const STR=[],LEAF=[],LEAF_COLORS=["#8a9a3b","#c58b2c","#b5502b","#6f8f3a","#d1a13a"];
function newLeaf(init){return{x:init?rand(-100,W):rand(-120,-20),y:rand(H*.1,H*.95),z:rand(.35,1),rot:rand(0,TAU),vr:rand(-4,4),ph:rand(0,TAU),s:rand(5,11),c:LEAF_COLORS[Math.floor(rand(0,LEAF_COLORS.length))]}}
function sizeWind(){
  STR.length=0;LEAF.length=0;
  for(let i=0;i<30;i++)STR.push({x:rand(0,W),y:rand(H*.05,H*.95),len:rand(90,260),v:rand(420,900),amp:rand(6,22),ph:rand(0,TAU),a:rand(.2,.5),w:rand(.8,1.8)});
  for(let i=0;i<26;i++)LEAF.push(newLeaf(true));
}
function drawWind(t,dt,lv,storm){
  const k=lv*(storm?.5:1),sp=.35+WX.wind*1.5,n=Math.round(STR.length*k);
  fctx.lineCap="round";
  for(let i=0;i<n;i++){
    const s=STR[i];s.x+=s.v*sp*dt;
    if(s.x-s.len>W){s.x=-20;s.y=rand(H*.05,H*.95)}
    const yy=s.y+Math.sin(t*1.7+s.ph)*s.amp*.5,y0=yy+Math.sin(t*2+s.ph+1)*s.amp,cy=yy-Math.sin(t*2.2+s.ph)*s.amp;
    const g=fctx.createLinearGradient(s.x-s.len,0,s.x,0);
    g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(1,`rgba(255,255,255,${s.a*k})`);
    fctx.strokeStyle=`rgba(90,120,140,${.12*k})`;fctx.lineWidth=s.w;fctx.beginPath();fctx.moveTo(s.x-s.len,y0+2);fctx.quadraticCurveTo(s.x-s.len*.5,cy+2,s.x,yy+2);fctx.stroke();
    fctx.strokeStyle=g;fctx.beginPath();fctx.moveTo(s.x-s.len,y0);fctx.quadraticCurveTo(s.x-s.len*.5,cy,s.x,yy);fctx.stroke();
  }
  const ln=Math.round(LEAF.length*k*(storm?.4:1));
  for(let i=0;i<ln;i++){
    const l=LEAF[i];
    l.x+=(140+sp*420)*(.5+l.z*.7)*dt;l.y+=Math.sin(t*2.3+l.ph)*(26+sp*30)*dt+10*l.z*dt;l.rot+=l.vr*(.6+sp)*dt;
    if(l.x>W+40||l.y>H+30){LEAF[i]=newLeaf(false);continue}
    fctx.save();fctx.translate(l.x,l.y);fctx.rotate(l.rot);fctx.scale(1,.35+.65*Math.abs(Math.cos(t*2.6+l.ph)));
    fctx.globalAlpha=.9*Math.min(1,k*1.5);fctx.fillStyle=l.c;fctx.beginPath();
    fctx.moveTo(-l.s,0);fctx.quadraticCurveTo(0,-l.s*.62,l.s,0);fctx.quadraticCurveTo(0,l.s*.62,-l.s,0);fctx.fill();
    fctx.strokeStyle="rgba(0,0,0,.28)";fctx.lineWidth=.8;fctx.beginPath();fctx.moveTo(-l.s,0);fctx.lineTo(l.s,0);fctx.stroke();
    fctx.restore();
  }
  fctx.globalAlpha=1;
}

/* ---------- lightning + thunder ---------- */
const L={next:0,flash:0,bolt:null};
function makeBolt(){
  const pts=[],branches=[];let x=rand(W*.15,W*.85);const y=-10,tx=x+rand(-W*.12,W*.12),ty=rand(H*.45,H*.85),segs=14+Math.floor(rand(0,8));
  for(let i=0;i<=segs;i++){
    const t=i/segs,bx=x+(tx-x)*t+(i>0&&i<segs?rand(-28,28):0),by=y+(ty-y)*t+(i>0&&i<segs?rand(-10,10):0);
    pts.push([bx,by]);
    if(i>2&&i<segs-1&&Math.random()<.22){
      const br=[[bx,by]];let cx=bx,cy=by;const dir=Math.random()<.5?-1:1,bl=3+Math.floor(rand(0,4));
      for(let j=0;j<bl;j++){cx+=dir*rand(10,34);cy+=rand(14,40);br.push([cx,cy])}
      branches.push(br);
    }
  }
  return{pts,branches};
}
function thunder(delay,power){
  setTimeout(()=>{
    try{
      if(!soundEnabled||!audioCtx||sfxVolume<=0||audioCtx.state!=="running")return;
      const t0=audioCtx.currentTime,dur=3.4,len=Math.floor(audioCtx.sampleRate*dur),buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),d=buf.getChannelData(0);
      let b=0;for(let i=0;i<len;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.5}
      const src=audioCtx.createBufferSource();src.buffer=buf;
      const lp=audioCtx.createBiquadFilter();lp.type="lowpass";lp.frequency.setValueAtTime(900,t0);lp.frequency.exponentialRampToValueAtTime(70,t0+dur);
      const g=audioCtx.createGain(),v=Math.max(.02,.6*sfxVolume*power);
      g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(v,t0+.06);
      g.gain.exponentialRampToValueAtTime(v*.35,t0+.55);g.gain.exponentialRampToValueAtTime(v*.7,t0+.95);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
      src.connect(lp);lp.connect(g);g.connect(audioCtx.destination);src.start(t0);
    }catch{}
    if(!rm.matches){try{frameEl.animate([{translate:"0 0"},{translate:"-5px 2px"},{translate:"4px -2px"},{translate:"-3px 1px"},{translate:"0 0"}],{duration:380,easing:"ease-out"})}catch{}}
  },delay*1000);
}
function strike(){
  const sheet=Math.random()<.4;
  if(!rm.matches){
    L.flash=1;L.bolt=sheet?null:makeBolt();
    if(!sheet){setTimeout(()=>{L.flash=Math.max(L.flash,.35)},70);setTimeout(()=>{L.flash=1;if(!L.bolt)L.bolt=makeBolt()},140)}
  }
  const d=rand(.35,2.4);thunder(d,clamp(1.1-d/3,.3,1));
}
function drawLightning(t,dt,lv){
  const now=performance.now();
  if(lv>.75&&WX.phase==="on"&&now>=L.next){strike();L.next=now+rand(2800,8500)}
  L.flash*=Math.exp(-dt*9);if(L.flash<.01)L.flash=0;
  if(!L.flash){L.bolt=null;return}
  const a=clamp(L.flash*1.3,0,1);
  fctx.fillStyle=`rgba(225,232,255,${L.flash*.42})`;fctx.fillRect(0,0,W,H);
  if(L.bolt){
    fctx.save();fctx.lineJoin="round";fctx.lineCap="round";fctx.shadowColor="rgba(170,190,255,1)";fctx.shadowBlur=22;
    const draw=(pts,w,col)=>{fctx.strokeStyle=col;fctx.lineWidth=w;fctx.beginPath();pts.forEach((p,i)=>i?fctx.lineTo(p[0],p[1]):fctx.moveTo(p[0],p[1]));fctx.stroke()};
    draw(L.bolt.pts,9,`rgba(160,175,255,${.25*a})`);
    draw(L.bolt.pts,3,`rgba(240,244,255,${a})`);
    for(const br of L.bolt.branches){draw(br,1.3,`rgba(235,240,255,${a*.85})`)}
    fctx.restore();
  }
}

/* ---------- aurora sparks ---------- */
const SPARK=[];let sparkSprites=null;
function makeSpark(h){const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d"),gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,`hsla(${h},100%,85%,1)`);gr.addColorStop(.3,`hsla(${h},100%,65%,.55)`);gr.addColorStop(1,`hsla(${h},100%,60%,0)`);g.fillStyle=gr;g.fillRect(0,0,32,32);return c}
function drawSparks(t,dt,lv){
  if(!sparkSprites)sparkSprites=[makeSpark(140),makeSpark(175),makeSpark(280)];
  while(SPARK.length<36)SPARK.push({x:rand(0,W),y:rand(H*.2,H),vy:rand(6,22),ph:rand(0,TAU),r:rand(5,13),c:Math.floor(rand(0,3)),sw:rand(8,26)});
  fctx.globalCompositeOperation="lighter";
  for(const s of SPARK){
    s.y-=s.vy*dt;s.x+=Math.sin(t*.6+s.ph)*s.sw*dt;
    if(s.y<-20){s.y=H+20;s.x=rand(0,W)}
    fctx.globalAlpha=lv*(.25+.55*(.5+.5*Math.sin(t*1.4+s.ph)))*clamp((H-s.y)/(H*.3),0,1);
    fctx.drawImage(sparkSprites[s.c],s.x-s.r,s.y-s.r,s.r*2,s.r*2);
  }
  fctx.globalCompositeOperation="source-over";fctx.globalAlpha=1;
}

/* ---------- FOG + METEOR SHOWER (page-wide) ---------- */
const FOG=[];
function drawFog(t,dt,lv){
  if(!FOG.length)for(let i=0;i<9;i++)FOG.push({x:rand(-.3,1.2),y:rand(.35,1),r:rand(.28,.55),sp:rand(.006,.02),a:rand(.5,1)});
  for(const f of FOG){
    f.x+=f.sp*dt;if(f.x>1.4)f.x=-.4;
    const cx=f.x*W,cy=(f.y+Math.sin(t*.15+f.x*3)*.03)*H,rad=f.r*Math.max(W,H)*.6;
    const g=fctx.createRadialGradient(cx,cy,0,cx,cy,rad);
    g.addColorStop(0,"rgba(232,238,244,"+(.3*f.a*lv).toFixed(3)+")");g.addColorStop(1,"rgba(232,238,244,0)");
    fctx.fillStyle=g;fctx.fillRect(cx-rad,cy-rad,rad*2,rad*2);
  }
}
const MET=[];let metT=0;
function drawMeteors(t,dt,lv){
  if(!stars.length)buildStars();
  for(const s of stars){bctx.globalAlpha=clamp(lv*(.45+.35*Math.sin(t*1.7+s.x)),0,1);bctx.fillStyle="#fff";bctx.fillRect(s.x,s.y,s.r,s.r)}
  bctx.globalAlpha=1;
  metT-=dt;
  if(metT<=0&&MET.length<8){metT=rand(.25,.9)/Math.max(.3,lv);const big=Math.random()<.12;MET.push({x:rand(.15,1.15)*W,y:rand(-.1,.35)*H,v:rand(650,1000)*(big?.8:1),len:rand(110,220)*(big?1.6:1),life:0,max:rand(.9,1.5),big})}
  const DX=-.62,DY=.78;
  for(let i=MET.length-1;i>=0;i--){
    const m=MET[i];m.life+=dt;m.x+=DX*m.v*dt;m.y+=DY*m.v*dt;
    if(m.life>=m.max||m.y>H+40||m.x<-60){MET.splice(i,1);continue}
    const a=clamp(Math.min(m.life/.15,(m.max-m.life)/.35),0,1)*lv;
    const tx=m.x-DX*m.len,ty=m.y-DY*m.len,g=fctx.createLinearGradient(tx,ty,m.x,m.y);
    g.addColorStop(0,"rgba(255,200,140,0)");g.addColorStop(1,(m.big?"rgba(255,150,70,":"rgba(255,255,255,")+a.toFixed(3)+")");
    fctx.strokeStyle=g;fctx.lineWidth=m.big?3.4:1.8;fctx.lineCap="round";
    fctx.beginPath();fctx.moveTo(tx,ty);fctx.lineTo(m.x,m.y);fctx.stroke();
  }
}

/* ---------- GOLDEN SHOWER + RAINBOW SHOWER ---------- */
const COINS=[],SPR=[],RBD=[];let coinSprite=null;
const RB_HUES=[350,32,52,140,200,255,310];
function makeCoin(){
  const c=document.createElement("canvas");c.width=c.height=48;const g=c.getContext("2d");
  const gr=g.createRadialGradient(18,16,2,24,24,22);
  gr.addColorStop(0,"#fff8cf");gr.addColorStop(.45,"#ffcf3f");gr.addColorStop(.85,"#d99a12");gr.addColorStop(1,"#9a6208");
  g.fillStyle=gr;g.beginPath();g.arc(24,24,21,0,TAU);g.fill();
  g.strokeStyle="rgba(120,72,4,.9)";g.lineWidth=2;g.stroke();
  g.strokeStyle="rgba(255,244,170,.9)";g.lineWidth=2;g.beginPath();g.arc(24,24,14,0,TAU);g.stroke();
  g.fillStyle="rgba(150,90,6,.85)";g.font="bold 18px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("M",24,25);
  return c;
}
function coinReset(c,init){c.z=Math.random();c.x=rand(-20,W+20);c.y=init?rand(-H,H):rand(-60,-10);c.vy=150+c.z*330;c.s=10+c.z*20;c.ph=rand(0,TAU);c.sp=rand(3,8);c.dr=rand(-18,18);c.on=true}
function drawSparkles(dt,lv,gold){
  if(!rm.matches&&SPR.length<24&&Math.random()<dt*9*lv)SPR.push({x:rand(0,W),y:rand(0,H),age:0,life:rand(.45,1),s:rand(5,11),h:gold?rand(40,54):rand(0,360)});
  for(let i=SPR.length-1;i>=0;i--){
    const q=SPR[i];q.age+=dt;if(q.age>q.life){SPR.splice(i,1);continue}
    const a=Math.sin(q.age/q.life*Math.PI),s=q.s*(.5+.7*a);
    fctx.strokeStyle=`hsla(${q.h},100%,${gold?82:78}%,${a})`;fctx.lineWidth=1.5;fctx.beginPath();
    fctx.moveTo(q.x-s,q.y);fctx.lineTo(q.x+s,q.y);fctx.moveTo(q.x,q.y-s);fctx.lineTo(q.x,q.y+s);fctx.stroke();
    fctx.fillStyle=`hsla(${q.h},100%,70%,${a*.8})`;fctx.beginPath();fctx.arc(q.x,q.y,s*.3,0,TAU);fctx.fill();
  }
}
function drawGoldShower(t,dt,lv){
  // warm light + sun beams (back canvas)
  bctx.globalCompositeOperation="lighter";
  let g=bctx.createRadialGradient(W*.5,-H*.1,0,W*.5,-H*.1,Math.max(W,H)*.95);
  g.addColorStop(0,`rgba(255,210,80,${.42*lv})`);g.addColorStop(.5,`rgba(255,170,40,${.12*lv})`);g.addColorStop(1,"rgba(255,160,30,0)");
  bctx.fillStyle=g;bctx.fillRect(0,0,W,H);
  for(let i=0;i<5;i++){
    const a=(-.5+i/4)*.9+Math.sin(t*.25+i)*.06;
    bctx.save();bctx.translate(W*.5,-20);bctx.rotate(a);
    const bg=bctx.createLinearGradient(0,0,0,H*1.2);bg.addColorStop(0,`rgba(255,226,130,${.2*lv})`);bg.addColorStop(1,"rgba(255,226,130,0)");
    bctx.fillStyle=bg;bctx.beginPath();bctx.moveTo(-8,0);bctx.lineTo(8,0);bctx.lineTo(70+i*8,H*1.2);bctx.lineTo(-70-i*8,H*1.2);bctx.fill();bctx.restore();
  }
  bctx.globalCompositeOperation="source-over";
  // falling coins (front canvas)
  if(!coinSprite)coinSprite=makeCoin();
  const n=clamp(Math.round(W*H/7000),90,230),want=Math.round(n*lv);
  while(COINS.length<230)COINS.push({on:false});
  for(let i=0;i<COINS.length;i++){
    const c=COINS[i];
    if(!c.on){if(i<want)coinReset(c,true);else continue}
    c.y+=c.vy*dt;c.x+=(c.dr+Math.sin(t*1.3+c.ph)*10)*dt;
    if(c.y>H+30){if(i<want)coinReset(c,false);else{c.on=false;continue}}
    const w=c.s*Math.max(.12,Math.abs(Math.cos(t*c.sp+c.ph)));
    fctx.globalAlpha=.55+.45*c.z;fctx.drawImage(coinSprite,c.x-w/2,c.y-c.s/2,w,c.s);
  }
  fctx.globalAlpha=1;
  drawSparkles(dt,lv,true);
  const mg=fctx.createLinearGradient(0,H*.72,0,H);mg.addColorStop(0,"rgba(255,205,70,0)");mg.addColorStop(1,`rgba(255,205,70,${.28*lv})`);
  fctx.fillStyle=mg;fctx.fillRect(0,H*.72,W,H*.28);
}
function drawRainbowShower(t,dt,lv){
  // big rainbow arc (back canvas)
  const cx=W*.5,cy=H*1.02,R=Math.min(W*.62,H*.95),bw=Math.max(10,R*.045);
  bctx.lineCap="butt";
  for(let i=0;i<7;i++){
    bctx.strokeStyle=`hsla(${RB_HUES[i]},100%,62%,${(.3+.06*Math.sin(t*.8+i))*lv})`;bctx.lineWidth=bw+1;
    bctx.beginPath();bctx.arc(cx,cy,R-i*bw,Math.PI,TAU);bctx.stroke();
  }
  // coloured rain (front canvas)
  const n=clamp(Math.round(W*H/2600),200,640),want=Math.round(n*lv),paths=RB_HUES.map(()=>new Path2D());
  while(RBD.length<640)RBD.push({on:false});
  for(let i=0;i<RBD.length;i++){
    const d=RBD[i];
    if(!d.on){if(i<want)rbReset(d,true);else continue}
    d.x+=d.v*.06*dt;d.y+=d.v*dt;
    if(d.y>H*(.8+.2*d.z)){if(i<want)rbReset(d,false);else{d.on=false;continue}}
    const p=paths[d.c];p.moveTo(d.x,d.y);p.lineTo(d.x-d.len*.06,d.y-d.len);
  }
  fctx.lineCap="round";fctx.lineWidth=1.8;
  for(let c=0;c<7;c++){fctx.strokeStyle=`hsla(${RB_HUES[c]},100%,64%,.62)`;fctx.stroke(paths[c])}
  drawSparkles(dt,lv,false);
}
function rbReset(d,init){d.x=rand(-W*.1,W*1.1);d.y=init?rand(-H,H):rand(-80,-5);d.z=Math.random();d.v=420+d.z*520;d.len=10+d.z*20;d.c=Math.floor(rand(0,7));d.on=true}

/* ---------- card FX (the equipped MAX) ---------- */
let lastSig="",curMuts=new Set(),curTier=null,refs={},swayOn=false,lastLook=-9;
const el=(cls,style)=>{const e=document.createElement("span");e.className=cls;if(style)for(const k in style)k.startsWith("--")?e.style.setProperty(k,style[k]):(e.style[k]=style[k]);return e};
function cardWeather(){return fxOn&&WX.type&&WX.level>.3?WX.type:""}
function strengths(){
  const w=cardWeather(),s={};
  for(const k of WEATHER_ORDER)s[k]=Math.max(curMuts.has(k)?.55:0,w===k?clamp(WX.level,0,1):0);
  return s;
}
const AURA={windy:"0 0 14px 2px rgba(130,235,215,.55)",rainy:"0 0 14px 2px rgba(80,140,225,.5)",frozen:"0 0 18px 4px rgba(170,230,255,.8)",stormy:"0 0 16px 3px rgba(110,90,230,.65)",fog:"0 0 16px 3px rgba(215,225,235,.75)",meteor:"0 0 16px 3px rgba(255,140,60,.65)",gold:"0 0 20px 5px rgba(255,200,60,.8),0 0 56px 12px rgba(255,170,30,.4)"};
function setLook(){
  const s=strengths(),parts=[],auras=[];
  if(fxOn){
    if(s.frozen)parts.push(`saturate(${(1-.28*s.frozen).toFixed(2)}) brightness(${(1+.08*s.frozen).toFixed(2)}) hue-rotate(${(-14*s.frozen).toFixed(0)}deg)`);
    if(s.rainy)parts.push(`brightness(${(1-.1*s.rainy).toFixed(2)}) saturate(${(1+.06*s.rainy).toFixed(2)})`);
    if(s.stormy)parts.push(`brightness(${(1-.2*s.stormy).toFixed(2)}) contrast(${(1+.12*s.stormy).toFixed(2)})`);
    if(s.aurora)parts.push(`saturate(${(1+.25*s.aurora).toFixed(2)})`);
    if(s.fog)parts.push(`saturate(${(1-.25*s.fog).toFixed(2)}) contrast(${(1-.08*s.fog).toFixed(2)}) brightness(${(1+.05*s.fog).toFixed(2)})`);
    if(s.meteor)parts.push(`contrast(${(1+.08*s.meteor).toFixed(2)}) saturate(${(1+.1*s.meteor).toFixed(2)})`);
    for(const k of ["windy","fog","rainy","frozen","stormy","meteor"])if(s[k]>.3)auras.push(AURA[k]);
  }
  maxImage.style.filter=parts.join(" ");
  const aura=$("wx-aura");
  if(aura){
    const aur=fxOn&&s.aurora>.3,rbw=curTier==="rainbow"&&!aur;
    if(curTier==="gold"&&!aur)auras.unshift(AURA.gold);
    aura.classList.toggle("aur",aur);aura.classList.toggle("rbw",rbw);
    aura.style.boxShadow=(aur||rbw)?"":auras.join(",");
  }
}
function buildFx(k,layer,weather){
  if(k==="windy"){
    layer.append(el("wx-sheen"));
    const n=weather?4:2;for(let i=0;i<n;i++)layer.append(el("wx-gust",{top:rand(8,92)+"%",animationDelay:rand(0,2)+"s",animationDuration:rand(1.5,2.6)+"s"}));
  }else if(k==="rainy"){
    layer.append(el("wx-wet"));
    const n=weather?14:6;
    for(let i=0;i<n;i++)layer.append(el("wx-rdrop",{left:rand(4,94)+"%","--sz":rand(4,7.5)+"px","--dur":rand(2.6,5)+"s","--dl":rand(0,4)+"s","--stop":rand(14,60)+"%"}));
    for(let i=0;i<(weather?14:8);i++)layer.append(el("wx-bead",{left:rand(3,96)+"%",top:rand(4,96)+"%","--sz":rand(2,4)+"px"}));
  }else if(k==="frozen"){
    refs.ice=el("wx-ice");refs.frost=el("wx-frost");layer.append(refs.ice,refs.frost,el("wx-icicles"));
    for(let i=0;i<4;i++)layer.append(el("wx-glint",{left:rand(8,88)+"%",top:rand(8,88)+"%",animationDelay:rand(0,2.6)+"s"}));
  }else if(k==="stormy"){
    refs.flash=el("wx-flash");layer.append(el("wx-dark"),refs.flash);
    for(let i=0;i<2;i++){
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 40 40");svg.setAttribute("class","wx-arc");
      svg.style.left=(i?52:4)+"%";svg.style.top=(i?44:8)+"%";svg.style.setProperty("--dl",(i*1.7+rand(0,1))+"s");
      const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",i?"M38 2 L26 13 L31 17 L15 27 L21 31 L3 38":"M2 4 L14 14 L9 18 L24 28 L18 31 L36 38");
      svg.append(p);layer.append(svg);
    }
  }else if(k==="aurora"){
    layer.append(el("wx-aur"),el("wx-aur2"));
  }else if(k==="fog"){
    layer.append(el("wx-fogveil"));
    for(let i=0;i<(weather?5:3);i++)layer.append(el("wx-fogbank",{top:rand(0,80)+"%","--dur":rand(14,26)+"s","--dl":(-rand(0,20))+"s","--h":rand(28,46)+"%"}));
  }else if(k==="meteor"){
    layer.append(el("wx-starfield"));
    for(let i=0;i<(weather?6:3);i++)layer.append(el("wx-meteor",{left:rand(-5,80)+"%",top:rand(-8,40)+"%","--dur":rand(1.2,2.4)+"s","--dl":rand(0,3)+"s"}));
  }else if(k==="goldshower"){
    layer.append(el("wx-gold-glow"));
    for(let i=0;i<(weather?16:0);i++)layer.append(el("wx-gcoin",{left:rand(3,95)+"%","--sz":rand(5,9)+"px","--dur":rand(2.2,4)+"s","--dl":rand(0,3.5)+"s"}));
  }else if(k==="rainbowshower"){
    layer.append(el("wx-rb-glow"));
    for(let i=0;i<(weather?18:0);i++)layer.append(el("wx-rbdrop",{left:rand(3,96)+"%","--sz":rand(4,8)+"px","--h":Math.floor(rand(0,360)),"--dur":rand(1.2,2.4)+"s","--dl":rand(0,2.4)+"s"}));
  }else if(k==="heavenly"){
    layer.append(el("wx-holy"));
  }
}
function buildTier(tier,layer){
  layer.append(el("tier-sheen"));
  for(let i=0;i<(tier==="gold"?5:6);i++)layer.append(el(tier==="gold"?"tg-glint":"tr-glint",{left:rand(6,88)+"%",top:rand(6,88)+"%",animationDelay:rand(0,2.6)+"s"}));
}
function buildCard(muts,w,tier){
  const vis=$("max-visual");let layer=$("wx-card");
  if(!layer){
    layer=document.createElement("span");layer.id="wx-card";layer.setAttribute("aria-hidden","true");vis.insertBefore(layer,$("card-shine"));
    const aura=document.createElement("span");aura.id="wx-aura";aura.setAttribute("aria-hidden","true");vis.insertBefore(aura,vis.firstChild);
  }
  // GOLD / RAINBOW colour layer: a direct child of the card so its colour blend hits the MAX image itself.
  let tint=$("tier-tint");
  if(!tint){tint=document.createElement("span");tint.id="tier-tint";tint.setAttribute("aria-hidden","true");vis.insertBefore(tint,$("max-effect"))}
  tint.className=tier?"t-"+tier:"";
  vis.classList.toggle("tier-gold",tier==="gold");vis.classList.toggle("tier-rainbow",tier==="rainbow");
  layer.replaceChildren();refs={};
  for(const k of [...WEATHER_ORDER,"goldshower","rainbowshower"]){
    const m=fxOn&&muts.includes(k),on=m||(fxOn&&w===k);
    vis.classList.toggle("wxc-"+k,m);vis.classList.toggle("wxw-"+k,fxOn&&w===k);
    if(on)buildFx(k,layer,w===k);
  }
  if(tier)buildTier(tier,layer);
  setLook();
}
function updateMutHud(muts,tier){
  const names=[...(tier?[TIER_DEFS[tier].label]:[]),...muts.map(k=>WEATHER_DEFS[k].label)];
  mutStatus.hidden=!names.length;
  mutStatus.textContent=names.length?"MUTATIONS: "+names.join(" · "):"";
}
window.wxCardSync=function(force){
  document.body.classList.toggle("wx-night",fxOn&&["rainy","stormy","aurora","meteor"].includes(WX.type)&&WX.level>.3);
  const it=equippedItem(),muts=it?itemMutations(it):[],tier=itemTier(it),w=cardWeather(),sig=(it?it.uid:0)+"|"+muts.join(",")+"|"+(tier||"")+"|"+w+"|"+fxOn;
  if(!force&&sig===lastSig)return;
  lastSig=sig;curMuts=new Set(muts);curTier=tier;updateMutHud(muts,tier);buildCard(muts,w,tier);ensureLoop();
};
function applyCard(t){
  const hasW=curMuts.has("windy")&&fxOn,type=WX.type,lv=WX.level;
  const I=Math.max(type==="windy"?lv:0,type==="stormy"?lv*.55:0,hasW?.5:0);
  if(fxOn&&I>.01&&!rm.matches){
    const g=WX.gust,ang=I*(.25+1.6*g)+Math.sin(t*2.3+g*4)*I*.55*(.4+g);
    frameEl.style.rotate=ang.toFixed(3)+"deg";swayOn=true;
  }else if(swayOn){frameEl.style.rotate="";swayOn=false}
  if(refs.frost&&type==="frozen"&&fxOn){refs.frost.style.setProperty("--f",(clamp(lv,0,1)*.9).toFixed(3));if(refs.ice)refs.ice.style.opacity=(.18+.45*lv).toFixed(3)}
  if(refs.flash)refs.flash.style.opacity=(L.flash*.75).toFixed(3);
  if(t-lastLook>.3&&type&&fxOn){lastLook=t;setLook()}
}

/* ---------- main loop ---------- */
let raf=0,errors=0;
function needLoop(){
  if(!fxOn||errors>5)return false;
  return WX.level>.004||WX.phase!=="clear"||(curMuts.has("windy")&&!rm.matches);
}
function ensureLoop(){if(!raf&&needLoop())raf=requestAnimationFrame(frameLoop)}
function endLoop(){
  bctx.clearRect(0,0,W,H);fctx.clearRect(0,0,W,H);
  if(swayOn){frameEl.style.rotate="";swayOn=false}
}
function stepLevel(now){
  const dt=Math.min(.25,(now-(WX.ls||now))/1000);WX.ls=now;
  const tau=WX.target>WX.level?2.2:2.8;
  WX.level+=(WX.target-WX.level)*(1-Math.exp(-dt/tau));
  if(WX.phase==="out"&&WX.level<.012){WX.level=0;WX.phase="clear";WX.type=null;WX.nextAt=now+rand(50000,130000)*Math.pow(.9,perk("forecast"));WX.dirty=true}
  return dt;
}
function frameLoop(){
  raf=0;
  try{
    const now=performance.now(),dt=stepLevel(now),t=now/1000,lv=WX.level,type=WX.type;
    if(WX.dirty||(lv>.3)!==WX.cardOn){WX.dirty=false;WX.cardOn=lv>.3;window.wxCardSync(true)}
    const g=gust(t);WX.gust=g;
    const base=type==="windy"?.35+.65*g:type==="stormy"?.4+.6*g:type==="rainy"?.1+.25*g:type==="frozen"?.08+.2*g:type==="aurora"?.03:0;
    WX.wind=base*lv;
    bctx.clearRect(0,0,W,H);fctx.clearRect(0,0,W,H);
    if(lv>.004&&type){
      drawSky(lv,type);
      if(type==="aurora")drawAurora(t,dt,lv);else if(type==="sunny"||type==="heatwave")drawSun(t,dt,lv,type==="heatwave");else drawClouds(dt,lv,type);
      if(type==="rainy"||type==="stormy")drawRain(dt,lv,type==="stormy");
      if(type==="frozen"){drawSnow(t,dt,lv);fctx.globalAlpha=clamp(lv,0,1)*.9;fctx.drawImage(frost,0,0,W,H);fctx.globalAlpha=1;drawGlints(dt,lv)}
      if(type==="windy"||type==="stormy")drawWind(t,dt,lv,type==="stormy");
      if(type==="stormy")drawLightning(t,dt,lv);
      if(type==="aurora")drawSparks(t,dt,lv);
      if(type==="fog")drawFog(t,dt,lv);
      if(type==="meteor")drawMeteors(t,dt,lv);
      if(type==="goldshower")drawGoldShower(t,dt,lv);
      if(type==="rainbowshower")drawRainbowShower(t,dt,lv);
      if(type==="snowy")drawSnow(t,dt,lv);
    }
    applyCard(t);
  }catch(e){errors++;console.warn("weather fx error",e)}
  if(needLoop())raf=requestAnimationFrame(frameLoop);else endLoop();
}

function drawSun(t,dt,lv,hot){
  const cx=W*.82,cy=H*.14,base=Math.min(W,H),hue=hot?"255,146,78":"255,226,130";
  // Soft glow + a clean disc. The old rotating sun rays are gone for good: they
  // read as hard laser bars and looked broken over the UI.
  bctx.globalCompositeOperation="lighter";
  const halo=bctx.createRadialGradient(cx,cy,0,cx,cy,base*(hot?.8:.66));
  halo.addColorStop(0,`rgba(${hue},${(hot?.28:.32)*lv})`);
  halo.addColorStop(.42,`rgba(${hue},${(hot?.08:.09)*lv})`);
  halo.addColorStop(1,`rgba(${hue},0)`);
  bctx.fillStyle=halo;bctx.fillRect(0,0,W,H);
  const r=base*(hot?.042:.045);
  const disc=bctx.createRadialGradient(cx-r*.28,cy-r*.28,r*.06,cx,cy,r);
  disc.addColorStop(0,`rgba(255,255,${hot?232:250},${.95*lv})`);
  disc.addColorStop(.5,`rgba(${hot?"255,206,132":"255,240,178"},${.72*lv})`);
  disc.addColorStop(1,`rgba(${hue},0)`);
  bctx.fillStyle=disc;bctx.beginPath();bctx.arc(cx,cy,r,0,TAU);bctx.fill();
  bctx.globalCompositeOperation="source-over";
  if(hot)drawHeatHaze(t,lv);
}
// HEATWAVE: shimmering heat bands rising from the ground instead of orange ray bars.
function drawHeatHaze(t,lv){
  fctx.save();
  fctx.globalCompositeOperation="lighter";
  fctx.lineCap="round";
  const bands=14;
  for(let i=0;i<bands;i++){
    const p=(i+1)/bands,y=H*(.42+.58*p);
    const a=lv*(.028+.062*p)*(.65+.35*Math.sin(t*(1.1+.5*p)+i*1.9));
    if(a<=.003)continue;
    const amp=2+10*p,wl=.006+.006*p,ph=t*(1.5+.7*p)+i*2.1;
    fctx.beginPath();
    for(let x=-24;x<=W+24;x+=24){const yy=y+Math.sin(x*wl+ph)*amp;if(x===-24)fctx.moveTo(x,yy);else fctx.lineTo(x,yy)}
    fctx.strokeStyle=`rgba(255,206,150,${a.toFixed(3)})`;
    fctx.lineWidth=1.2+2.8*p;
    fctx.stroke();
  }
  const vg=fctx.createLinearGradient(0,H*.55,0,H);
  vg.addColorStop(0,"rgba(255,140,60,0)");vg.addColorStop(1,`rgba(255,118,42,${(.1*lv).toFixed(3)})`);
  fctx.fillStyle=vg;fctx.fillRect(0,H*.55,W,H*.45);
  fctx.restore();
}
/* ---------- scheduler ---------- */
function pickWeather(){
  const keys=Object.keys(SCHED).filter(k=>k!==WX.last);let r=Math.random()*keys.reduce((s,k)=>s+SCHED[k].w,0);
  for(const k of keys){r-=SCHED[k].w;if(r<0)return k}
  return keys[0];
}
let heavenlyAudio=null,heavenlyTimer=null;
function startWeather(type,sec){
  const s=SCHED[type],d=WEATHER_DEFS[type];if(!s)return;
  WX.type=type;WX.phase="on";WX.target=1;WX.last=type;WX.until=performance.now()+(sec||rand(s.min,s.max))*1000;WX.ls=performance.now();WX.dirty=true;
  notify(`${d.label} WEATHER`,d.tier?`${TIER_DEFS[d.tier].label} MUTATION · x${d.mult} ALL MUTATIONS`:`${d.label} MUTATION · x${d.mult}`);
  ensureLoop();
  if(type==="heavenly")startHeavenly();else stopHeavenly();
}
function endWeather(){WX.phase="out";WX.target=0;stopHeavenly()}
/* ---------- SECRET HEAVENLY: choir + full white light ---------- */
function heavenlyOverlay(){
  let f=document.getElementById("heavenly-white");
  if(!f){f=document.createElement("div");f.id="heavenly-white";f.setAttribute("aria-hidden","true");document.body.append(f)}
  return f;
}
function makeAngelSvg(){
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 64 64");
  svg.setAttribute("aria-hidden","true");
  const mk=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e};
  svg.append(
    mk("ellipse",{cx:32,cy:8,rx:9,ry:2.4,fill:"none",stroke:"currentColor","stroke-width":1.6,opacity:.9}),
    mk("circle",{cx:32,cy:17,r:6,fill:"currentColor"}),
    mk("path",{d:"M32 24C27 29 23 37 21 50L27 46L32 55L37 46L43 50C41 37 37 29 32 24Z",fill:"currentColor"}),
    mk("path",{d:"M29 27C19 19 8 21 3 31C11 31 18 34 25 41Z",fill:"currentColor",opacity:.9}),
    mk("path",{d:"M35 27C45 19 56 21 61 31C53 31 46 34 39 41Z",fill:"currentColor",opacity:.9})
  );
  return svg;
}
function buildHeavenly(f){
  f.replaceChildren();
  const scene=document.createElement("div");scene.className="h-scene";f.append(scene);
  const glow=document.createElement("div");glow.className="h-glow";scene.append(glow);
  const rays=document.createElement("div");rays.className="h-rays";scene.append(rays);
  for(let i=0;i<16;i++){
    const a=makeAngelSvg();a.classList.add("h-angel");
    a.style.left=(-8+Math.random()*116)+"%";
    a.style.top=(32+Math.random()*62)+"%";
    a.style.setProperty("--s",(26+Math.random()*42).toFixed(0)+"px");
    a.style.setProperty("--d",(5+Math.random()*6).toFixed(2)+"s");
    a.style.setProperty("--delay",(-Math.random()*9).toFixed(2)+"s");
    a.style.setProperty("--tx",(-18+Math.random()*36).toFixed(1)+"vw");
    a.style.setProperty("--ty",(-25-Math.random()*35).toFixed(1)+"vh");
    scene.append(a);
  }
  for(let i=0;i<26;i++){
    const p=document.createElement("span");p.className="h-feather";p.textContent="✦";
    p.style.left=(Math.random()*100)+"%";
    p.style.fontSize=(7+Math.random()*12).toFixed(0)+"px";
    p.style.setProperty("--d",(4+Math.random()*5).toFixed(2)+"s");
    p.style.setProperty("--delay",(-Math.random()*6).toFixed(2)+"s");
    scene.append(p);
  }
}
function startHeavenly(){
  const f=heavenlyOverlay();
  buildHeavenly(f);
  window.__heavenlyWx=true;
  f.style.display="block";f.classList.remove("fade","soft");
  clearTimeout(heavenlyTimer);
  setTimeout(()=>{if(f.style.display!=="none")f.classList.add("soft")},650);
  heavenlyTimer=setTimeout(()=>{
    f.classList.add("fade");
    setTimeout(()=>{f.style.display="none";f.classList.remove("fade","soft");f.replaceChildren()},1700);
  },10000);
  // stop the normal background music while the choir plays
  try{if(typeof bgMusic!=="undefined"){bgMusic.pause();if(typeof bgMusicStarted!=="undefined")bgMusicStarted=false}}catch{}
  try{
    if(!heavenlyAudio){heavenlyAudio=new Audio("choir.mp3");heavenlyAudio.loop=true;heavenlyAudio.preload="auto"}
    heavenlyAudio.volume=1;
    if(typeof soundEnabled==="undefined"||soundEnabled){heavenlyAudio.currentTime=0;const p=heavenlyAudio.play();if(p&&p.catch)p.catch(()=>{})}
  }catch{}
}
function stopHeavenly(){
  window.__heavenlyWx=false;
  try{if(heavenlyAudio)heavenlyAudio.pause()}catch{}
  try{if((typeof soundEnabled==="undefined"||soundEnabled)&&typeof startBackgroundMusic==="function")startBackgroundMusic()}catch{}
}
function updateHud(now){
  // No countdowns, no chances, no "next weather" timer: only the current weather name.
  let txt,col="#555";
  if(WX.phase==="on"&&WX.type){
    const d=WEATHER_DEFS[WX.type],it=equippedItem(),owned=it&&(d.tier?(itemTier(it)&&TIER_DEFS[itemTier(it)].rank>=TIER_DEFS[d.tier].rank):itemMutations(it).includes(WX.type));
    txt=`${d.label}${owned?" · OWNED":""}`;col=SCHED[WX.type].txt;
  }else txt="WEATHER: CLEAR SKY";
  if(wxStatus.textContent!==txt){wxStatus.textContent=txt;wxStatus.style.color=col}
}
function tick(){
  const now=performance.now(),ms=Date.now();stepLevel(now);
  const cur=window.wxNow(ms);
  if(WX.phase==="clear"){
    if(WX.pending){const p=WX.pending;WX.pending=null;startWeather(p.type,p.sec)}
    else if(!WX.manual&&cur&&cur.end-ms>4000){startWeather(cur.type,(cur.end-ms)/1000);WX.sid=cur.start}
  }else if(WX.phase==="on"){
    if(WX.manual){if(now>=WX.until){WX.manual=false;endWeather()}}
    else if(!cur||cur.start!==WX.sid)endWeather();
  }
  if(WX.dirty&&!raf){WX.dirty=false;window.wxCardSync(true)}
  updateHud(now);
}
window.wxActiveType=()=>WX.phase==="on"&&WX.level>=.55?WX.type:null;
window.setWeather=function(type,sec){
  if(!type){WX.manual=false;if(WX.phase==="on")endWeather();return}
  WX.manual=true;
  if(!SCHED[type])return console.warn("weather types:",Object.keys(SCHED).join(", "));
  if(WX.phase==="clear")startWeather(type,sec);else{WX.pending={type,sec};endWeather()}
};

/* ---------- GLOBAL WEATHER TIMELINE: real clock, GMT+3, identical for every player, survives F5 ---------- */
const TZ_OFF=3*3600e3,SLOT=300e3; // Türkiye has no DST: GMT+3 all year. One 5-minute slot = at most one weather.
const RARE=new Set(["aurora","meteor","goldshower","rainbowshower"]);
const TIER_TXT={windy:"COMMON",rainy:"COMMON",fog:"COMMON",snowy:"COMMON",sunny:"COMMON",frozen:"UNCOMMON",stormy:"UNCOMMON",heatwave:"UNCOMMON",meteor:"RARE",aurora:"RARE",goldshower:"VERY RARE",rainbowshower:"RAREST",heavenly:"SECRET"};
const slotCache=new Map();
function istParts(ms){const d=new Date(ms+TZ_OFF);return{h:d.getUTCHours(),m:d.getUTCMinutes(),dow:d.getUTCDay(),day:Math.floor((ms+TZ_OFF)/864e5)}}
function slotInfo(i){const p=istParts(i*SLOT),mod=p.h*60+p.m,wk=p.dow>=1&&p.dow<=5;return{win:wk&&mod>=760&&mod<810,morn:mod>=360&&mod<720}} // RARE HOUR Mon-Fri 12:40-13:30 · MORNING 06:00-12:00
function slotWx(i){
  if(slotCache.has(i))return slotCache.get(i);
  const r=rng((Math.imul(i,2654435761)^0x9E3779B9)|0);r();r();
  const f=slotInfo(i);let out=null;
  if(r()<(f.win?1:f.morn?.85:.7)){
    const mult=f.win?12:f.morn?3:.4,keys=Object.keys(SCHED),w=keys.map(k=>SCHED[k].w*(RARE.has(k)?mult:1));
    let x=r()*w.reduce((a,b)=>a+b,0),type=keys[keys.length-1];
    for(let j=0;j<keys.length;j++){x-=w[j];if(x<0){type=keys[j];break}}
    const sc=SCHED[type],dur=Math.round(sc.min+r()*(sc.max-sc.min)),off=Math.floor(r()*(SLOT/1000-dur));
    out={type,start:i*SLOT+off*1000,end:i*SLOT+(off+dur)*1000,win:f.win,morn:f.morn};
  }
  slotCache.set(i,out);if(slotCache.size>800)slotCache.delete(slotCache.keys().next().value);
  return out;
}
window.wxNow=ms=>{const e=slotWx(Math.floor(ms/SLOT));return e&&ms>=e.start&&ms<e.end?e:null};
function wxUpcoming(ms,hours){const out=[],i0=Math.floor(ms/SLOT),n=Math.ceil(hours*3600e3/SLOT);for(let i=i0;i<=i0+n;i++){const e=slotWx(i);if(e&&e.end>ms&&e.type!=="heavenly")out.push(e)}return out}

/* ---------- FORECAST (unlocked with the WEATHER FORECAST perk, 10 RP) ---------- */
const fcStyle=document.createElement("style");
fcStyle.textContent=`#wx-fc-btn{position:fixed;bottom:22px;z-index:16;min-width:0;padding:9px 14px;font-size:13px;white-space:nowrap}
#wx-fc-list{max-height:48vh;overflow:auto;margin:10px 0;border:2px solid #111}
.fc-day{position:sticky;top:0;background:#111;color:#fff;padding:5px 9px;font-size:11px;letter-spacing:1px}
.fc-row{display:grid;grid-template-columns:112px 1fr auto;gap:8px;padding:7px 9px;font-size:12px;border-bottom:1px solid #ddd;align-items:center}
.fc-row.now{background:#fff6c9;font-weight:bold}.fc-row.rare b{color:#7a1fc2}.fc-row.win{box-shadow:inset 4px 0 0 #e2ac20}
.fc-tag{font-size:10px;border:1px solid #111;padding:2px 5px}.fc-tag.t-rare{background:#c4ffe4}.fc-tag.t-veryrare{background:#ffe08a}
.fc-tag.t-rarest{background:linear-gradient(90deg,#ffb3c1,#fff3a8,#b5f5d4,#b8dcff,#e3c4ff)}
#wx-fc-info{font-size:11px;line-height:1.6;margin:12px 0 8px}#wx-fc-rare{margin-bottom:0}`;
document.head.append(fcStyle);
const fcDlg=document.createElement("dialog");fcDlg.id="wx-forecast";fcDlg.className="egg-dialog";
fcDlg.innerHTML=`<div class="panel-header"><h2>WEATHER FORECAST</h2><button id="wx-fc-close" type="button" aria-label="Close forecast">X</button></div><p id="wx-fc-info"></p><button id="wx-fc-rare" class="settings-toggle" type="button" aria-pressed="false">SHOW: ALL WEATHER</button><div id="wx-fc-list"></div><p class="collection-note">All times are GMT+3 (Türkiye), the same weather for every player. MORNINGS (06:00-12:00) bring more rare weather, and the RARE HOUR on weekdays (Mon-Fri 12:40-13:30) is when Aurora, Meteor and the Showers spread.</p>`;
document.body.append(fcDlg);
const fcBtn=document.createElement("button");fcBtn.id="wx-fc-btn";fcBtn.className="control-button";fcBtn.type="button";fcBtn.textContent="FORECAST";fcBtn.title="Weather forecast (GMT+3)";fcBtn.hidden=true;document.body.append(fcBtn);
const pad2=n=>String(n).padStart(2,"0");
const hhmm=ms=>{const p=istParts(ms);return pad2(p.h)+":"+pad2(p.m)};
const hhmmss=ms=>{const d=new Date(ms+TZ_OFF);return pad2(d.getUTCHours())+":"+pad2(d.getUTCMinutes())+":"+pad2(d.getUTCSeconds())};
const dmy=ms=>{const d=new Date(ms+TZ_OFF);return pad2(d.getUTCDate())+"."+pad2(d.getUTCMonth()+1)};
function fmtIn(ms){const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h}h ${m}m`:m?`${m}m ${s%60}s`:`${s}s`}
let fcRare=false,fcSig="";
function renderFc(){
  const ms=Date.now(),all=wxUpcoming(ms,24),f=slotInfo(Math.floor(ms/SLOT)),nr=all.find(e=>RARE.has(e.type)&&e.start>ms);
  $("wx-fc-info").innerHTML=`NOW: ${hhmmss(ms)} GMT+3`+(f.win?"<br><b>RARE HOUR IS ACTIVE!</b>":f.morn?"<br>MORNING: rare weather is more likely":"")+(nr?`<br>NEXT RARE: <b>${WEATHER_DEFS[nr.type].label}</b> in ${fmtIn(nr.start-ms)} (${hhmm(nr.start)})`:"<br>No rare weather in the next 24 hours.");
  const list=all.filter(e=>!fcRare||RARE.has(e.type)),sig=list.map(e=>e.start+(ms>=e.start?"L":"")).join()+fcRare;
  if(sig===fcSig)return;fcSig=sig;
  const today=istParts(ms).day;let html="",day=null;
  for(const e of list){
    const d=istParts(e.start).day;
    if(d!==day){day=d;html+=`<div class="fc-day">${d===today?"TODAY":d===today+1?"TOMORROW":"LATER"} · ${dmy(e.start)}</div>`}
    const live=ms>=e.start;
    html+=`<div class="fc-row${live?" now":""}${RARE.has(e.type)?" rare":""}${e.win?" win":""}"><span>${hhmm(e.start)} - ${hhmm(e.end)}</span><b>${WEATHER_DEFS[e.type].label}${live?" · LIVE":""}</b><span class="fc-tag t-${TIER_TXT[e.type].toLowerCase().replace(" ","")}">${TIER_TXT[e.type]}</span></div>`;
  }
  $("wx-fc-list").innerHTML=html||'<div class="fc-row"><span>-</span><b>Nothing scheduled</b></div>';
}
function placeFc(){
  const own=perk("wxview")>0;fcBtn.hidden=!own;if(!own)return;
  const a=document.getElementById("ol-account-btn");
  if(a){const r=a.getBoundingClientRect();fcBtn.style.left=(r.right+8)+"px";fcBtn.style.bottom=Math.max(8,innerHeight-r.bottom)+"px"}else fcBtn.style.left="150px";
}
fcBtn.addEventListener("click",()=>{if(document.querySelector("dialog[open]"))return;fcSig="";renderFc();fcDlg.showModal()});
$("wx-fc-close").addEventListener("click",()=>fcDlg.close());
$("wx-fc-rare").addEventListener("click",e=>{fcRare=!fcRare;e.target.setAttribute("aria-pressed",String(fcRare));e.target.textContent=fcRare?"SHOW: RARE ONLY":"SHOW: ALL WEATHER";fcSig="";renderFc()});
fcDlg.addEventListener("click",e=>{if(e.target!==fcDlg)return;const r=fcDlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fcDlg.close()});
document.addEventListener("keydown",e=>{if(fcDlg.open&&[" ","a","c","m"].includes(e.key.toLowerCase()))e.stopImmediatePropagation()},true);
setInterval(()=>{placeFc();if(fcDlg.open)renderFc()},1000);placeFc();addEventListener("resize",placeFc);

/* ---------- settings toggle ---------- */
const fxBtn=$("weather-fx-toggle");
function paintFxBtn(){if(!fxBtn)return;fxBtn.setAttribute("aria-pressed",String(fxOn));fxBtn.textContent=`WEATHER EFFECTS: ${fxOn?"ON":"OFF"}`}
if(fxBtn)fxBtn.addEventListener("click",()=>{fxOn=!fxOn;write(FX_KEY,fxOn?"on":"off");paintFxBtn();errors=0;if(!fxOn){if(raf){cancelAnimationFrame(raf);raf=0}endLoop()}window.wxCardSync(true);ensureLoop()});
paintFxBtn();

/* ---------- boot ---------- */
let rzT=0;addEventListener("resize",()=>{clearTimeout(rzT);rzT=setTimeout(resize,150)});
resize();
window.wxCardSync(true);
setInterval(tick,250);tick();
const hm=location.hash.match(/weather=(\w+)/);
if(hm&&SCHED[hm[1]])setTimeout(()=>window.setWeather(hm[1],3600),800);
console.log("WEATHER SYSTEM READY (real-clock GMT+3 timeline) — windy / rainy / frozen / stormy / aurora / fog / meteor / goldshower / rainbowshower / snowy / sunny / heatwave. Test: setWeather('stormy') or add #weather=stormy to the URL.");
})();

