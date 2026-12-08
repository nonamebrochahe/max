
(function(){
"use strict";
/* Safari/iPad fallback: older iOS has no <dialog>.showModal() */
try{
  if(!window.HTMLDialogElement){
    Element.prototype.showModal=function(){this.setAttribute("open","");this.style.display="block";this.style.position="fixed";this.style.inset="0";this.style.margin="auto";this.style.zIndex="99998"};
    Element.prototype.close=function(){this.removeAttribute("open");this.style.display="none"};
  }else{
    const proto=HTMLDialogElement.prototype;
    if(typeof proto.showModal!=="function"){
      proto.showModal=function(){this.setAttribute("open","");this.style.display="block";this.style.position="fixed";this.style.inset="0";this.style.margin="auto";this.style.zIndex="99998"};
      proto.close=function(){this.removeAttribute("open");this.style.display="none"};
    }else{
      const orig=proto.showModal;
      proto.showModal=function(){try{return orig.call(this)}catch(e){this.setAttribute("open","");this.style.display="block"}};
    }
  }
}catch(e){}
const KEYS=["max_click_simulator_v3","max_click_simulator_v3_backup","max_click_simulator_count","max_click_simulator_bigupdate3","max_click_simulator_admin_local"];
function wipe(){try{for(const k of KEYS)localStorage.removeItem(k)}catch{}}
try{
  if((location.search||"").toLowerCase().indexOf("reset")>=0){
    wipe();
    try{history.replaceState(null,"",location.pathname)}catch{}
    location.reload();
    return;
  }
}catch{}
const screen=document.getElementById("boot-screen");
const title=document.getElementById("boot-title");
const cards=document.getElementById("boot-cards");
const fill=document.getElementById("boot-fill");
const sub=document.getElementById("boot-sub");
const reset=document.getElementById("boot-reset");
let done=false,failed=false,timer=null;
const name=(document.title||"MAX CLICKER 99").replace(/\s+/g," ").trim();
title.textContent=name||"MAX CLICKER 99";
const wxs=["rain","snow","aurora","storm","fog","heat"];
screen.classList.add("boot-"+wxs[Math.floor(Math.random()*wxs.length)]);
const files=["maxspecialcard1.png","max32.jpeg","max33.png","max34.png"];
for(let i=1;i<=31;i++)files.push("max"+i+".png");
for(let i=0;i<20;i++){
  const img=document.createElement("img");
  img.src=files[Math.floor(Math.random()*files.length)];
  img.alt="";
  img.style.left=(Math.random()*104-2)+"%";
  img.style.top=(Math.random()*96)+"%";
  img.style.animationDuration=(6+Math.random()*9)+"s";
  img.style.animationDelay=(-Math.random()*10)+"s";
  img.style.setProperty("--r",(Math.random()*44-22).toFixed(1)+"deg");
  img.style.width=(46+Math.random()*90).toFixed(0)+"px";
  img.addEventListener("error",()=>img.remove());
  cards.append(img);
}
let p=6;
timer=setInterval(()=>{p=Math.min(92,p+2+Math.random()*12);fill.style.width=p+"%"},160);
reset.addEventListener("click",()=>{
  wipe();
  try{localStorage.removeItem("max_click_simulator_supabase_session_v1")}catch{}
  location.reload();
});
window.__bootWipe=wipe;
window.bootReady=function(){
  if(done||failed)return;
  done=true;
  clearInterval(timer);
  fill.style.width="100%";
  sub.textContent="READY";
  setTimeout(()=>screen.classList.add("done"),260);
  setTimeout(()=>{try{screen.remove()}catch{}},1300);
};
window.bootFail=function(reason){
  if(done||failed)return;
  failed=true;
  clearInterval(timer);
  sub.textContent="SOMETHING WENT WRONG"+(reason?" · "+String(reason).slice(0,90):"");
  fill.style.width="100%";
  fill.style.background="#b00020";
  reset.hidden=false;
};
window.addEventListener("error",e=>{if(!done)window.bootFail(e.message||"script error")});
window.addEventListener("unhandledrejection",e=>{if(!done)window.bootFail((e.reason&&e.reason.message)||"promise error")});
setTimeout(()=>{if(!done)window.bootFail("timeout")},20000);
})();
