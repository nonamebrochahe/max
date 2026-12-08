
/* ===== SAME ACCOUNT · SHARED CLICKS BETWEEN DEVICES ===== */
(function(){
"use strict";
if(typeof creditManualHit!=="function")return;
let ownPending=0,base=null,lastUid=null,busy=false,remote=false;
const _credit=creditManualHit;
creditManualHit=function(){
  _credit();
  if(!remote)ownPending=Math.min(ownPending+1,5000);
};
async function sync(){
  if(busy)return;
  const u=sbCurrentUser();
  if(!u){base=null;lastUid=null;return}
  if(u.id!==lastUid){lastUid=u.id;base=null;ownPending=0}
  busy=true;
  const add=Math.max(0,Math.floor(ownPending));
  ownPending=0;
  try{
    const total=Number(await sbRequest("/rest/v1/rpc/sync_shared_clicks",{method:"POST",body:JSON.stringify({p_add:add})}));
    if(!Number.isFinite(total)){ownPending=Math.min(ownPending+add,5000);return}
    if(base===null){base=total;return}
    const delta=total-base;
    if(delta<0){base=total;return}
    base=total;
    const outside=Math.max(0,delta-add);
    if(outside>0){
      const n=Math.min(outside,30);
      remote=true;
      for(let i=0;i<n;i++)creditManualHit();
      remote=false;
      try{animateHit()}catch{}
    }
  }catch(e){ownPending=Math.min(ownPending+add,5000)}
  finally{busy=false}
}
setTimeout(()=>{sync().catch(()=>{})},1200);
setInterval(()=>{sync().catch(()=>{})},1800);
})();
