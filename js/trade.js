
/* ===== TRADE MARKET — offer MAX cards + mutations, trade by username ===== */
(function(){
"use strict";
const MUTS=["windy","fog","rainy","frozen","stormy","meteor","aurora","snowy","sunny","heatwave"];
const gid=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const btn=document.createElement("button");
btn.id="trade-btn";btn.type="button";btn.textContent="TRADE";
document.body.append(btn);

const dlg=document.createElement("dialog");dlg.id="trade-panel";
dlg.innerHTML=`
<div class="panel-header"><h2 style="font-weight:normal;font-size:20px;margin:0">TRADE MARKET</h2><button id="trade-close" type="button" style="font:inherit;border:2px solid #111;background:#fff;padding:5px 10px;cursor:pointer">X</button></div>
<div id="trade-tabs"><button type="button" data-tab="offers" aria-pressed="true">OFFERS</button><button type="button" data-tab="create" aria-pressed="false">CREATE OFFER</button><button type="button" data-tab="mine" aria-pressed="false">MY OFFERS</button><button id="trade-refresh" type="button">REFRESH</button></div>
<div id="trade-msg" role="status"></div>
<div id="trade-body"></div>`;
document.body.append(dlg);

let tab="offers",busy=false,trOwnUid=null,trWantId=null;
const imgOK={};
function ensureImages(ids){
  return Promise.all(ids.map(id=>new Promise(resolve=>{
    if(imgOK[id]!==undefined){resolve();return}
    const im=new Image();
    im.onload=()=>{imgOK[id]=im.naturalWidth>0;resolve()};
    im.onerror=()=>{imgOK[id]=false;resolve()};
    im.src=maxSrc(id);
  })));
}

function itemSnapshot(it){return {uid:it.uid,id:it.id,mutations:itemMutations(it).slice(),tier:itemTier(it)||null,fe:it.fe||0}}
function pseudoItem(o){return {id:Number(o.id)||1,m:Array.isArray(o.mutations)?o.mutations:[],t:o.tier||undefined,fe:Number(o.fe)>0?Number(o.fe):0}}
function snapLabel(o){const it=pseudoItem(o),muts=mutLabels(it);return `MAX ${it.id} · ${getMaxMeta(it.id).rarity} · x${itemMultiplier(it)}`+(Number(o.fe)>0?" · FIRST EDITION":"")+(muts.length?" · "+muts.join(", "):"")}
function itemLine(it){return `MAX ${it.id} · ${getMaxMeta(it.id).rarity} · ${mutLabels(it).join(", ")||"NO MUTATION"}`+(it.fe?" · FIRST EDITION":"")}
function feInline(){const s=document.createElement("span");s.className="trade-fe-inline";s.textContent="FIRST EDITION";return s}
function makeChips(mutations,tier){
  const list=(Array.isArray(mutations)?mutations:[]).filter(k=>WEATHER_DEFS[k]);
  if(!list.length&&!tier)return null;
  const box=document.createElement("span");box.className="trade-chips";
  if(tier&&TIER_DEFS[tier]){
    const c=document.createElement("span");c.className="trade-chip";
    c.textContent=TIER_DEFS[tier].label;c.style.setProperty("--c",TIER_DEFS[tier].chip);box.append(c);
  }
  for(const k of list.slice(0,4)){
    const c=document.createElement("span");c.className="trade-chip";
    c.textContent=WEATHER_DEFS[k].label;c.style.setProperty("--c",WEATHER_DEFS[k].chip);box.append(c);
  }
  if(list.length>4){const c=document.createElement("span");c.className="trade-chip";c.textContent="+"+(list.length-4);box.append(c)}
  return box;
}
function msg(t,err){const el=gid("trade-msg");if(el){el.textContent=t||"";el.style.color=err?"#b00020":"#333"}}
function renderTabs(){dlg.querySelectorAll("#trade-tabs button[data-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tab===tab)))}
function setTab(t){tab=t;renderTabs();render()}

function eligibleItems(o){
  return state.inventory.filter(it=>{
    if(o.want_item_id&&Number(it.id)!==Number(o.want_item_id))return false;
    const m=itemMutations(it),want=Array.isArray(o.want_mutations)?o.want_mutations:[];
    return want.every(k=>m.includes(k));
  });
}

function offerImage(id){
  const img=document.createElement("img");img.src=maxSrc(Number(id)||1);img.alt="MAX";img.draggable=false;
  img.addEventListener("error",()=>{
    const fb=document.createElement("span");fb.className="trade-img-fallback";fb.textContent="MAX "+id;
    img.replaceWith(fb);
  });
  return img;
}

// Visual picker that looks exactly like the inventory grid (image tiles).
function buildGrid(items,selectedKey,onSelect,opts){
  opts=opts||{};
  const key=opts.key||(it=>it.uid);
  const grid=document.createElement("div");
  grid.className="trade-pick-grid"+(opts.mini?" mini":"");
  for(const it of items){
    const tile=document.createElement("button");
    tile.type="button";
    tile.className="trade-tile"+(String(key(it))===String(selectedKey)?" sel":"");
    tile.title=opts.caption?opts.caption(it):itemLine(it);
    const img=document.createElement("img");
    img.src=maxSrc(Number(it.id)||1);img.alt="MAX "+it.id;img.draggable=false;img.loading="lazy";
    img.addEventListener("error",()=>{
      if(opts.hideOnError){tile.remove();return}
      const fb=document.createElement("span");fb.className="trade-tile-fallback";fb.textContent="MAX "+it.id;
      img.replaceWith(fb);
    });
    tile.append(img);
    const chips=makeChips(itemMutations(it),itemTier(it));
    if(chips)tile.append(chips);
    const badge=document.createElement("span");
    badge.className="trade-tile-badge";
    badge.textContent=opts.badge?opts.badge(it):"";
    if(badge.textContent)tile.append(badge);
    if(it.fe){const fe=document.createElement("span");fe.className="trade-fe";fe.textContent="FE";tile.append(fe)}
    tile.addEventListener("click",()=>{
      grid.querySelectorAll(".trade-tile").forEach(x=>x.classList.remove("sel"));
      tile.classList.add("sel");
      onSelect(it);
    });
    grid.append(tile);
  }
  return grid;
}

function offerCard(o){
  const it=o.offer_item||{};
  const card=document.createElement("div");card.className="trade-offer";
  const info=document.createElement("div");
  const wantMuts=Array.isArray(o.want_mutations)?o.want_mutations:[];
  info.innerHTML=`<div class="trade-line"><b>${esc(o.seller_name||"PLAYER")}</b> offers ${esc(snapLabel(it))}</div>
  <div class="trade-muts">MUTATIONS: ${esc((Array.isArray(it.mutations)&&it.mutations.length)?it.mutations.join(", ").toUpperCase():"NONE")}</div>
  <div class="trade-want">WANTS: ${esc(o.want_item_id?"MAX "+o.want_item_id:"ANY MAX")}${wantMuts.length?" · "+esc(wantMuts.join(", ").toUpperCase()):""}</div>
  ${o.note?`<div class="trade-note">"${esc(o.note)}"</div>`:""}
  <div class="trade-act"></div>`;
  if(Number(it.fe)>0){const line=info.querySelector(".trade-line");if(line)line.append(feInline())}
  const mutChips=makeChips(Array.isArray(it.mutations)?it.mutations:[],it.tier||null);
  if(mutChips){const line=info.querySelector(".trade-muts");if(line)line.append(mutChips)}
  const wantChips=makeChips(wantMuts,null);
  if(wantChips){const line=info.querySelector(".trade-want");if(line)line.append(wantChips)}
  const act=info.querySelector(".trade-act");
  const eligible=eligibleItems(o);
  let pickedUid=eligible.length?eligible[0].uid:null;
  if(eligible.length){
    const grid=buildGrid(eligible,pickedUid,it=>{pickedUid=it.uid},{key:it=>it.uid,mini:true,badge:it=>"x"+itemMultiplier(it)});
    act.append(grid);
  }else{
    const none=document.createElement("span");none.className="trade-pick-none";none.textContent="NO MATCHING MAX";act.append(none);
  }
  const b=document.createElement("button");b.type="button";b.textContent="REQUEST";b.disabled=!eligible.length;
  const me=sbCurrentUser();
  if(me&&o.seller===me.id){b.textContent="YOUR OFFER";b.disabled=true}
  b.addEventListener("click",()=>acceptOffer(o,pickedUid));
  act.append(b);
  card.append(offerImage(it.id),info);
  return card;
}

async function renderOffers(){
  const body=gid("trade-body");
  body.innerHTML='<div id="trade-empty">Loading offers…</div>';
  try{
    const rows=await sbRequest("/rest/v1/trade_offers?select=*&status=eq.open&order=created_at.desc&limit=60");
    const me=sbCurrentUser();
    const list=(rows||[]).filter(o=>!me||o.seller!==me.id);
    body.replaceChildren();
    if(!list.length){body.innerHTML='<div id="trade-empty">No open offers from other players yet. Create one!</div>';return}
    for(const o of list)body.append(offerCard(o));
  }catch(e){
    body.innerHTML='<div id="trade-empty">Could not load offers — run the SQL setup (trade_offers).</div>';
    msg(e&&e.message?e.message:String(e),true);
  }
}

async function acceptOffer(o,uid){
  if(busy)return;
  if(!sbCurrentUser()){msg("Sign in to accept a trade.",true);return}
  const item=state.inventory.find(i=>String(i.uid)===String(uid));
  if(!item){msg("Pick one of your MAX cards.",true);return}
  if(!confirm(`SEND TRADE REQUEST to ${o.seller_name||"PLAYER"}?\n\nYOU GIVE: ${itemLine(item)}\nYOU GET: ${snapLabel(o.offer_item||{})}\n\nThe seller must confirm before the cards move.`))return;
  busy=true;
  try{
    await sbRequest("/rest/v1/rpc/trade_request_offer",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_id:Number(o.id),p_my_item:itemSnapshot(item)})});
    msg("TRADE REQUEST SENT - waiting for the seller to confirm.");
    setTimeout(()=>{if(dlg.open)render()},3000);
  }catch(e){msg(e&&e.message?e.message:"Trade failed.",true)}
  finally{busy=false}
}

async function renderCreate(){
  const body=gid("trade-body");
  if(!state.inventory.length){body.innerHTML='<div id="trade-empty">You have no MAX cards yet.</div>';return}
  body.innerHTML='<div id="trade-empty">Loading cards…</div>';
  await ensureImages(MAX_IDS);
  const wantIds=MAX_IDS.filter(id=>imgOK[id]!==false||id===SLY_ID);
  trOwnUid=state.inventory[0].uid;
  trWantId=null;
  body.replaceChildren();
  const form=document.createElement("div");form.className="trade-form";

  const ownLabel=document.createElement("div");ownLabel.className="trade-pick-label";ownLabel.textContent="YOUR MAX — pick the card you give";
  const ownInfo=document.createElement("div");ownInfo.className="trade-pick-note";ownInfo.textContent=itemLine(state.inventory[0]);
  const ownGrid=buildGrid(state.inventory,trOwnUid,it=>{trOwnUid=it.uid;ownInfo.textContent=itemLine(it)},{key:it=>it.uid,badge:it=>"x"+itemMultiplier(it)});
  form.append(ownLabel,ownGrid,ownInfo);

  const wantLabel=document.createElement("div");wantLabel.className="trade-pick-label";wantLabel.textContent="YOU WANT — pick a MAX card (or ANY)";
  const wantInfo=document.createElement("div");wantInfo.className="trade-pick-note";wantInfo.textContent="ANY MAX";
  const wantGrid=buildGrid(wantIds.map(id=>({id})),null,it=>{trWantId=it.id;wantInfo.textContent=`MAX ${it.id} · ${getMaxMeta(it.id).rarity}`},{key:it=>it.id});
  const anyTile=document.createElement("button");
  anyTile.type="button";anyTile.className="trade-tile any sel";anyTile.textContent="ANY";
  anyTile.addEventListener("click",()=>{
    trWantId=null;wantInfo.textContent="ANY MAX";
    wantGrid.querySelectorAll(".trade-tile").forEach(x=>x.classList.remove("sel"));
    anyTile.classList.add("sel");
  });
  wantGrid.prepend(anyTile);
  form.append(wantLabel,wantGrid,wantInfo);

  const mutBox=document.createElement("div");
  mutBox.innerHTML=`<div class="trade-pick-label">MUTATIONS YOU WANT</div><div class="trade-mutgrid">${MUTS.map(k=>`<label style="--c:${WEATHER_DEFS[k].chip}"><input type="checkbox" value="${k}"> ${WEATHER_DEFS[k].label}</label>`).join("")}</div><div id="tr-mut-info" class="trade-pick-note">No mutation requirement</div>`;
  const updateMutInfo=()=>{
    const sel=[...mutBox.querySelectorAll("input:checked")].map(x=>x.value);
    const info=gid("tr-mut-info");
    if(info)info.textContent=sel.length?("WANTED: "+sel.map(k=>WEATHER_DEFS[k].label).join(" · ")):"No mutation requirement";
  };
  mutBox.querySelectorAll("input").forEach(i=>i.addEventListener("change",updateMutInfo));
  form.append(mutBox);

  const noteLabel=document.createElement("label");
  noteLabel.textContent="NOTE — write anything about your MAX";
  const note=document.createElement("textarea");
  note.id="tr-note";note.maxLength=500;note.placeholder="Card, mutations, what you want, anything...";
  noteLabel.append(note);
  form.append(noteLabel);

  const create=document.createElement("button");
  create.id="trade-create";create.type="button";create.textContent="CREATE OFFER";
  create.addEventListener("click",createOffer);
  form.append(create);

  body.append(form);
}

async function createOffer(){
  if(busy)return;
  if(!sbCurrentUser()){msg("Sign in to create an offer.",true);return}
  const item=state.inventory.find(i=>String(i.uid)===String(trOwnUid));
  if(!item){msg("Pick a MAX to offer.",true);return}
  const muts=[...dlg.querySelectorAll(".trade-mutgrid input:checked")].map(x=>x.value);
  const note=gid("tr-note")?gid("tr-note").value.slice(0,500):"";
  busy=true;
  try{
    await sbRequest("/rest/v1/rpc/trade_create_offer",{method:"POST",body:JSON.stringify({p_offer_item:itemSnapshot(item),p_want_item_id:trWantId,p_want_mutations:muts,p_note:note})});
    msg("Offer created.");
    setTab("mine");
  }catch(e){msg(e&&e.message?e.message:"Could not create offer — run the SQL setup.",true)}
  finally{busy=false}
}

function myOfferCard(o){
  const it=o.offer_item||{};
  const card=document.createElement("div");card.className="trade-offer";
  const info=document.createElement("div");
  const wantMuts=Array.isArray(o.want_mutations)?o.want_mutations:[];
  const status=o.status||"open";
  info.innerHTML=`<div class="trade-line">YOU OFFER ${esc(snapLabel(it))}</div>
  <div class="trade-want">WANTS: ${esc(o.want_item_id?"MAX "+o.want_item_id:"ANY MAX")}${wantMuts.length?" · "+esc(wantMuts.join(", ").toUpperCase()):""}</div>
  ${o.note?`<div class="trade-note">"${esc(o.note)}"</div>`:""}
  <div class="trade-act"></div>`;
  if(Number(it.fe)>0){const line=info.querySelector(".trade-line");if(line)line.append(feInline())}
  const mutChips=makeChips(Array.isArray(it.mutations)?it.mutations:[],it.tier||null);
  if(mutChips){const line=info.querySelector(".trade-line");if(line)line.append(mutChips)}
  const wantChips=makeChips(wantMuts,null);
  if(wantChips){const line=info.querySelector(".trade-want");if(line)line.append(wantChips)}
  if(status==="requested"){
    const req=document.createElement("div");req.className="trade-want";
    req.textContent="REQUEST FROM "+(o.accepted_name||"PLAYER")+" - GIVES: "+snapLabel(o.accepted_item||{});
    info.querySelector(".trade-act").before(req);
  }
  const act=info.querySelector(".trade-act");
  if(status==="requested"){
    const ok=document.createElement("button");ok.type="button";ok.className="trade-cancel";ok.textContent="CONFIRM TRADE";
    ok.addEventListener("click",()=>confirmOffer(o.id));
    const no=document.createElement("button");no.type="button";no.className="trade-cancel";no.textContent="DECLINE";
    no.addEventListener("click",()=>declineOffer(o.id));
    act.append(ok,no);
  }else{
    const b=document.createElement("button");b.type="button";b.className="trade-cancel";b.textContent="CANCEL OFFER";
    b.addEventListener("click",()=>cancelOffer(o.id));
    act.append(b);
  }
  card.append(offerImage(it.id),info);
  return card;
}

async function cancelOffer(id){
  if(busy)return;busy=true;
  try{
    await sbRequest("/rest/v1/rpc/trade_cancel_offer",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_id:Number(id)})});
    msg("Offer cancelled.");render();
  }catch(e){msg(e&&e.message?e.message:"Could not cancel.",true)}
  finally{busy=false}
}

async function confirmOffer(id){
  if(busy)return;busy=true;
  try{
    await sbRequest("/rest/v1/rpc/trade_confirm_offer",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_id:Number(id)})});
    msg("TRADE CONFIRMED - both cards are delivered in a few seconds.");render();
  }catch(e){msg(e&&e.message?e.message:"Could not confirm.",true)}
  finally{busy=false}
}

async function declineOffer(id){
  if(busy)return;busy=true;
  try{
    await sbRequest("/rest/v1/rpc/trade_decline_offer",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({p_id:Number(id)})});
    msg("Request declined.");render();
  }catch(e){msg(e&&e.message?e.message:"Could not decline.",true)}
  finally{busy=false}
}

const tradeSeen=new Set();
async function pollTradeRequests(){
  const u=sbCurrentUser();if(!u)return;
  try{
    const rows=await sbRequest(`/rest/v1/trade_offers?select=id,accepted_name&seller=eq.${encodeURIComponent(u.id)}&status=eq.requested&limit=20`);
    for(const r of rows||[]){
      const key=String(r.id)+":"+String(r.accepted_name||"");
      if(tradeSeen.has(key))continue;
      tradeSeen.add(key);
      notify("TRADE REQUEST",`${r.accepted_name||"PLAYER"} WANTS YOUR OFFER`);
    }
  }catch{}
}
setTimeout(pollTradeRequests,3000);
setInterval(pollTradeRequests,15000);

async function renderMine(){
  const body=gid("trade-body");
  const u=sbCurrentUser();
  if(!u){body.innerHTML='<div id="trade-empty">Sign in to see your offers.</div>';return}
  body.innerHTML='<div id="trade-empty">Loading…</div>';
  try{
    const rows=await sbRequest(`/rest/v1/trade_offers?select=*&seller=eq.${encodeURIComponent(u.id)}&order=created_at.desc&limit=30`);
    body.replaceChildren();
    const list=(rows||[]).filter(o=>o.status==="open"||o.status==="requested");
    if(!list.length){body.innerHTML='<div id="trade-empty">You have no open offers or pending requests.</div>';return}
    for(const o of list)body.append(myOfferCard(o));
  }catch(e){body.innerHTML='<div id="trade-empty">Could not load your offers.</div>';msg(e&&e.message?e.message:"",true)}
}

async function render(){
  renderTabs();
  const body=gid("trade-body");if(!body)return;
  msg("");
  if(tab==="offers")return renderOffers();
  if(tab==="create")return renderCreate();
  return renderMine();
}

btn.addEventListener("click",()=>{
  if(document.querySelector("dialog[open]"))return;
  renderTabs();render();
  dlg.showModal();
});
gid("trade-close").addEventListener("click",()=>dlg.close());
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
dlg.addEventListener("click",e=>{const t=e.target.closest("button[data-tab]");if(!t)return;setTab(t.dataset.tab)});
gid("trade-refresh").addEventListener("click",()=>render());
document.addEventListener("keydown",e=>{if(dlg.open&&[" ","a","c","m"].includes(e.key.toLowerCase()))e.stopImmediatePropagation()},true);
setInterval(()=>{if(dlg.open&&tab==="offers")renderOffers()},15000);
})();
