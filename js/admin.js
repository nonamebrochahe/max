
/* ===== ADMIN PANEL — account "zazaboy" (server flag: profiles.is_admin) ===== */
(function(){
"use strict";
const ADMIN_USERNAME="zazaboy";
const MUT_KEYS=["windy","fog","rainy","frozen","stormy","meteor","aurora","snowy","sunny","heatwave","heavenly"];
const MUT_LABELS={windy:"WINDY",fog:"FOGGY",rainy:"RAINY",frozen:"FROZEN",stormy:"STORMY",meteor:"METEOR",aurora:"AURORA",snowy:"SNOWY",sunny:"SUNNY",heatwave:"HEATWAVE",heavenly:"HEAVENLY"};
const WX_TYPES=MUT_KEYS.concat(["goldshower","rainbowshower"]);
// Only the signed-in "zazaboy" account (or profiles.is_admin) may ever see the button.
let serverAdmin=false,wxSig="";
const isAdmin=()=>serverAdmin;
try{localStorage.removeItem("max_click_simulator_admin_local")}catch{}
const $id=id=>document.getElementById(id);

const style=document.createElement("style");
style.textContent=`
#admin-btn{position:fixed;right:22px;top:80px;z-index:22;padding:9px 13px;border:3px solid #000;background:#111;color:#fff;font:inherit;font-size:12px;letter-spacing:1px;box-shadow:4px 4px 0 #000;cursor:pointer}
#admin-btn:hover{background:#fff;color:#111}
#admin-btn.adm-live{background:#d21f3c;border-color:#000}
#admin-panel{width:min(760px,calc(100vw - 20px));max-height:90vh;overflow:auto;padding:18px;border:4px solid #111;background:#fff;color:#111;font-family:inherit}
#admin-panel::backdrop{background:#000a}
.adm-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap}
.adm-head h2{font-size:19px;margin:0;font-weight:normal;letter-spacing:1px}
.adm-badge{font-size:10px;border:2px solid #111;padding:3px 7px;letter-spacing:1px;background:#111;color:#fff}
.adm-badge.off{background:#fff;color:#111}
.adm-sec{border:2px solid #111;margin:10px 0;padding:10px}
.adm-sec h3{font-size:11px;margin:0 0 8px;letter-spacing:1px;background:#111;color:#fff;display:inline-block;padding:3px 8px}
.adm-row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;align-items:center}
.adm-row button{font:inherit;font-size:11px;padding:7px 9px;border:2px solid #111;background:#fff;color:#111;cursor:pointer}
.adm-row button:hover{background:#111;color:#fff}
.adm-row button.adm-danger{border-color:#b00020;color:#b00020}
.adm-row button.adm-danger:hover{background:#b00020;color:#fff}
.adm-row input,.adm-row select{font:inherit;font-size:12px;padding:6px;border:2px solid #111;background:#fff;color:#111;min-width:0}
.adm-row input[type=number]{width:140px}
.adm-note{font-size:10px;color:#555;line-height:1.5;margin:6px 0 0}
.adm-list{max-height:150px;overflow:auto;border:2px solid #111;margin-top:6px}
.adm-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;border-bottom:1px solid #ddd;font-size:11px}
.adm-item:last-child{border-bottom:0}
.adm-item button{font:inherit;font-size:10px;padding:3px 7px;border:2px solid #111;background:#fff;cursor:pointer}
.adm-item button:hover{background:#111;color:#fff}
@media(max-width:760px){#admin-btn{right:12px;top:56px;font-size:10px;padding:7px 9px}#admin-panel{padding:12px}}
`;
document.head.append(style);

const btn=document.createElement("button");
btn.id="admin-btn";btn.type="button";btn.textContent="ADMIN";btn.hidden=true;
document.body.append(btn);

const dlg=document.createElement("dialog");
dlg.id="admin-panel";
const mutButtons=MUT_KEYS.map(k=>`<button type="button" data-mut="${k}">${MUT_LABELS[k]}</button>`).join("");
const targetMutOpts=MUT_KEYS.map(k=>`<option value="${k}">${MUT_LABELS[k]}</option>`).join("");
const wxOptions=WX_TYPES.map(k=>`<option value="${k}">${k.toUpperCase()}</option>`).join("");
dlg.innerHTML=`
<div class="adm-head"><h2>ADMIN PANEL</h2><span id="adm-who" class="adm-badge off">NOT SIGNED IN</span><button id="adm-close" type="button" style="font:inherit;border:2px solid #111;background:#fff;padding:5px 10px;cursor:pointer">X</button></div>
<div id="adm-status" class="adm-note">Checking admin rights…</div>
<div class="adm-sec"><h3>MAX · CLICKS</h3>
<div class="adm-row"><input id="adm-amount" type="number" min="1" step="any" value="1000000"><button data-act="give">GIVE MAX</button><button data-act="give10">GIVE x10</button><button data-act="set">SET BALANCE</button><button data-act="maxout">MAX OUT</button></div>
<div class="adm-row"><button data-act="rain">MAX RAIN</button><button data-act="clickpower">+100 CLICK POWER</button><button data-act="rp">+100 RP</button><button data-act="perks">MAX ALL PERKS</button><button data-act="achievements">UNLOCK ALL ACHIEVEMENTS</button></div>
</div>
<div class="adm-sec"><h3>REBIRTH</h3>
<div class="adm-row"><input id="adm-rebirths" type="number" min="0" step="1" value="25"><button data-act="rb-set">SET REBIRTHS</button><button data-act="rb1">+1</button><button data-act="rb10">+10</button><button data-act="rb0">RESET TO 0</button></div>
</div>
<div class="adm-sec"><h3>WEATHER</h3>
<div class="adm-row"><select id="adm-weather">${wxOptions}</select><input id="adm-wx-sec" type="number" min="10" step="10" value="120"><button data-act="wx">START</button><button data-act="wx-stop">STOP WEATHER</button></div>
<p class="adm-note">Weather is set GLOBALLY: every signed-in player gets the same weather until the timer ends.</p>
</div>
<div class="adm-sec"><h3>MUTATIONS · EQUIPPED MAX</h3>
<div class="adm-row">${mutButtons}</div>
<div class="adm-row"><button data-act="mut-all">ALL MUTATIONS</button><button data-act="mut-clear">CLEAR ALL</button><select id="adm-tier"><option value="">NO TIER</option><option value="gold">GOLD x5</option><option value="rainbow">RAINBOW x10</option></select><button data-act="tier">SET TIER</button></div>
</div>
<div class="adm-sec"><h3>CARDS</h3>
<div class="adm-row"><input id="adm-card" type="number" min="1" step="1" value="14" placeholder="MAX id"><button data-act="give-card">GIVE CARD</button><button data-act="give-moon">MOON BLUE</button><button data-act="give-all">GIVE ALL CARDS</button></div>
</div>
<div class="adm-sec"><h3>GIVE TO PLAYER · TYPE USERNAME</h3>
<div class="adm-row"><input id="adm-target" type="text" maxlength="20" placeholder="username"><button data-act="t-max">GIVE MAX</button><button data-act="t-card">GIVE CARD</button><button data-act="t-rb">SET REBIRTH</button></div>
<div class="adm-row"><select id="adm-target-mut">${targetMutOpts}</select><button data-act="t-mut">GIVE MUTATION</button><button data-act="t-allmut">ALL MUTATIONS</button><button data-act="t-gold">GOLD x5</button><button data-act="t-rainbow">RAINBOW x10</button></div>
<p class="adm-note">Uses the amount / rebirth / card id from the fields above. The target player receives it the next time their game polls (they must be signed in).</p>
</div>
<div class="adm-sec"><h3>ACCOUNTS · BAN</h3>
<div class="adm-row"><input id="adm-ban-name" type="text" maxlength="20" placeholder="username"><button data-act="ban">BAN</button><button data-act="unban">UNBAN</button><button data-act="lookup-email">FIND EMAIL</button><button data-act="ban-refresh">REFRESH LIST</button></div>
<div id="adm-email-out" class="adm-note"></div>
<div id="adm-ban-list" class="adm-list"><div class="adm-item">Open the panel to load bans.</div></div>
<p class="adm-note">Banned players are hidden from the leaderboard and their score sync is rejected. Needs SQL v7.</p>
</div>
<div class="adm-sec"><h3>SAVE</h3>
<div class="adm-row"><button data-act="save">SAVE NOW</button><button data-act="cloud">PUSH CLOUD SAVE</button><button data-act="reset" class="adm-danger">RESET LOCAL SAVE</button></div>
</div>`;
document.body.append(dlg);

function num(id){const el=$id(id);const v=Number(el&&el.value);return Number.isFinite(v)?v:0}
function rbNow(){return Math.max(0,Math.floor(Number(bu.rebirths)||0))}

async function refreshAdmin(){
  const who=$id("adm-who"),status=$id("adm-status");
  const u=sbCurrentUser();
  if(!u){
    serverAdmin=false;
    who.textContent="NOT SIGNED IN";
    who.className="adm-badge off";
    status.textContent="Sign in with the zazaboy account — the ADMIN button is hidden for everyone else.";
    btn.hidden=true;
    if(dlg.open)dlg.close();
    return;
  }
  const byName=(onlineUsername()||"").toLowerCase()===ADMIN_USERNAME;
  try{
    const rows=await sbRequest(`/rest/v1/profiles?select=is_admin,is_banned&id=eq.${encodeURIComponent(u.id)}&limit=1`);
    const row=(rows&&rows[0])||{};
    serverAdmin=!!row.is_admin||byName;
    who.textContent=(row.is_admin?"DB ADMIN":"ADMIN")+" · "+(onlineUsername()||"PLAYER");
    who.className="adm-badge"+(serverAdmin?"":" off");
    status.textContent=row.is_banned
      ?"THIS ACCOUNT IS BANNED — leaderboard submission is disabled."
      :(serverAdmin?"Admin rights OK. This panel is visible only to you.":"Not admin — button hidden.");
  }catch(e){
    serverAdmin=byName;
    who.textContent=(byName?"ADMIN":"NOT ADMIN")+" · "+(onlineUsername()||"PLAYER");
    who.className="adm-badge"+(byName?"":" off");
    status.textContent=byName?"Admin by username (run SQL v7 for server-side ban).":"Not admin — button hidden.";
  }
  const ok=isAdmin();
  btn.hidden=!ok;
  btn.classList.toggle("adm-live",ok);
  if(!ok&&dlg.open)dlg.close();
}

function applyMut(keys,tier,clear){
  const it=equippedItem();
  if(!it){notify("NO MAX EQUIPPED","EQUIP A MAX FIRST");return}
  if(clear){delete it.m;delete it.t}
  else{
    const set=new Set(itemMutations(it));
    for(const k of keys||[])if(MUT_KEYS.indexOf(k)>=0)set.add(k);
    it.m=MUT_KEYS.filter(k=>set.has(k));
    if(tier!==undefined){if(tier)it.t=tier;else delete it.t}
  }
  saveGame();
  if(window.wxCardSync)window.wxCardSync(true);
  updateUI();
  if(collectionPanel.open)renderCollection();
  notify("MUTATION",mutLabels(it).join(" · ")||"CLEARED");
}

function unlockAllAchievements(){
  const got=new Set(state.achievementClaims);
  let gained=0;
  for(const a of ACHIEVEMENTS){
    if(got.has(a[0]))continue;
    got.add(a[0]);state.achievementClaims.push(a[0]);
    const g=Math.min(a[4],LIMIT-state.balance);
    if(g>0){state.balance+=g;state.total=plus(state.total,g);gained+=g}
  }
  checkShopUnlocks();saveGame();updateUI();
  if(panel.open)renderAchievements();
  checkAchievements(true);
  notify("ACHIEVEMENTS","ALL UNLOCKED · +"+(typeof fmtBig==="function"?fmtBig(gained,true):gained)+" MAX");
}

function maxAllPerks(){
  bu.rp=Math.max(bu.rp|0,999);
  for(const k of PERKS)bu.perks[k.id]=k.max;
  saveBU();updatePerkBtn();updateUI();
  if(perkPanel.open)renderPerks();
  notify("PERKS","ALL PERKS MAXED · 999 RP");
}

function addCard(id){
  id=Math.floor(Number(id));
  if(!MAX_IDS.includes(id)){notify("CARD","INVALID MAX ID");return false}
  const item=addInventoryItem(id);
  if(!item){notify("CARD","COULD NOT ADD");return false}
  saveGame();updateUI();
  if(collectionPanel.open)renderCollection();
  notify("CARD ADDED","MAX "+id);
  return true;
}

async function loadBanned(){
  const box=$id("adm-ban-list");if(!box)return;
  if(!sbCurrentUser()){box.innerHTML='<div class="adm-item">Sign in to see bans.</div>';return}
  box.innerHTML='<div class="adm-item">Loading…</div>';
  try{
    const rows=await sbRequest("/rest/v1/profiles?select=id,username&is_banned=eq.true&order=username.asc&limit=100");
    box.replaceChildren();
    if(!rows||!rows.length){box.innerHTML='<div class="adm-item">No banned players.</div>';return}
    for(const p of rows){
      const row=document.createElement("div");row.className="adm-item";
      const name=document.createElement("span");name.textContent=p.username||"PLAYER";
      const b=document.createElement("button");b.type="button";b.textContent="UNBAN";
      b.addEventListener("click",()=>banPlayer(p.username,false));
      row.append(name,b);box.append(row);
    }
  }catch(e){box.innerHTML='<div class="adm-item">Could not load bans — run SQL v7.</div>'}
}

async function banPlayer(name,ban){
  name=String(name||"").trim();
  if(!name){notify("BAN","ENTER A USERNAME");return}
  if(name.toLowerCase()===ADMIN_USERNAME){notify("BAN","THE ADMIN CANNOT BE BANNED");return}
  if(!sbCurrentUser()){notify("BAN","SIGN IN FIRST");return}
  try{
    await sbRequest("/rest/v1/rpc/admin_set_banned",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_username:name,p_banned:!!ban})});
    notify(ban?"PLAYER BANNED":"PLAYER UNBANNED",name.toUpperCase());
    await loadBanned();
  }catch(e){notify("BAN FAILED",e&&e.message?e.message:"Run SQL v7 first")}
}

async function lookupEmail(name){
  name=String(name||"").trim();
  if(!name){notify("EMAIL LOOKUP","TYPE A USERNAME");return}
  const out=$id("adm-email-out");
  try{
    const email=await sbRequest("/rest/v1/rpc/admin_lookup_email",{method:"POST",body:JSON.stringify({p_username:name})});
    if(out)out.textContent="EMAIL: "+String(email);
    notify("PLAYER EMAIL",String(email));
  }catch(e){
    if(out)out.textContent="";
    notify("EMAIL LOOKUP FAILED",e&&e.message?e.message:"Run SQL v7 first");
  }
}

/* ---------- GLOBAL weather (every player) ---------- */
async function setGlobalWeather(type,seconds){
  const sec=Math.max(10,Math.floor(Number(seconds)||120));
  if(sbCurrentUser()){
    try{
      await sbRequest("/rest/v1/rpc/admin_set_weather",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_type:type||null,p_seconds:sec})});
      wxSig=type||"";
      if(window.setWeather)window.setWeather(type||null,sec);
      notify("GLOBAL WEATHER",type?type.toUpperCase():"CLEARED");
      return;
    }catch(e){notify("WEATHER FAILED",e&&e.message?e.message:"Run SQL v7 first")}
  }
  if(window.setWeather)window.setWeather(type||null,sec);
}

async function pollGlobalWeather(){
  try{
    const rows=await sbRequest("/rest/v1/weather_state?select=type,until&id=eq.1&limit=1");
    const row=rows&&rows[0];
    if(!row||Date.parse(row.until)<=Date.now()){
      if(wxSig){wxSig="";if(window.setWeather)window.setWeather(null)}
      return;
    }
    if(row.type===wxSig)return;
    wxSig=row.type;
    const sec=Math.max(15,Math.round((Date.parse(row.until)-Date.now())/1000));
    if(window.setWeather)window.setWeather(row.type,sec);
  }catch{}
}

/* ---------- GIVE THINGS TO OTHER PLAYERS (by username) ---------- */
function targetMutationPayload(mutations){
  const tier=($id("adm-tier")&&$id("adm-tier").value)||"";
  const payload={mutations:mutations};
  if(tier)payload.tier=tier;
  return payload;
}
async function queueForTarget(kind,payload){
  const name=(($id("adm-target")&&$id("adm-target").value)||"").trim();
  if(!name){notify("GIVE TO PLAYER","TYPE A USERNAME");return}
  if(!sbCurrentUser()){notify("GIVE TO PLAYER","SIGN IN FIRST");return}
  try{
    await sbRequest("/rest/v1/rpc/admin_queue_action",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_username:name,p_kind:kind,p_payload:payload||{}})});
    notify("SENT",kind.toUpperCase()+" → "+name.toUpperCase());
  }catch(e){notify("SEND FAILED",e&&e.message?e.message:"Run SQL v7 first")}
}

function applyRemoteAction(a){
  if(!a)return;
  const kind=String(a.kind||""),p=a.payload||{};
  if(kind==="max"){
    const amt=Math.max(0,Number(p.amount)||0);
    if(amt>0){creditBonus(amt);notify("ADMIN GIFT",`+${fmtBig(amt,true)} MAX`)}
  }else if(kind==="card"){
    const id=Math.floor(Number(p.id));
    if(MAX_IDS.includes(id)){const inv=addInventoryItem(id);if(inv)assignFirstEdition(inv);saveGame();updateUI();if(collectionPanel.open)renderCollection();notify("ADMIN GIFT","MAX "+id+" ADDED")}
  }else if(kind==="mutation"){
    applyMut(Array.isArray(p.mutations)?p.mutations:[],p.tier===undefined?undefined:(p.tier||null));
  }else if(kind==="rebirth"){
    const n=Math.max(0,Math.floor(Number(p.rebirths)||0));
    bu.rebirths=n;saveBU();updateUI();notify("ADMIN GIFT","REBIRTH SET TO "+n);
  }else if(kind==="trade"){
    const remove=p.remove||null,add=p.add||null;
    if(remove&&remove.uid!=null){
      const idx=state.inventory.findIndex(i=>String(i.uid)===String(remove.uid));
      if(idx>=0)state.inventory.splice(idx,1);
    }
    if(add&&add.id!=null){
      const it=addInventoryItem(Math.floor(Number(add.id)));
      if(it){
        const muts=Array.isArray(add.mutations)?add.mutations.filter(k=>MUT_KEYS.indexOf(k)>=0):[];
        if(muts.length)it.m=MUT_KEYS.filter(k=>muts.indexOf(k)>=0);
        if(add.tier==="gold"||add.tier==="rainbow")it.t=add.tier;
        if(Number(add.fe)>0)it.fe=Number(add.fe);else assignFirstEdition(it);
      }
    }
    if(!state.inventory.some(i=>i.uid===state.equippedUid)){
      const first=state.inventory[0];
      if(first){state.equippedUid=first.uid;state.equippedImage=first.id;equipInventoryItem(first.uid,false)}
    }
    saveGame();updateUI();
    if(collectionPanel.open)renderCollection();
    if(window.wxCardSync)window.wxCardSync(true);
    notify("TRADE COMPLETE","MAXES SWAPPED · CHECK YOUR INVENTORY");
  }
}

async function pollAdminActions(){
  if(!sbCurrentUser())return;
  try{
    const acts=await sbRequest("/rest/v1/rpc/claim_my_actions",{method:"POST",headers:{Prefer:"return=representation"},body:"{}"});
    if(!Array.isArray(acts))return;
    for(const a of acts)applyRemoteAction(a);
  }catch{}
}

btn.addEventListener("click",()=>{
  if(!isAdmin())return; // button is hidden for non-admins; double-check anyway
  refreshAdmin().catch(()=>{});
  loadBanned().catch(()=>{});
  if(!dlg.open)dlg.showModal();
});
$id("adm-close").addEventListener("click",()=>dlg.close());
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
document.addEventListener("keydown",e=>{if(dlg.open&&[" ","a","c","m"].includes(e.key.toLowerCase()))e.stopImmediatePropagation()},true);

dlg.addEventListener("click",async e=>{
  const mut=e.target.closest("button[data-mut]");
  if(mut){applyMut([mut.dataset.mut]);return}
  const b=e.target.closest("button[data-act]");
  if(!b)return;
  const act=b.dataset.act;
  try{
    if(act==="give"){const a=num("adm-amount");if(a>0)creditBonus(a)}
    else if(act==="give10"){creditBonus(Math.max(1,state.balance*9))}
    else if(act==="set"){state.balance=Math.min(LIMIT,Math.max(0,num("adm-amount")));state.total=Math.max(state.total,state.balance);checkShopUnlocks();saveGame();updateUI()}
    else if(act==="maxout"){state.balance=LIMIT*0.99;state.total=Math.max(state.total,state.balance);checkShopUnlocks();saveGame();updateUI()}
    else if(act==="rain"){startRain()}
    else if(act==="clickpower"){state.clickLevel+=100;saveGame();updateUI()}
    else if(act==="rp"){bu.rp=(bu.rp|0)+100;saveBU();updatePerkBtn()}
    else if(act==="perks"){maxAllPerks()}
    else if(act==="achievements"){unlockAllAchievements()}
    else if(act==="rb-set"){bu.rebirths=Math.max(0,Math.floor(num("adm-rebirths")));saveBU();updateUI();notify("REBIRTH","SET TO "+bu.rebirths)}
    else if(act==="rb1"){bu.rebirths=rbNow()+1;saveBU();updateUI()}
    else if(act==="rb10"){bu.rebirths=rbNow()+10;saveBU();updateUI()}
    else if(act==="rb0"){bu.rebirths=0;saveBU();updateUI()}
    else if(act==="wx"){await setGlobalWeather($id("adm-weather").value,Math.max(10,num("adm-wx-sec")))}
    else if(act==="wx-stop"){await setGlobalWeather(null,0)}
    else if(act==="mut-all"){applyMut(MUT_KEYS)}
    else if(act==="mut-clear"){applyMut([],undefined,true)}
    else if(act==="tier"){applyMut([],$id("adm-tier").value||null)}
    else if(act==="give-card"){addCard($id("adm-card").value)}
    else if(act==="give-moon"){addCard(SPECIAL_ID)}
    else if(act==="give-all"){const owned=new Set(state.inventory.map(i=>i.id));let added=0;for(const id of MAX_IDS){if(owned.has(id))continue;if(addInventoryItem(id))added++}saveGame();updateUI();if(collectionPanel.open)renderCollection();notify("CARDS",added+" ADDED")}
    else if(act==="t-max"){await queueForTarget("max",{amount:num("adm-amount")})}
    else if(act==="t-card"){await queueForTarget("card",{id:Math.floor(num("adm-card"))})}
    else if(act==="t-rb"){await queueForTarget("rebirth",{rebirths:Math.max(0,Math.floor(num("adm-rebirths")))})}
    else if(act==="t-mut"){await queueForTarget("mutation",targetMutationPayload([$id("adm-target-mut").value]))}
    else if(act==="t-allmut"){await queueForTarget("mutation",targetMutationPayload(MUT_KEYS))}
    else if(act==="t-gold"){await queueForTarget("mutation",{mutations:[],tier:"gold"})}
    else if(act==="t-rainbow"){await queueForTarget("mutation",{mutations:[],tier:"rainbow"})}
    else if(act==="ban"){await banPlayer($id("adm-ban-name").value,true)}
    else if(act==="unban"){await banPlayer($id("adm-ban-name").value,false)}
    else if(act==="lookup-email"){await lookupEmail($id("adm-ban-name").value)}
    else if(act==="ban-refresh"){await loadBanned()}
    else if(act==="save"){saveGame();notify("SAVE","SAVED")}
    else if(act==="cloud"){if(typeof csPush==="function"){await csPush();notify("CLOUD","PUSHED")}else notify("CLOUD","NOT READY")}
    else if(act==="reset"){if(confirm("[ADMIN] Delete ALL local progress on this browser?")){try{localStorage.removeItem(STORAGE_KEY);localStorage.removeItem(BACKUP_KEY);localStorage.removeItem(OLD_STORAGE_KEY);localStorage.removeItem("max_click_simulator_bigupdate3")}catch{}location.reload()}}
  }catch(err){notify("ADMIN ERROR",err&&err.message?err.message:String(err))}
});

window.adminPanel=()=>{if(!isAdmin())return "ADMIN LOCKED";refreshAdmin().catch(()=>{});loadBanned().catch(()=>{});if(!dlg.open)dlg.showModal();return "ADMIN PANEL OPEN"};

// The button starts hidden and only ever appears for the zazaboy account.
btn.hidden=true;
setTimeout(()=>{refreshAdmin().catch(()=>{})},700);
let adminUid=null;
setInterval(()=>{
  const uid=sbCurrentUser()?.id||null;
  if(uid!==adminUid){adminUid=uid;refreshAdmin().catch(()=>{})}
},1000);
setInterval(()=>{refreshAdmin().catch(()=>{})},30000);

// Global admin weather + gifts for other players (works for every signed-in player).
setTimeout(()=>{pollGlobalWeather();pollAdminActions();},1800);
setInterval(pollGlobalWeather,8000);
setInterval(pollAdminActions,8000);
})();
