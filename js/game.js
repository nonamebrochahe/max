
"use strict";
const $ = id => document.getElementById(id);
const STORAGE_KEY = "max_click_simulator_v3"; // Keep the original save key.
const BACKUP_KEY = "max_click_simulator_v3_backup";
const OLD_STORAGE_KEY = "max_click_simulator_count";
const SOUND_STORAGE_KEY = "max_click_simulator_sound";
const MUSIC_VOLUME_STORAGE_KEY = "max_click_simulator_music_volume";
const SFX_VOLUME_STORAGE_KEY = "max_click_simulator_sfx_volume";
const TOTAL_IMAGES = 10, TOTAL_SOUNDS = 5, COMBO_WINDOW = 850;
const COMMON_IMAGES = [1,2,3];
const SPECIAL_ID = 14; // MOON BLUE special card -> maxspecialcard1.png (no colour in the png, colour comes from CSS effects)
const SLY_ID = 35;    // SECRET SLY card -> sly1.png (1 in 1,000,000 clicks)
const GOLD_EXTRA_IDS=Array.from({length:17},(_,i)=>i+15); // max15.png ... max31.png: drop them next to the HTML and they join the Gold Egg
const MAX_IDS = [...Array.from({length:13},(_,i)=>i+1),SPECIAL_ID,SLY_ID,...GOLD_EXTRA_IDS,32,33,34]; // 32-34 = new eggs-only MAX (max32.jpg, max33.png, max34.png)
const MUTATION_CHANCE = 0.001; // 0.1% per manual click: about 1 in 1,000 clicks.
const SPECIAL_CHANCE = 1/134000; // MOON BLUE special: 1 in 134,000 manual clicks.
const SLY_CHANCE = 1/1000000; // SECRET SLY: 1 in 1,000,000 manual clicks (x100 multiplier).
const LEGENDARY_MUTATION_CHANCE = 0.01; // 1% of mutation drops are MAX10.
const EGG_CHANCE=.008, EGG_LIFETIME=30000, EGG_PITY=400, EGG_MIN_CLICKS=150, EGG_PRICE=100000;
const EGG_DELAY_MIN=300000, EGG_DELAY_MAX=600000;
// ===== EGGS: silver (cheap) < rainbow (original) < gold (premium). Edit prices / pools / odds here. =====
const EGGS={
  silver:{shop:true,label:"SILVER EGG",fallback:"SILVER<br>EGG",price:25000,offerWeight:35,ad:"silveregg.png",egg:"silveregg.png",
    pool:[{id:5,weight:18},{id:6,weight:18},{id:7,weight:14},{id:8,weight:14},{id:9,weight:8},{id:10,weight:8},{id:32,weight:20}]},
  rainbow:{shop:false,label:"RAINBOW EGG",fallback:"RAINBOW<br>MAX EGG",price:EGG_PRICE,offerWeight:45,ad:"rainbowmaxeggad.png",egg:"rainbowmaxegg.png",
    pool:[{id:11,weight:60},{id:12,weight:30},{id:13,weight:10}]},
  gold:{shop:true,label:"GOLD EGG",fallback:"GOLD<br>EGG",price:250000,offerWeight:20,ad:"goldegg.png",egg:"goldegg.png",
    // GOLD pool never contains the Rainbow Egg MAX (11-13). Extra MAX files max15..max31 are added automatically if they exist (see GOLD_EXTRA_IDS).
    pool:[{id:33,weight:30},{id:34,weight:10},{id:32,weight:14},{id:9,weight:23},{id:10,weight:23}]},
  red:{shop:true,label:"RED EGG",fallback:"RED<br>EGG",price:20000000,offerWeight:6,ad:"redegg.png",egg:"redegg.png",
    // Very expensive top-tier egg: MAX 21/22/23/25 are MYTHIC x8+; Moon Blue (14) is the ultra-rare x25 chase card.
    pool:[{id:21,weight:26},{id:22,weight:26},{id:23,weight:22},{id:25,weight:22},{id:14,weight:4},{id:34,weight:6}]}
};
const GOLD_EXTRA_WEIGHT=12;
const IMG_OK={}; // filled by the preloader below: which extra images really exist
const EGG_IDS=[...new Set([...Object.values(EGGS).flatMap(e=>e.pool.map(p=>p.id)),...GOLD_EXTRA_IDS])].filter(id=>id>=11);
function eggPool(type){
  const e=EGGS[type||eggType]||EGGS.rainbow;
  if(e!==EGGS.gold)return e.pool;
  return [...e.pool,...GOLD_EXTRA_IDS.filter(id=>IMG_OK[id]).map(id=>({id,weight:GOLD_EXTRA_WEIGHT}))];
}
function isEggMax(id){return EGG_IDS.includes(id)}
let eggType="rainbow"; // type of the egg currently on offer / being hatched (in memory only, like the offer itself)
function eggPrice(type){const e=EGGS[type||eggType]||EGGS.rainbow;return Math.round(e.price*(1-.1*perk("egg")))}
function cheapestEggPrice(){return Math.min(...Object.keys(EGGS).map(k=>eggPrice(k)))}
function pickEggType(){
  const keys=Object.keys(EGGS).filter(k=>eggPrice(k)<=state.balance);
  if(!keys.length)return "rainbow";
  let r=Math.random()*keys.reduce((sum,k)=>sum+EGGS[k].offerWeight,0);
  for(const k of keys){r-=EGGS[k].offerWeight;if(r<0)return k}
  return keys[0];
}
// BIG UPDATE 6 helpers: DOUBLE FOREVER (x2 click/auto/luck) + new perks. perk() is try/catch safe before load.
function dbl(){return perk("double")?2:1}
function clickPerkMult(){return dbl()*(1+.1*perk("power"))}
function autoPerkMult(){return dbl()*(1+.1*perk("autoboost"))}
function weatherLuck(){return dbl()*(1+.2*perk("storm"))}
function eggDelay(){return EGG_DELAY_MIN+Math.floor(Math.random()*(EGG_DELAY_MAX-EGG_DELAY_MIN+1))}
// MAX1-MAX9 are Common. MAX10 is Legendary.
// MAX11-MAX13 come from the Rainbow Egg, but their rarities use only the
// normal four-tier system: Common, Rare, Epic and Legendary.
const MAX_META={
  // MAX1-4 COMMON (default), MAX5-6 RARE, MAX7-8 EPIC, MAX9-10 LEGENDARY
  5:{rarity:"RARE",multiplier:1.5,sellValue:100},
  6:{rarity:"RARE",multiplier:1.5,sellValue:100},
  7:{rarity:"EPIC",multiplier:2,sellValue:200},
  8:{rarity:"EPIC",multiplier:2,sellValue:200},
  9:{rarity:"LEGENDARY",multiplier:3,sellValue:300},
  10:{rarity:"LEGENDARY",multiplier:3,sellValue:300},
  11:{rarity:"RARE",multiplier:1.5,sellValue:1500},
  12:{rarity:"EPIC",multiplier:2,sellValue:5000},
  13:{rarity:"LEGENDARY",multiplier:3,sellValue:15000},
  14:{rarity:"SECRET",multiplier:25,sellValue:500000},
  // RED EGG SECRET/MYTHIC cards — minimum x8 multipliers
  21:{rarity:"MYTHIC",multiplier:8,sellValue:250000},
  22:{rarity:"MYTHIC",multiplier:8,sellValue:250000},
  23:{rarity:"MYTHIC",multiplier:8,sellValue:250000},
  25:{rarity:"MYTHIC",multiplier:8,sellValue:250000},
  // 15-31 (optional extra Gold Egg MAX): generic LEGENDARY stats, see below
  32:{rarity:"EPIC",multiplier:2.5,sellValue:3000},        // SILVER EGG
  33:{rarity:"LEGENDARY",multiplier:4,sellValue:40000},   // GOLD EGG
  34:{rarity:"MYTHIC",multiplier:6,sellValue:120000},     // GOLD EGG (rarest)
  35:{rarity:"SECRET",multiplier:100,sellValue:5000000}   // SECRET SLY (1 in 1,000,000 clicks)
};
function getMaxMeta(id){return MAX_META[id]||(id>=15&&id<=31?{rarity:"LEGENDARY",multiplier:3.5,sellValue:20000}:{rarity:"COMMON",multiplier:1,sellValue:25})}
// ===== WEATHER MUTATIONS =====
// A mutation can only be rolled while its own weather is active, on the EQUIPPED MAX, once per type.
// Mutations are permanent, stack by multiplication, and a MAX can hold all five.
const WEATHER_ORDER=["windy","fog","rainy","frozen","stormy","meteor","aurora","snowy","sunny","heatwave","heavenly"];
const WEATHER_DEFS={
  windy: {label:"WINDY", chance:.005, mult:1.25,color:"#5fd1b8",chip:"#b8f1e4"},
  rainy: {label:"RAINY", chance:.004, mult:1.5, color:"#4f8fd9",chip:"#bcd8fb"},
  frozen:{label:"FROZEN",chance:.003, mult:1.75,color:"#7fd6ff",chip:"#d7f3ff"},
  stormy:{label:"STORMY",chance:.0015,mult:2,   color:"#6a5acd",chip:"#cfc7fb"},
  aurora:{label:"AURORA",chance:.0005,mult:3,   color:"#3ff0a0",chip:"#c4ffe4"},
  fog:   {label:"FOGGY", chance:.0045,mult:1.4, color:"#9fb3c8",chip:"#dfe8f1"},
  meteor:{label:"METEOR",chance:.001, mult:2.5, color:"#ff8a3d",chip:"#ffd9b8"},
  snowy:   {label:"SNOWY",   chance:.0035,mult:1.6,color:"#cfe8ff",chip:"#eaf5ff"},
  sunny:   {label:"SUNNY",   chance:.0045,mult:1.3,color:"#ffd34d",chip:"#fff0a8"},
  heatwave:{label:"HEATWAVE",chance:.002, mult:2.2,color:"#ff6a3d",chip:"#ffc2a8"},
  // SECRET WEATHER: ultra rare, never shows in the forecast, x50 mutation.
  heavenly:{label:"HEAVENLY",chance:1,mult:50,color:"#fff6c9",chip:"#ffffff"},
  // SHOWERS: they do not roll a normal mutation, they roll a permanent GOLD / RAINBOW tier (see TIER_DEFS).
  goldshower:   {label:"GOLDEN SHOWER", chance:.003, mult:5,  tier:"gold",   color:"#e2ac20",chip:"#ffe08a"},
  rainbowshower:{label:"RAINBOW SHOWER",chance:.0015,mult:10, tier:"rainbow",color:"#af65ff",chip:"#e3c4ff"}
};
// GOLD = x5 and RAINBOW = x10 on top of ALL the weather mutations of that MAX. Permanent. Rainbow replaces gold.
const TIER_DEFS={
  gold:   {label:"GOLD",   mult:5, rank:1,color:"#e2ac20",chip:"#ffe08a"},
  rainbow:{label:"RAINBOW",mult:10,rank:2,color:"#af65ff",chip:"linear-gradient(90deg,#ffb3c1,#fff3a8,#b5f5d4,#b8dcff,#e3c4ff)"}
};
function itemTier(item){return item&&typeof item.t==="string"&&TIER_DEFS[item.t]?item.t:null}
function mutLabels(item){const t=itemTier(item);return [...(t?[TIER_DEFS[t].label]:[]),...itemMutations(item).map(k=>WEATHER_DEFS[k].label)]}
function itemHasMut(item){return mutLabels(item).length>0}
function cleanMutations(raw){
  if(!Array.isArray(raw))return [];
  const out=[];for(const k of raw)if(typeof k==="string"&&WEATHER_DEFS[k]&&!WEATHER_DEFS[k].tier&&!out.includes(k))out.push(k);
  return WEATHER_ORDER.filter(k=>out.includes(k)).length===out.length?out:out;
}
function itemMutations(item){return item&&Array.isArray(item.m)?item.m:[]}
const FE_IDS=[14,21,22,23,25];
const FE_MULT=2;
function itemMutMult(item){let m=1;for(const k of itemMutations(item))m*=WEATHER_DEFS[k].mult;const t=itemTier(item);if(t)m*=TIER_DEFS[t].mult;return Math.round(m*100)/100}
function itemMultiplier(item){const fe=item&&item.fe?FE_MULT:1;return Math.round(getMaxMeta(item.id).multiplier*itemMutMult(item)*fe*100)/100}
function updateFeFlag(){
  const visual=$("max-visual"),it=equippedItem();
  if(!visual)return;
  let f=$("fe-flag");
  if(!it||!it.fe){if(f)f.remove();return}
  if(!f){f=document.createElement("span");f.id="fe-flag";f.className="fe-flag";f.textContent="FIRST EDITION";visual.append(f)}
}
async function assignFirstEdition(inv){
  if(!inv||!FE_IDS.includes(inv.id)||!sbCurrentUser())return;
  // only ONE copy per player per MAX may carry the first-edition flag
  if(state.inventory.some(i=>i.id===inv.id&&i.fe))return;
  try{
    const slot=Number(await sbRequest("/rest/v1/rpc/claim_first_edition",{method:"POST",body:JSON.stringify({p_max_id:inv.id})}));
    if(slot>0){
      for(const i of state.inventory)if(i.id===inv.id&&i!==inv)delete i.fe;
      inv.fe=slot;saveGame();updateUI();if(collectionPanel.open)renderCollection();updateFeFlag();
    }
  }catch{}
}
async function syncFirstEditions(){
  if(!sbCurrentUser())return;
  try{
    const rows=await sbRequest("/rest/v1/rpc/my_first_editions",{method:"POST",body:"{}"});
    const map={};for(const r of rows||[])map[Number(r.max_id)]=Number(r.slot);
    let changed=false;
    for(const id of FE_IDS){
      const owned=state.inventory.filter(i=>i.id===id);
      if(!owned.length)continue;
      if(map[id]){
        const flagged=owned.filter(i=>i.fe);
        if(!flagged.length){owned[0].fe=map[id];changed=true}
        else{
          for(const i of flagged.slice(1)){delete i.fe;changed=true}
          if(flagged[0].fe!==map[id]){flagged[0].fe=map[id];changed=true}
        }
      }else{
        const slot=Number(await sbRequest("/rest/v1/rpc/claim_first_edition",{method:"POST",body:JSON.stringify({p_max_id:id})}));
        if(slot>0){
          for(const i of owned)delete i.fe;
          owned[0].fe=slot;map[id]=slot;changed=true;
        }
      }
    }
    if(changed){saveGame();updateUI();if(collectionPanel.open)renderCollection();updateFeFlag()}
  }catch{}
}
function itemSellValue(item){return Math.floor(getMaxMeta(item.id).sellValue*itemMutMult(item))}
function fmtMult(n){return String(Math.round(n*100)/100)}
function fmtMultShort(n){n=Number(n)||1;return n<1000?String(Math.round(n*100)/100):fmtBig(n)}
function mutWarn(item){const m=mutLabels(item);return m.length?`\n\nThis MAX has permanent mutations: ${m.join(", ")}`:""}
function equippedItem(){return state.inventory.find(i=>i.uid===state.equippedUid)||null}
function equippedMultiplier(){const it=equippedItem();return it?itemMultiplier(it):getMaxMeta(currentImage).multiplier}
const MAX_FILES={14:"maxspecialcard1.png",32:"max32.jpeg",35:"sly1.jpeg"};
function maxSrc(id){return MAX_FILES[id]||`max${id}.png`}
const EGG_MAXES=EGGS.rainbow.pool;
const LIMIT = Number.MAX_VALUE; // practically no cap (was MAX_SAFE_INTEGER ~9Qa)
const isInt = n => typeof n === "number" && Number.isFinite(n) && Number.isInteger(n);
// ===== NUMBER SHORTENING (K / M / B / T / Qa ...) — toggle in SETTINGS, default ON =====
const ABBREV_KEY="maxNumberAbbrev";
let abbrevOn=true;try{abbrevOn=localStorage.getItem(ABBREV_KEY)!=="off"}catch{}
const NUM_SUFFIX=["","K","M","B","T","Qa","Qi","Sx","Sp","Oc","No","Dc","Ud","Dd","Td","Qad","Qid","Sxd","Spd","Ocd","Nod","Vg"];
function fmtBig(n,commas){
  n=Number(n);if(!Number.isFinite(n))return "0";
  n=Math.floor(n);
  if(!abbrevOn||Math.abs(n)<1000){
    if(n<1e21)return commas?n.toLocaleString("en-US"):String(n);
    return n.toLocaleString("en-US",{useGrouping:!!commas,maximumFractionDigits:0});
  }
  const neg=n<0;if(neg)n=-n;
  let t=Math.floor(Math.log10(n)/3);
  if(t>=NUM_SUFFIX.length)return (neg?"-":"")+n.toExponential(2).replace("e+","e");
  let v=n/Math.pow(10,t*3);
  if(v>=1000){v/=1000;t++}else if(v<1){v*=1000;t--}
  if(t>=NUM_SUFFIX.length)return (neg?"-":"")+n.toExponential(2).replace("e+","e");
  v=Math.floor(v*100)/100;
  return (neg?"-":"")+String(v)+NUM_SUFFIX[t];
}
window.fmtBig=fmtBig;
// REBIRTH INTEGRATION: keep all auto-clicker code, levels and historical progress.
// Future rebirth unlock can replace this gate. On unlock, reset autoTimestamp to
// Date.now(), autoRemainder to 0, saveGame(), checkShopUnlocks(), updateUI(), startAuto().
function isAutoEnabled(){return false}
const safe = (n, fallback = 0) => isInt(n) && n >= 0 ? n : fallback;
const asInt = (n,fallback=0) => (typeof n === "number" || (typeof n === "string" && /^\d+$/.test(n))) ? safe(Number(n),fallback) : fallback;
const plus = (a,b) => Math.min(LIMIT,a+b);
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,value){try{localStorage.setItem(key,String(value));return localStorage.getItem(key)===String(value)}catch(e){console.warn("Could not save MAX data",e);return false}}
function parseSave(raw){
  try{const s=JSON.parse(raw);return s && typeof s==="object" && !Array.isArray(s) && asInt(s.balance,-1)>=0 ? s:null}catch{return null}
}
function sanitizeInventory(rawInventory,legacyEggs,equippedImage){
  const items=[],used=new Set();let nextUid=1;
  const add=(rawId,rawUid,rawMut,rawTier,rawFe)=>{
    const id=Number(rawId);if(!MAX_IDS.includes(id))return;
    let uid=asInt(rawUid,0);
    if(uid<1||used.has(uid)){while(used.has(nextUid))nextUid++;uid=nextUid}
    used.add(uid);nextUid=Math.max(nextUid,uid+1);const m=cleanMutations(rawMut);const o={uid,id};if(m.length)o.m=m;if(typeof rawTier==="string"&&TIER_DEFS[rawTier])o.t=rawTier;
    const fe=Math.floor(Number(rawFe)||0);if(fe>=1&&fe<=3)o.fe=fe;
    items.push(o);
  };
  if(Array.isArray(rawInventory)){
    for(const item of rawInventory){
      if(typeof item==="number")add(item,0);
      else if(item&&typeof item==="object")add(item.id,item.uid,item.m,item.t,item.fe);
    }
  }else{
    if(Array.isArray(legacyEggs))for(const id of legacyEggs)add(id,0);
    const oldEquipped=asInt(equippedImage);
    if(MAX_IDS.includes(oldEquipped)&&!items.some(item=>item.id===oldEquipped))add(oldEquipped,0);
  }
  // FIRST EDITION is one copy per player per MAX id — never two flags on the same card.
  const seenFe=new Set();
  for(const it of items){
    if(!it.fe)continue;
    if(!FE_IDS.includes(it.id)||seenFe.has(it.id)){delete it.fe;continue}
    seenFe.add(it.id);
  }
  return items;
}
function loadGame(raw){
  const old=asInt(read(OLD_STORAGE_KEY));
  const s=parseSave(raw)||{balance:old,total:old,manual:old};
  const balance=asInt(s.balance,old),level=asInt(s.autoLevel);
  // V4.4 used clickLevel. Also accept older numeric-string and power-only saves.
  const storedPower=asInt(s.clickPower,1);
  const clickLevel=asInt(s.clickLevel,asInt(s.mousePowerLevel,Math.max(0,storedPower-1)));
  const inventory=sanitizeInventory(s.inventory,s.eggCollection,s.equippedImage);
  const eggCollection=Array.isArray(s.eggCollection)?s.eggCollection.map(Number).filter(id=>isEggMax(id)):inventory.filter(item=>isEggMax(item.id)).map(item=>item.id);
  const nextInventoryUid=Math.max(asInt(s.nextInventoryUid,1),inventory.reduce((max,item)=>Math.max(max,item.uid+1),1));
  return {balance,total:Math.max(balance,asInt(s.total,balance)),manual:asInt(s.manual),auto:asInt(s.auto),autoLevel:level,unlockedOffer:Math.max(level,Math.min(plus(level,1),asInt(s.unlockedOffer))),bestCombo:asInt(s.bestCombo),autoTimestamp:isAutoEnabled()?(asInt(s.autoTimestamp)||Date.now()):Date.now(),autoRemainder:isAutoEnabled()?Math.min(999,asInt(s.autoRemainder)):0,clickLevel,clickOffer:Math.max(clickLevel,Math.min(plus(clickLevel,1),asInt(s.clickOffer))),revision:asInt(s.revision),lastHit:["gold","rainbow"].includes(s.lastHit)?s.lastHit:"normal",lastReward:asInt(s.lastReward,-1)>=0?asInt(s.lastReward):null,nextHit:["gold","rainbow"].includes(s.nextHit)?s.nextHit:"normal",achievementClaims:Array.isArray(s.achievementClaims)?[...new Set(s.achievementClaims.filter(id=>typeof id==="string"))]:[],eggCollection,inventory,nextInventoryUid,equippedUid:asInt(s.equippedUid),eggOfferUntil:Math.min(Date.now()+EGG_LIFETIME,asInt(s.eggOfferUntil)),eggMisses:Math.min(EGG_PITY,asInt(s.eggMisses)),starterChosen:s.starterChosen===true,equippedImage:asInt(s.equippedImage),autoBuy:s.autoBuy===true};
}
function getSavedRaw(){
  const main=read(STORAGE_KEY),backup=read(BACKUP_KEY),m=parseSave(main),b=parseSave(backup);
  if(!m)return b?backup:null;
  if(b && asInt(b.revision)>asInt(m.revision))return backup;
  return main;
}
let lastSavedRaw=getSavedRaw();
let state=loadGame(lastSavedRaw),soundEnabled=read(SOUND_STORAGE_KEY)!=="off";
function snapshot(){
  // Keep quests, daily progress, rebirths, RP and perks inside the main save/export too.
  let bigUpdate={};
  try{const saved=JSON.parse(read("max_click_simulator_bigupdate3")||"{}");if(saved&&typeof saved==="object"&&!Array.isArray(saved))bigUpdate=saved}catch{}
  return {...state,bigUpdate,clickPower:plus(state.clickLevel,1),schemaVersion:14};
}
let saveWarning=false;
function saveGame(){
  const latest=parseSave(getSavedRaw());
  state.revision=plus(Math.max(state.revision,asInt(latest?.revision)),1);
  const raw=JSON.stringify(snapshot());
  const mainOK=write(STORAGE_KEY,raw),backupOK=write(BACKUP_KEY,raw);
  if(mainOK||backupOK){lastSavedRaw=raw;write(OLD_STORAGE_KEY,state.balance)}
  saveWarning=!mainOK||!backupOK;
  const status=$("save-status");status.textContent=mainOK&&backupOK?"SAVE: OK":mainOK||backupOK?"SAVE: PARTIAL":"SAVE: FAILED";status.classList.toggle("error",saveWarning);
  return mainOK||backupOK;
}
const frame=$("max-visual"),maxButton=$("max-button"),maxImage=$("max"),counter=$("counter"),income=$("income"),comboDisplay=$("combo"),shop=$("shop"),card=$("shop-card"),buyButton=$("buy-button"),panel=$("achievements-panel"),achButton=$("achievements-button"),soundButton=$("sound-button");
const settingsPanel=$("settings-panel");
// SETTINGS: should newly dropped MAX (mutations + the 1/134K card) be equipped automatically? Default OFF.
const AUTO_EQUIP_KEY="max_click_simulator_auto_equip";
let autoEquipNew=read(AUTO_EQUIP_KEY)==="on";
const autoSlot=$("auto-slot"),powerSlot=$("power-slot"),powerCard=$("power-card"),powerBuy=$("power-buy"),autoBuyToggle=$("auto-buy-toggle");
function updateShopVisibility(){const visible=!autoSlot.hidden||!powerSlot.hidden;shop.hidden=!visible;document.body.classList.toggle("shop-visible",visible);document.body.classList.toggle("two-upgrades",!autoSlot.hidden&&!powerSlot.hidden)}
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
// The displayed rarity is a queued reward, consumed by the NEXT accepted click.
const RAINBOW_CHANCE=.01, GOLD_CHANCE=.05;
const HIT_MULTIPLIER={normal:1,gold:2,rainbow:5};
let lastVisualAt=-Infinity,lastVisualDuration=0;
function rollHit(){const r=Math.random()/dbl();return r<RAINBOW_CHANCE?"rainbow":r<RAINBOW_CHANCE+GOLD_CHANCE?"gold":"normal"}
function paintHit(){
  const hit=state.nextHit;
  frame.classList.toggle("gold-hit",hit==="gold");
  frame.classList.toggle("rainbow-hit",hit==="rainbow");
  // MOON BLUE special card: colour + aura come from these two classes.
  frame.classList.toggle("moon-card",currentImage===SPECIAL_ID);
  $("max-tilt").classList.toggle("moon",currentImage===SPECIAL_ID);
  const tag=$("rarity-tag");
  tag.hidden=true;
  tag.textContent="";
  if(window.wxCardSync)window.wxCardSync();
  maxButton.setAttribute("aria-label",currentImage?`Click MAX ${currentImage}`:"Click MAX");
  updateFeFlag();
}
function previewManualReward(){
  let reward=BigInt(getClickPower())*BigInt(HIT_MULTIPLIER[state.nextHit])*BigInt(Math.round(equippedMultiplier()*100))/100n;
  if(frenzyActive())reward*=2n;
  reward=reward*BigInt(Math.round(rebirthMult()*clickPerkMult()*100))/100n;
  const room=BigInt(LIMIT-state.balance);
  return Number(reward>room?room:reward);

}
function announceQueuedHit(){if(state.nextHit==="gold"||state.nextHit==="rainbow")playRareCue(state.nextHit)}
let bounceAnimation=null;
function animateHit(automatic=false){
  if(document.hidden)return;
  const now=performance.now();
  if(automatic&&now-lastVisualAt<lastVisualDuration)return;
  const duration=automatic?Math.max(180,Math.min(650,Math.round(900/Math.max(1,state.autoLevel)))):650;
  lastVisualAt=now;lastVisualDuration=duration;
  frame.classList.remove("bounce");void frame.offsetWidth;
  frame.style.setProperty("--bounce-ms",duration+"ms");
  frame.classList.add("bounce");
}
// Efficient binomial sampling for huge offline/automatic click batches.
// Beta splitting uses order statistics; small batches roll each click directly.
function randomOpen(){return Math.max(Number.MIN_VALUE,Math.random())}
function gammaSample(shape){
  const d=shape-1/3,c=1/Math.sqrt(9*d);
  for(;;){
    const x=Math.sqrt(-2*Math.log(randomOpen()))*Math.cos(2*Math.PI*Math.random());
    const t=1+c*x;if(t<=0)continue;
    const v=t*t*t,u=randomOpen();
    if(u<1-.0331*x*x*x*x||Math.log(u)<.5*x*x+d*(1-v+Math.log(v)))return d*v;
  }
}
function binomial(n,p){
  let result=0;
  while(n>128&&p>0&&p<1){
    const k=Math.floor(n/2)+1;
    const x=gammaSample(k),y=gammaSample(n-k+1),u=x/(x+y);
    if(u>p){n=k-1;p=Math.min(1,p/u)}
    else{result+=k;n-=k;p=Math.max(0,(p-u)/(1-u))}
  }
  if(p>=1)return result+n;
  if(p<=0)return result;
  for(let i=0;i<n;i++)if(Math.random()<p)result++;
  return result;
}
function autoRewards(clicks,room){
  state.lastReward=null;
  const n=Number(clicks>BigInt(LIMIT)?BigInt(LIMIT):clicks);
  if(n===0)return 0;
  let reward=BigInt(HIT_MULTIPLIER[state.nextHit]);
  state.lastHit=state.nextHit;
  if(n<=128){
    for(let i=1;i<n;i++){state.lastHit=rollHit();reward+=BigInt(HIT_MULTIPLIER[state.lastHit])}
  }else{
    const middle=n-2;
    const RC=RAINBOW_CHANCE*dbl(),GC=GOLD_CHANCE*dbl();const rainbow=binomial(middle,RC);
    const gold=binomial(middle-rainbow,GC/(1-RC));
    state.lastHit=rollHit();
    reward+=BigInt(middle)+4n*BigInt(rainbow)+BigInt(gold)+BigInt(HIT_MULTIPLIER[state.lastHit]);
  }
  state.nextHit=rollHit();
  const finalReward=reward*BigInt(Math.round(equippedMultiplier()*autoPerkMult()*100))/100n;
  return Number(finalReward>room?room:finalReward);
}
let currentImage=0;
const preloadedImages=MAX_IDS.map(id=>{const img=new Image();if(GOLD_EXTRA_IDS.includes(id))img.addEventListener("load",()=>{if(img.naturalWidth)IMG_OK[id]=true;if(typeof renderEggShop==="function"){const l=document.getElementById("egg-shop-list");if(l)l.dataset.sig=""}});img.src=maxSrc(id);return img});
function availableImages(){return [...new Set(state.inventory.map(item=>item.id))]}
function addInventoryItem(id){
  if(!MAX_IDS.includes(id))return null;
  let uid=Math.max(1,asInt(state.nextInventoryUid,1));
  while(state.inventory.some(item=>item.uid===uid))uid++;
  state.nextInventoryUid=uid+1;
  const item={uid,id};state.inventory.push(item);
  if(isEggMax(id))state.eggCollection.push(id);
  return item;
}
function equipInventoryItem(uid,persist=false){
  const item=state.inventory.find(entry=>entry.uid===uid);if(!item)return false;
  const previousImage=currentImage;
  state.equippedUid=item.uid;state.equippedImage=item.id;currentImage=item.id;
  maxImage.src=maxSrc(item.id);frame.classList.remove("bounce");paintHit();
  // Settle animation for the MOON BLUE card whenever it becomes the equipped card.
  if(item.id===SPECIAL_ID&&previousImage!==SPECIAL_ID)restartAnimation(maxImage,"moon-arrive");
  else if(item.id!==SPECIAL_ID)maxImage.classList.remove("moon-arrive");
  if(persist)saveGame();
  return true;
}
function setMaxImage(id,persist=false){
  const item=state.inventory.find(entry=>entry.id===id);
  return item?equipInventoryItem(item.uid,persist):false;
}
function restoreMaxImage(){
  if(!state.starterChosen||!state.inventory.length){
    const starter=COMMON_IMAGES[Math.floor(Math.random()*COMMON_IMAGES.length)];
    const item=addInventoryItem(starter);
    state.starterChosen=true;state.equippedUid=item.uid;state.equippedImage=item.id;
  }
  let equipped=state.inventory.find(item=>item.uid===state.equippedUid);
  if(!equipped&&MAX_IDS.includes(state.equippedImage))equipped=state.inventory.find(item=>item.id===state.equippedImage);
  if(!equipped)equipped=state.inventory[0];
  if(equipped){state.equippedUid=equipped.uid;state.equippedImage=equipped.id;equipInventoryItem(equipped.uid,false)}
}
// Weighted mutation drops: higher rarity = lower weight.
const MUTATION_WEIGHTS={1:22,2:22,3:22,4:14,5:7,6:5,7:3,8:2,9:1.5,10:1};
function rollMutationMax(){
  const entries=Object.entries(MUTATION_WEIGHTS);
  let r=Math.random()*entries.reduce((sum,[,w])=>sum+w,0);
  for(const [id,w] of entries){r-=w;if(r<0)return Number(id)}
  return 1;
}
function maybeMutateMax(){
  // MOON BLUE special card: 1 / 134,000 per manual click. Auto-equips with a settle animation.
  if(Math.random()<SPECIAL_CHANCE*dbl()){
    const special=addInventoryItem(SPECIAL_ID);
    if(special){
      if(autoEquipNew)equipInventoryItem(special.uid,false);
      saveGame();
      notify("SECRET MAX!","MOON BLUE · 1 / 134,000 · ADDED TO INVENTORY");
      if(collectionPanel.open)renderCollection();
      return true;
    }
  }
  if(Math.random()>=MUTATION_CHANCE*dbl()*(1+.2*perk("mutant")))return false;
  const next=rollMutationMax();
  const item=addInventoryItem(next);if(!item)return false;
  if(autoEquipNew){equipInventoryItem(item.uid,false);restartAnimation(maxImage,"mutation-pop")}
  saveGame();
  const meta=getMaxMeta(next);
  notify(meta.rarity==="LEGENDARY"?"LEGENDARY MAX!":`${meta.rarity} MAX FOUND!`,`MAX ${next} · ADDED TO INVENTORY`);
  if(collectionPanel.open)renderCollection();
  return true;
}
function maybeRollSlyMax(){
  if(Math.random()>=SLY_CHANCE)return false;
  const item=addInventoryItem(SLY_ID);
  if(!item)return false;
  if(autoEquipNew)equipInventoryItem(item.uid,false);
  saveGame();
  notify("SECRET MAX!","SLY · 1 / 1,000,000 · x100 · ADDED TO INVENTORY");
  if(collectionPanel.open)renderCollection();
  return true;
}

function rollWeatherMutation(){
  const w=window.wxActiveType&&window.wxActiveType();if(!w)return false;
  const item=equippedItem();if(!item)return false;
  if(WEATHER_DEFS[w].tier){
    // GOLDEN / RAINBOW SHOWER: permanent GOLD (x5) or RAINBOW (x10) tier. Rainbow upgrades gold, never the other way round.
    const tdef=WEATHER_DEFS[w],tier=tdef.tier,cur=itemTier(item);
    if(cur&&TIER_DEFS[cur].rank>=TIER_DEFS[tier].rank)return false;
    if(Math.random()>=tdef.chance*weatherLuck())return false;
    item.t=tier;
    saveGame();
    restartAnimation(maxImage,"mutation-pop");
    if(window.wxCardSync)window.wxCardSync(true);
    notify(`${TIER_DEFS[tier].label} MUTATION!`,`MAX ${item.id} · x${TIER_DEFS[tier].mult} ALL MUTATIONS · PERMANENT · TOTAL x${fmtMult(itemMultiplier(item))}`);
    playRareCue("rainbow");
    updateUI();checkAchievements();
    if(collectionPanel.open)renderCollection();
    return true;
  }
  const have=itemMutations(item);if(have.includes(w))return false;
  const def=WEATHER_DEFS[w];if(Math.random()>=def.chance*weatherLuck())return false;
  item.m=WEATHER_ORDER.filter(k=>k===w||have.includes(k));
  saveGame();
  restartAnimation(maxImage,"mutation-pop");
  if(window.wxCardSync)window.wxCardSync(true);
  notify(`${def.label} MUTATION!`,`MAX ${item.id} · x${def.mult} PERMANENT · TOTAL x${fmtMult(itemMultiplier(item))}`);
  playRareCue("rainbow");
  updateUI();checkAchievements();
  if(collectionPanel.open)renderCollection();
  return true;
}
function restartAnimation(element,name){element.classList.remove(name);void element.offsetWidth;element.classList.add(name)}
frame.addEventListener("animationend",e=>{if(e.animationName==="maxBounce")frame.classList.remove("bounce")});
counter.addEventListener("animationend",e=>{if(e.animationName==="counterTick")counter.classList.remove("tick")});
// Audio: preserve escalating and overlapping manual sounds.
const AudioCtx=window.AudioContext||window.webkitAudioContext;
let audioCtx=null;try{if(AudioCtx)audioCtx=new AudioCtx({latencyHint:"interactive"})}catch{}
const buffers={},templates={},sources=new Set(),fallbacks=new Set();
let sfxGain=null;
if(audioCtx){try{sfxGain=audioCtx.createGain();sfxGain.connect(audioCtx.destination)}catch{}}
const rareTemplates={gold:new Audio("gold.mp3"),rainbow:new Audio("rainbow.mp3")};
for(const key of Object.keys(rareTemplates))rareTemplates[key].preload="auto";
const PLAYLIST=[
{src:"music1.mp3",cover:"music1.jpg",title:"Let it Happen - Tame Impala"},
{src:"music2.mp3",cover:"music2.png",title:"Endors Toi - Tame Impala"},
{src:"music3.mp3",cover:"music3.jpg",title:"Tous les mêmes - Stromae"},
{src:"music4.mp3",cover:"music4.jpg",title:"Dernière Danse - Indila"},
{src:"music5.mp3",cover:"music5.png",title:"Feel Good Inc. - Gorillaz"},
{src:"music6.mp3",cover:"music6.png",title:"I Wanna Be Yours - Arctic Monkeys"},
{src:"music7.mp3",cover:"music7.jpg",title:"Clint Eastwood - Gorillaz"},
{src:"music8.mp3",cover:"music8.jpg",title:"Plastic Beach - Gorillaz"}
];
let trackIndex=Math.floor(Math.random()*PLAYLIST.length);
const bgMusic=new Audio();
bgMusic.loop=false;bgMusic.preload="auto";
function loadTrack(i,autoplay=false){
  trackIndex=i;const t=PLAYLIST[i];
  bgMusic.src=t.src;
  $("music-cover").src=t.cover;$("music-title").textContent=t.title;
  if(autoplay&&soundEnabled){const r=bgMusic.play();if(r&&r.catch)r.catch(()=>{})}
}
function skipTrack(){
  let n;do{n=Math.floor(Math.random()*PLAYLIST.length)}while(PLAYLIST.length>1&&n===trackIndex);
  loadTrack(n,true);
}
bgMusic.addEventListener("ended",skipTrack);
bgMusic.addEventListener("error",()=>{if(PLAYLIST.length>1)setTimeout(skipTrack,500)});
loadTrack(trackIndex);
{
  const cover=$("music-cover"),menu=$("music-menu");let lp=null;
  const open=(x,y)=>{menu.hidden=false;const r=menu.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+"px";menu.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+"px"};
  cover.addEventListener("contextmenu",e=>{e.preventDefault();open(e.clientX,e.clientY)});
  cover.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;const x=e.clientX,y=e.clientY;lp=setTimeout(()=>open(x,y),500)});
  for(const ev of ["pointerup","pointerleave","pointercancel"])cover.addEventListener(ev,()=>clearTimeout(lp));
  $("music-skip").addEventListener("click",()=>{menu.hidden=true;skipTrack()});
  document.addEventListener("pointerdown",e=>{if(!menu.hidden&&!menu.contains(e.target))menu.hidden=true},true);
}
const musicVolumeSlider=$("music-volume"),musicVolumeValue=$("music-volume-value");
const sfxVolumeSlider=$("sfx-volume"),sfxVolumeValue=$("sfx-volume-value");
function readSfxVolume(){
  const raw=read(SFX_VOLUME_STORAGE_KEY);
  if(raw===null)return .70;
  const value=Number(raw);
  return Number.isFinite(value)?Math.max(0,Math.min(1,value)):.70;
}
let sfxVolume=readSfxVolume();
function setSfxVolume(value,persist=true){
  const numeric=Number(value);
  if(!Number.isFinite(numeric))return;
  sfxVolume=Math.max(0,Math.min(1,numeric/100));
  if(sfxGain)sfxGain.gain.setTargetAtTime(sfxVolume,audioCtx.currentTime,.015);
  const percent=Math.round(sfxVolume*100);
  sfxVolumeSlider.value=String(percent);
  sfxVolumeValue.textContent=`${percent}%`;
  if(persist)write(SFX_VOLUME_STORAGE_KEY,String(sfxVolume));
}
setSfxVolume(sfxVolume*100,false);
sfxVolumeSlider.addEventListener("input",()=>setSfxVolume(sfxVolumeSlider.value));
sfxVolumeSlider.addEventListener("change",()=>setSfxVolume(sfxVolumeSlider.value));
function readMusicVolume(){
  const raw=read(MUSIC_VOLUME_STORAGE_KEY);
  if(raw===null)return .18;
  const value=Number(raw);
  return Number.isFinite(value)?Math.max(0,Math.min(1,value)):.18;
}
let musicVolume=readMusicVolume();
function setMusicVolume(value,persist=true){
  const numeric=Number(value);
  if(!Number.isFinite(numeric))return;
  musicVolume=Math.max(0,Math.min(1,numeric/100));
  bgMusic.volume=musicVolume;
  const percent=Math.round(musicVolume*100);
  musicVolumeSlider.value=String(percent);
  musicVolumeValue.textContent=`${percent}%`;
  if(persist)write(MUSIC_VOLUME_STORAGE_KEY,String(musicVolume));
}
setMusicVolume(musicVolume*100,false);
let bgMusicStarted=false;
for(let i=1;i<=TOTAL_SOUNDS;i++){const a=new Audio(`click${i}.mp3`);a.preload="auto";templates[i]=a;if(audioCtx){fetch(`click${i}.mp3`).then(r=>{if(!r.ok)throw Error("Audio unavailable");return r.arrayBuffer()}).then(b=>audioCtx.decodeAudioData(b)).then(b=>{buffers[i]=b}).catch(()=>{})}}
function startBackgroundMusic(){
  if(window.__heavenlyWx)return; // HEAVENLY owns the audio during its weather
  if(!soundEnabled)return;
  bgMusic.volume=musicVolume;
  if(bgMusicStarted && !bgMusic.paused)return;
  const start=bgMusic.play();
  if(start && typeof start.catch==="function")start.then(()=>{bgMusicStarted=true}).catch(()=>{});
}
function unlockAudio(){if(audioCtx && audioCtx.state!=="running")audioCtx.resume().catch(()=>{});startBackgroundMusic()}
function playSound(i){
  if(!soundEnabled)return;unlockAudio();
  if(sfxVolume<=0)return;
  if(audioCtx && audioCtx.state==="running" && buffers[i]){try{const s=audioCtx.createBufferSource();s.buffer=buffers[i];s.connect(sfxGain||audioCtx.destination);sources.add(s);s.onended=()=>{sources.delete(s);s.disconnect()};s.start(0);return}catch{}}
  const a=templates[i].cloneNode(true);a.volume=sfxVolume;fallbacks.add(a);const done=()=>fallbacks.delete(a);a.addEventListener("ended",done,{once:true});a.addEventListener("error",done,{once:true});a.play().catch(done);
}
function playRareCue(hit){
  if(!soundEnabled||!rareTemplates[hit]||sfxVolume<=0)return;
  unlockAudio();
  const a=rareTemplates[hit].cloneNode(true);
  a.volume=(hit==="rainbow"?.6:.5)*sfxVolume;
  fallbacks.add(a);
  const done=()=>fallbacks.delete(a);
  a.addEventListener("ended",done,{once:true});
  a.addEventListener("error",done,{once:true});
  a.play().catch(done);
}
function stopSounds(){for(const s of sources){try{s.stop()}catch{}}sources.clear();for(const a of fallbacks){a.pause();try{a.currentTime=0}catch{}}fallbacks.clear();bgMusic.pause();bgMusicStarted=false}
function updateSound(){soundButton.textContent=soundEnabled?"SOUND: ON":"SOUND: OFF";soundButton.setAttribute("aria-pressed",String(soundEnabled))}
function toggleSound(){soundEnabled=!soundEnabled;write(SOUND_STORAGE_KEY,soundEnabled?"on":"off");updateSound();if(soundEnabled)unlockAudio();else stopSounds()}
// Notifications use a queue so simultaneous achievements are not lost.
let noticeTimer=null;const notices=[];
function notify(title,message){
  const last=notices[notices.length-1];
  if(last&&last[0]===title&&last[1]===message)return;
  if(notices.length>=3){notices.length=0;notices.push(["MANY UPDATES","CHECK ACHIEVEMENTS"]);if(noticeTimer===null)nextNotice();return}
  notices.push([title,message]);if(noticeTimer===null)nextNotice();
}
function nextNotice(){const n=notices.shift();if(!n){$("notification").classList.remove("visible");noticeTimer=null;return}$("notification-title").textContent=n[0];$("notification-text").textContent=n[1];$("notification").classList.add("visible");noticeTimer=setTimeout(()=>{$("notification").classList.remove("visible");noticeTimer=setTimeout(nextNotice,200)},2400)}
// Retain all V3 achievements, plus higher upgrade targets.
const ACHIEVEMENTS=[
["first_max","YOO WELCOME MAX","Click MAX for the first time.",s=>s.manual>=1,5],
["ten_max","MAX IS HOTTT","Earn 10 MAX in total.",s=>s.total>=10,10],
["fifty_max","MAX BRO?","Earn 50 MAX in total.",s=>s.total>=50,20],
["hundred_max","BRO OMG","Earn 100 MAX in total.",s=>s.total>=100,30],
["five_hundred_max","BISMILLAH MAX?","Earn 500 MAX in total.",s=>s.total>=500,75],
["thousand_max","MAX KEYS","Earn 1000 MAX in total.",s=>s.total>=1000,150],
["five_thousand_max","MAX ZA GOAT","Earn 5000 MAX in total.",s=>s.total>=5000,500],
["ten_thousand_max","MAXIMILIAN BULUT KRUEGER","Earn 10000 MAX in total.",s=>s.total>=10000,1000],
["hundred_thousand_max","MASHALLAH","Earn 100000 MAX in total.",s=>s.total>=100000,5000],
["manual_master","NO SHORTCUTS","Click MAX manually 250 times.",s=>s.manual>=250,50],
["auto_v1","AUTOMATION","Purchase Auto Clicker V1.",s=>s.autoLevel>=1,20],
["auto_v2","THE UPGRADE","Purchase Auto Clicker V2.",s=>s.autoLevel>=2,30],
["auto_hundred","MAX MACHINE","Earn 100 MAX automatically.",s=>s.auto>=100,50],
["combo_10","CLICK MANIAC","Reach a combo of 10.",s=>s.bestCombo>=10,10],
["combo_50","UNSTOPPABLE","Reach a combo of 50.",s=>s.bestCombo>=50,50],
["auto_v5","MAX FACTORY","Purchase Auto Clicker V5.",s=>s.autoLevel>=5,100],
["auto_v10","MAX INDUSTRY","Purchase Auto Clicker V10.",s=>s.autoLevel>=10,200],
["auto_v50","MAX EMPIRE","Purchase Auto Clicker V50.",s=>s.autoLevel>=50,1000],
["auto_v100","BEYOND MAX","Purchase Auto Clicker V100.",s=>s.autoLevel>=100,2500],
["power_v1","POWER UP","Purchase Click Power V1.",s=>s.clickLevel>=1,10],
["power_v5","HEAVY CLICKER","Purchase Click Power V5.",s=>s.clickLevel>=5,50],
["power_v10","MAX FORCE","Purchase Click Power V10.",s=>s.clickLevel>=10,100],
["power_v50","UNLIMITED POWER","Purchase Click Power V50.",s=>s.clickLevel>=50,500],
["power_v100","MAXIMUM IMPACT","Purchase Click Power V100.",s=>s.clickLevel>=100,1500],
["egg_first","EGG HUNTER","Hatch your first egg.",s=>s.inventory.some(i=>isEggMax(i.id)),500],
["collector_5","COLLECTOR","Own 5 MAX in your inventory.",s=>s.inventory.length>=5,250],
["collector_10","MAX MUSEUM","Own 10 MAX in your inventory.",s=>s.inventory.length>=10,1000],
["legend_found","LEGENDARY FIND","Own a Legendary MAX.",s=>s.inventory.some(i=>getMaxMeta(i.id).rarity==="LEGENDARY"),2000],
["combo_100","COMBO GOD","Reach a combo of 100.",s=>s.bestCombo>=100,300],
["weather_first","WEATHERED","Get your first weather mutation.",s=>s.inventory.some(i=>itemMutations(i).length>0),300],
["weather_aurora","NORTHERN LIGHTS","Get the AURORA mutation.",s=>s.inventory.some(i=>itemMutations(i).includes("aurora")),3000],
["weather_all","FULL FORECAST","Own one MAX with all 5 weather mutations.",s=>s.inventory.some(i=>itemMutations(i).length>=5),20000],
["gold_first","GOLDEN TOUCH","Get a GOLD mutation (x5 all mutations).",s=>s.inventory.some(i=>itemTier(i)),5000],
["rainbow_first","OVER THE RAINBOW","Get a RAINBOW mutation (x10 all mutations).",s=>s.inventory.some(i=>itemTier(i)==="rainbow"),25000],
["egg_gold","GOLD RUSH","Hatch MAX 33 or MAX 34 from a Gold Egg.",s=>s.inventory.some(i=>i.id===33||i.id===34),10000]
];
function visibleAchievements(){return ACHIEVEMENTS.filter(a=>isAutoEnabled()||!a[0].startsWith("auto_")||a[3](state))}
function earned(){const claims=new Set(state.achievementClaims);return new Set(visibleAchievements().filter(a=>claims.has(a[0])).map(a=>a[0]))}
let unlocked=earned();
function updateAchievementButton(){achButton.textContent=`ACHIEVEMENTS (${unlocked.size})`;achButton.title=achButton.textContent}
function updateStatistics(){$("stat-auto").parentElement.hidden=!isAutoEnabled();$("stat-level").parentElement.hidden=!isAutoEnabled();for(const k of ["total","manual","auto"])$("stat-"+k).textContent=fmtBig(state[k],true);$("stat-combo").textContent=`x${state.bestCombo}`;$("stat-level").textContent=state.autoLevel?`V${state.autoLevel}`:"NONE";$("stat-power").textContent=`${Math.floor(getClickPower()*equippedMultiplier())} MAX/click`}
function renderAchievements(){
  const list=$("achievement-list");list.replaceChildren();
  for(const [id,name,desc,,reward] of visibleAchievements()){const yes=unlocked.has(id),item=document.createElement("div"),head=document.createElement("div"),n=document.createElement("span"),status=document.createElement("span"),d=document.createElement("div");item.className="achievement"+(yes?"":" locked");head.className="achievement-heading";n.textContent=name;status.className="achievement-status";status.textContent=yes?"[ UNLOCKED ]":"[ LOCKED ]";d.className="achievement-description";d.textContent=desc;const r=document.createElement("div");r.className="achievement-reward";r.textContent=yes?`REWARD: +${reward} MAX · RECEIVED`:`REWARD: +${reward} MAX`;head.append(n,status);item.append(head,d,r);list.append(item)}
  $("achievement-summary").textContent=`${unlocked.size} / ${visibleAchievements().length} UNLOCKED`;$("progress-fill").style.width=`${100*unlocked.size/visibleAchievements().length}%`;updateStatistics();
}
function checkAchievements(quiet=false){
  // Mark rewards before crediting them. Save claims and balance together.
  const claimed=new Set(state.achievementClaims);let changed=false,totalReward=0,count=0;
  let previousCount;
  do{previousCount=count;for(const [id,name,,test,reward] of visibleAchievements()){
    if(claimed.has(id)||!test(state))continue;
    claimed.add(id);state.achievementClaims.push(id);changed=true;count++;
    const gain=Math.min(reward,LIMIT-state.balance);
    state.balance+=gain;state.total=plus(state.total,gain);totalReward=plus(totalReward,gain);
    if(!quiet)notify("ACHIEVEMENT UNLOCKED",`${name} · +${fmtBig(gain)} MAX`);
  }}while(count!==previousCount);
  if(changed){unlocked=earned();checkShopUnlocks();saveGame();updateUI();if(panel.open)renderAchievements();if(quiet)notify("ACHIEVEMENT REWARDS",`${count} UNLOCKED · +${fmtBig(totalReward)} MAX`)}
}
function openAchievements(){renderAchievements();if(!panel.open)panel.showModal()}
// Unlimited upgrade sequence, not an array of hardcoded versions.
// Vn costs n*10 MAX and replaces the previous speed with n MAX/sec.
function price(level){return level*10}
function canRepresentPrice(level){return isInt(price(level)) && price(level)<LIMIT}
function getClickPower(){return plus(state.clickLevel,1)}
// Calculate the cost of consecutive upgrades without looping through every level.
function parseAmount(value){
  const text=String(value).trim().toUpperCase();
  if(text==="")return 1;
  if(text==="MAX")return "MAX";
  if(!/^\d+$/.test(text))return null;
  const n=Number(text);return isInt(n)&&n>0?n:null;
}
function purchasePlan(level,balance,amount=1){
  const empty={count:0,cost:0};
  if(amount===null||!canRepresentPrice(level+1))return empty;
  const cost=n=>5n*BigInt(n)*(2n*BigInt(level)+BigInt(n)+1n);
  const maxLevel=Math.floor((LIMIT-1)/10)-level;
  if(amount!=="MAX"){
    if(!isInt(amount)||amount<1||amount>maxLevel)return empty;
    const total=cost(amount);return {count:total<=BigInt(balance)?amount:0,cost:total<=BigInt(LIMIT)?Number(total):null};
  }
  let lo=0,hi=Math.min(Math.floor(balance/10),maxLevel);
  while(lo<hi){const mid=lo+Math.ceil((hi-lo)/2);if(cost(mid)<=BigInt(balance))lo=mid;else hi=mid-1}
  return {count:lo,cost:Number(cost(lo))};
}
function paintPurchase(button,input,target,level,busy){
  const amount=parseAmount(input.value),p=purchasePlan(level,state.balance,amount);
  input.setAttribute("aria-invalid",String(amount===null));
  let label,detail="";
  if(target.owned){label="ACTIVE";button.disabled=true}
  else {
    label=amount===null?"ENTER AMOUNT":amount==="MAX"?(p.count?`BUY x${p.count}`:"BUY MAX"):p.cost===null?"AMOUNT TOO HIGH":`BUY${amount===1?"":" x"+amount}`;
    if(amount!==null&&p.cost!==null&&(amount!=="MAX"||p.count))detail=`${p.cost} MAX`;
    button.disabled=busy||target.level!==level+1||!p.count;
  }
  const full=detail?`${label}: ${detail}`:label;
  if(button.title!==full||!button.firstElementChild){
    const top=document.createElement("span"),bottom=document.createElement("span");
    top.textContent=label;bottom.className="buy-price";bottom.textContent=detail;
    button.replaceChildren(top);if(detail)button.append(bottom);
    button.title=full;button.setAttribute("aria-label",full);
  }
}
function upgradeHint(level,balance){return canRepresentPrice(level+1)?` · NEXT: ${price(level+1)} MAX`:""}
function checkShopUnlocks(){const next=state.autoLevel+1;if(isAutoEnabled()&&canRepresentPrice(next)&&state.balance>price(next))state.unlockedOffer=Math.max(state.unlockedOffer,next);const powerNext=state.clickLevel+1;if(canRepresentPrice(powerNext)&&state.balance>price(powerNext))state.clickOffer=Math.max(state.clickOffer,powerNext)}
function desiredCard(){if(!isAutoEnabled())return null;if(state.unlockedOffer>state.autoLevel)return {level:state.autoLevel+1,owned:false};if(state.autoLevel>0)return {level:state.autoLevel,owned:true};return null}
let displayed=null,transitioning=false,transitionTimer=null;
function paintCard(target){
  displayed=target;card.classList.toggle("owned",target.owned);$("shop-title").textContent=`AUTO CLICKER V${target.level}`;$("shop-description").textContent=`+${target.level} MAX / SEC`+(target.owned?upgradeHint(target.level,state.balance):"");for(const id of ["shop-title","shop-description"])$(id).title=$(id).textContent;paintBuyButton();
}
function paintBuyButton(){if(!displayed)return;paintPurchase(buyButton,$("auto-amount"),displayed,state.autoLevel,transitioning)}
function enterCard(target){transitioning=false;card.classList.remove("exit","enter");paintCard(target);autoSlot.hidden=false;updateShopVisibility();restartAnimation(card,"enter")}
function finishExit(){clearTimeout(transitionTimer);const target=desiredCard();if(target){enterCard(target)}else{transitioning=false;displayed=null;autoSlot.hidden=true;updateShopVisibility();card.classList.remove("exit","enter")}}
function updateShop(){
  if(!isAutoEnabled()){clearTimeout(transitionTimer);transitioning=false;displayed=null;autoSlot.hidden=true;buyButton.disabled=true;card.classList.remove("enter","exit");updateShopVisibility();return}
  const target=desiredCard();
  if(transitioning)return;
  if(!target&&!displayed)return;
  if(!displayed){enterCard(target);return}
  if(target && target.level===displayed.level){paintCard(target);return}
  // Different version: never display two cards at the same time.
  transitioning=true;buyButton.disabled=true;card.classList.remove("enter");
  if(reducedMotion.matches){finishExit();return}
  restartAnimation(card,"exit");transitionTimer=setTimeout(finishExit,230);
}
card.addEventListener("animationend",e=>{if(e.animationName==="slideToRight"&&transitioning)finishExit();if(e.animationName==="slideFromRight")card.classList.remove("enter")});
// Independent click power upgrade: Vn gives n+1 per manual click.
let powerDisplayed=null,powerTransitioning=false,powerTransitionTimer=null;
function desiredPower(){if(state.clickOffer>state.clickLevel)return {level:state.clickLevel+1,owned:false};if(state.clickLevel>0)return {level:state.clickLevel,owned:true};return null}
function paintPower(target){
  powerDisplayed=target;
  powerCard.classList.toggle("owned",target.owned);
  $("power-title").textContent=`CLICK POWER V${target.level}`;
  $("power-description").textContent=target.owned?`+${getClickPower()} MAX / CLICK`:`${getClickPower()} → ${state.clickLevel+Math.max(1,purchasePlan(state.clickLevel,state.balance,parseAmount($("power-amount").value)).count)+1} MAX / CLICK`;
  for(const id of ["power-title","power-description"])$(id).title=$(id).textContent;
  paintPurchase(powerBuy,$("power-amount"),target,state.clickLevel,powerTransitioning);
}
function enterPower(target){powerTransitioning=false;powerCard.classList.remove("exit","enter");paintPower(target);powerSlot.hidden=false;updateShopVisibility();restartAnimation(powerCard,"enter")}
function finishPowerExit(){clearTimeout(powerTransitionTimer);const target=desiredPower();if(target){enterPower(target)}else{powerTransitioning=false;powerDisplayed=null;powerSlot.hidden=true;updateShopVisibility();powerCard.classList.remove("exit","enter")}}
function updatePowerShop(){const target=desiredPower();if(powerTransitioning)return;if(!target&&!powerDisplayed)return;if(!powerDisplayed){enterPower(target);return}if(target&&target.level===powerDisplayed.level){paintPower(target);return}powerTransitioning=true;powerBuy.disabled=true;powerCard.classList.remove("enter");if(reducedMotion.matches){finishPowerExit();return}restartAnimation(powerCard,"exit");powerTransitionTimer=setTimeout(finishPowerExit,230)}
powerCard.addEventListener("animationend",e=>{if(e.animationName==="slideToRight"&&powerTransitioning)finishPowerExit();if(e.animationName==="slideFromRight")powerCard.classList.remove("enter")});
function buyPower(){
  collectAuto(Date.now(),true);
  if(powerTransitioning||!powerDisplayed||powerDisplayed.owned||powerDisplayed.level!==state.clickLevel+1||state.clickOffer<state.clickLevel+1)return;
  const p=purchasePlan(state.clickLevel,state.balance,parseAmount($("power-amount").value));if(!p.count)return;
  state.balance-=p.cost;state.clickLevel+=p.count;state.clickOffer=state.clickLevel;
  checkShopUnlocks();saveGame();updateUI();notify("UPGRADE PURCHASED",`CLICK POWER V${state.clickLevel}${p.count>1?` (+${p.count})`:""}`);checkAchievements();
}
function updateAutoBuyButton(){
  autoBuyToggle.setAttribute("aria-pressed",String(state.autoBuy));
  autoBuyToggle.textContent=`AUTO BUY: ${state.autoBuy?"ON":"OFF"}`;
  autoBuyToggle.title=state.autoBuy?"Automatically purchase available affordable upgrades":"Enable automatic upgrade purchases";
}
let autoBuyTimer=null;
function runAutoBuy(){
  if(!state.autoBuy||panel.open||collectionPanel.open||eggPanel.open||hatching)return;
  // Existing purchase functions enforce unlocks, shop transitions and affordability.
  if(powerDisplayed&&!powerDisplayed.owned&&!powerTransitioning&&powerDisplayed.level===state.clickLevel+1&&purchasePlan(state.clickLevel,state.balance,parseAmount($("power-amount").value)).count){
    buyPower();
  }
  if(isAutoEnabled()&&displayed&&!displayed.owned&&!transitioning&&displayed.level===state.autoLevel+1&&state.unlockedOffer>=state.autoLevel+1){
    const amount=parseAmount($("auto-amount").value);
    if(amount!==null&&purchasePlan(state.autoLevel,state.balance,amount).count)buyUpgrade();
  }
}
function startAutoBuy(){
  clearInterval(autoBuyTimer);
  autoBuyTimer=setInterval(runAutoBuy,350);
}
autoBuyToggle.addEventListener("click",()=>{
  state.autoBuy=!state.autoBuy;
  saveGame();updateAutoBuyButton();
  notify("AUTO BUY",state.autoBuy?"AUTOMATIC PURCHASES ENABLED":"AUTOMATIC PURCHASES DISABLED");
});
startAutoBuy();
function updateUI(){updateAutoBuyButton();paintHit();renderEggOffer();updateCollectionButton();counter.textContent=`MAX: ${fmtBig(state.balance)}`;income.hidden=!isAutoEnabled();income.textContent=`+${state.autoLevel} MAX/sec`;
  $("power-income").textContent=`+${Math.floor(getClickPower()*equippedMultiplier())} MAX/click`;
  updateShop();updatePowerShop();updateAchievementButton();if(panel.open)updateStatistics()}
function addMax(amount,automatic=false){if(automatic&&!isAutoEnabled())return;const gain=Math.min(amount,LIMIT-state.balance);if(gain<=0)return;state.balance+=gain;state.total=plus(state.total,gain);if(automatic)state.auto=plus(state.auto,gain);else {state.manual=plus(state.manual,1);maybeRollEgg()}checkShopUnlocks();saveGame();updateUI();checkAchievements();}
// Wall-clock automatic earnings: active, background and closed game time.
// The saved timestamp and fractional MAX are committed with the balance.
let autoTimer=null;
function syncGame(){
  const raw=getSavedRaw();
  if(raw===null||raw===lastSavedRaw||asInt(parseSave(raw)?.revision)<state.revision)return;
  lastSavedRaw=raw;state=loadGame(raw);restoreMaxImage();checkShopUnlocks();unlocked=earned();updateUI();
  checkAchievements(true);if(panel.open)renderAchievements();if(collectionPanel.open)renderCollection();
}
function collectAuto(now=Date.now(),force=false,animate=false){
  syncGame();
  if(!isAutoEnabled()){
    // No income, no automatic hit rolls and no offline accumulation while locked.
    state.autoTimestamp=now;state.autoRemainder=0;
    if(force)saveGame();
    return 0;
  }
  const elapsed=Math.max(0,now-state.autoTimestamp);
  if(!state.autoLevel){
    if(force&&elapsed>0){state.autoTimestamp=now;state.autoRemainder=0;saveGame()}
    return 0;
  }
  if(!elapsed)return 0;
  // Integer milli-MAX arithmetic preserves fractions without rounding drift.
  const units=BigInt(elapsed)*BigInt(state.autoLevel)+BigInt(state.autoRemainder);
  const whole=units/1000n;
  if(!force&&whole===0n)return 0;
  const room=BigInt(LIMIT-state.balance);
  const gain=whole>0n?autoRewards(whole,room):0;
  state.autoTimestamp=now;
  state.autoRemainder=Number(units%1000n);
  if(gain>0)addMax(gain,true);else{paintHit();saveGame()}
  if(whole>0n&&animate)animateHit(true);
  return gain;
}
function startAuto(){clearInterval(autoTimer);autoTimer=null;if(!isAutoEnabled())return;autoTimer=setInterval(()=>collectAuto(Date.now(),false,true),100)}
document.addEventListener("visibilitychange",()=>collectAuto(Date.now(),true));
// Closing the browser/window must also stop the music.
function stopMusicOnExit(){try{bgMusic.pause();bgMusicStarted=false}catch{}}
window.addEventListener("pagehide",stopMusicOnExit);
window.addEventListener("beforeunload",stopMusicOnExit);
document.addEventListener("freeze",stopMusicOnExit);
window.addEventListener("pagehide",()=>{collectAuto(Date.now(),true);if(saveWarning)saveGame()});
window.addEventListener("pageshow",()=>collectAuto());
window.addEventListener("focus",()=>{collectAuto();if(soundEnabled)startBackgroundMusic()});
function buyUpgrade(){
  if(!isAutoEnabled())return;
  collectAuto(Date.now(),true);
  if(transitioning||!displayed||displayed.owned||displayed.level!==state.autoLevel+1||state.unlockedOffer<state.autoLevel+1)return;
  const p=purchasePlan(state.autoLevel,state.balance,parseAmount($("auto-amount").value));if(!p.count)return;
  state.balance-=p.cost;state.autoLevel+=p.count;state.unlockedOffer=state.autoLevel;state.autoTimestamp=Math.max(state.autoTimestamp,Date.now());
  checkShopUnlocks();saveGame();updateUI();notify("UPGRADE PURCHASED",`AUTO CLICKER V${state.autoLevel}`);checkAchievements();
}
// Manual clicking retains V3 combo, sound sequence and original bounce.
let frenzyUntil=0;const frenzyActive=()=>performance.now()<frenzyUntil;
let lastClick=null,lastTrigger=-Infinity,combo=0,soundIndex=1,comboTimer=null;
// Consume the visible rarity first, then queue and persist a new one.
function creditManualHit(){
  state.lastHit=state.nextHit;
  state.lastReward=previewManualReward();
  state.nextHit=rollHit();
  announceQueuedHit();
  addMax(state.lastReward);
}
function clickMax(){
  const now=performance.now();
  if(panel.open||collectionPanel.open||eggPanel.open||perkPanel.open||settingsPanel.open||eggShop.open||now-lastTrigger<15||state.balance>=LIMIT)return;
  lastTrigger=now;collectAuto();
  const within=lastClick!==null&&now-lastClick<=COMBO_WINDOW;
  combo=within?combo+1:1;
  soundIndex=within&&soundIndex<TOTAL_SOUNDS?soundIndex+1:(Math.random()<.5?1:2);
  lastClick=now;state.bestCombo=Math.max(state.bestCombo,combo);playSound(soundIndex);
  if(combo>=25&&!frenzyActive()){frenzyUntil=now+10000+2000*perk("frenzy");notify("FRENZY!","10 SEC · x2 MAX");playRareCue("gold")}
  clearTimeout(comboTimer);comboDisplay.textContent=`COMBO: x${combo}`+(frenzyActive()?" · FRENZY x2":"");comboDisplay.classList.toggle("visible",combo>=3);
  comboTimer=setTimeout(()=>{combo=0;lastClick=null;soundIndex=1;comboDisplay.classList.remove("visible")},COMBO_WINDOW);
  creditManualHit();
  if(maybeMutateMax())playRareCue("rainbow");
  if(maybeRollSlyMax())playRareCue("rainbow");
  rollWeatherMutation();
  animateHit();
}
maxButton.addEventListener("pointerdown",e=>{if(e.button===0||e.pointerType!=="mouse"){if(e.pointerType==="mouse"){e.preventDefault();if(document.activeElement instanceof HTMLElement)document.activeElement.blur()}clickMax()}});maxButton.addEventListener("click",e=>{if(e.detail===0)clickMax()});maxImage.addEventListener("dragstart",e=>e.preventDefault());
maxImage.addEventListener("animationend",e=>{if(e.animationName==="moonArrive")maxImage.classList.remove("moon-arrive")});
// Pointer tilt reads the stable button bounds, never the moving image.
const tilt=$("max-tilt");
function trackCard(e){
  if(reducedMotion.matches)return;
  const r=maxButton.getBoundingClientRect();
  if(!r.width||!r.height)return;
  const x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  const y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
  const strength=state.nextHit==="normal"?7:16;
  tilt.classList.add("tracking");
  tilt.style.setProperty("--rx",`${(0.5-y)*2*strength}deg`);
  tilt.style.setProperty("--ry",`${(x-0.5)*2*strength}deg`);
  tilt.style.setProperty("--mx",`${x*100}%`);
  tilt.style.setProperty("--my",`${y*100}%`);
}
function resetCard(){
  tilt.classList.remove("tracking");
  tilt.style.setProperty("--rx","0deg");tilt.style.setProperty("--ry","0deg");
}
maxButton.addEventListener("pointerenter",trackCard);
maxButton.addEventListener("pointermove",trackCard);
maxButton.addEventListener("pointerleave",resetCard);
maxButton.addEventListener("pointercancel",resetCard);
maxButton.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")resetCard()});
window.addEventListener("blur",resetCard);
for(const [id,buy,paint] of [["auto-amount",buyUpgrade,paintBuyButton],["power-amount",buyPower,()=>{if(powerDisplayed)paintPower(powerDisplayed)}]]){
  const input=$(id);
  input.addEventListener("input",paint);
  input.addEventListener("blur",()=>{const amount=parseAmount(input.value);if(amount!==null&&input.value.trim()!=="")input.value=String(amount);paint()});
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.repeat){e.preventDefault();buy()}});
}
{const pi=$("power-amount"),pm=$("power-max"),KEY="max_click_power_amount";
  try{const raw=read(KEY),sv=raw?parseAmount(raw):null;if(sv!==null)pi.value=String(sv)}catch{}
  const sync=()=>{pm.setAttribute("aria-pressed",String(parseAmount(pi.value)==="MAX"));try{write(KEY,pi.value)}catch{}};
  pi.addEventListener("input",sync);
  pm.addEventListener("click",()=>{pi.value=parseAmount(pi.value)==="MAX"?"":"MAX";sync();pi.dispatchEvent(new Event("input"))});sync()}
$("save-now").addEventListener("click",()=>{collectAuto(Date.now(),true);saveGame();notify("SAVE",saveWarning?"CHECK SAVE STATUS":"GAME SAVED")});
$("export-save").addEventListener("click",()=>{collectAuto(Date.now(),true);saveGame();const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="max-save.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$("import-save").addEventListener("click",()=>$("save-file").click());
$("save-file").addEventListener("change",async e=>{const file=e.target.files[0];e.target.value="";if(!file)return;try{const raw=await file.text(),parsed=parseSave(raw);if(!parsed)throw Error("Invalid save");if(!confirm("Replace your current progress with this save?"))return;syncGame();const revision=state.revision;state=loadGame(raw);if(parsed.bigUpdate&&typeof parsed.bigUpdate==="object"&&!Array.isArray(parsed.bigUpdate)){Object.assign(bu,parsed.bigUpdate);saveBU()}restoreMaxImage();state.revision=Math.max(state.revision,revision);unlocked=earned();checkShopUnlocks();saveGame();collectAuto(Date.now(),true);checkAchievements(true);updateUI();renderAchievements();updateRebirth();updatePerkBtn();notify("SAVE IMPORTED",saveWarning?"CHECK SAVE STATUS":"PROGRESS RESTORED")}catch(error){console.warn("Save import failed",error);notify("IMPORT FAILED","INVALID SAVE FILE")}});
soundButton.addEventListener("click",toggleSound);musicVolumeSlider.addEventListener("input",()=>setMusicVolume(musicVolumeSlider.value));buyButton.addEventListener("click",buyUpgrade);powerBuy.addEventListener("click",buyPower);achButton.addEventListener("click",openAchievements);$("close-achievements").addEventListener("click",()=>panel.close());
$("settings-button").addEventListener("click",()=>{if(panel.open||collectionPanel.open||eggPanel.open||perkPanel.open)return;if(!settingsPanel.open)settingsPanel.showModal()});
$("close-settings").addEventListener("click",()=>settingsPanel.close());
function updateAutoEquipButton(){const b=$("auto-equip-toggle");b.setAttribute("aria-pressed",String(autoEquipNew));b.textContent=`AUTO EQUIP NEW MAX: ${autoEquipNew?"ON":"OFF"}`;b.title=autoEquipNew?"New MAX drops are equipped automatically":"New MAX drops go to the inventory only"}
function updateAbbrevButton(){const b=$("abbrev-toggle");if(!b)return;b.setAttribute("aria-pressed",String(abbrevOn));b.textContent=`SHORT NUMBERS (K/M/B/T/Qa): ${abbrevOn?"ON":"OFF"}`}
$("abbrev-toggle").addEventListener("click",()=>{abbrevOn=!abbrevOn;try{localStorage.setItem(ABBREV_KEY,abbrevOn?"on":"off")}catch{}updateAbbrevButton();updateUI();updateStatistics();if(typeof renderEggShop==="function"){try{$("egg-shop-list").dataset.sig="";renderEggShop()}catch{}}});
updateAbbrevButton();
$("auto-equip-toggle").addEventListener("click",()=>{autoEquipNew=!autoEquipNew;write(AUTO_EQUIP_KEY,autoEquipNew?"on":"off");updateAutoEquipButton()});
updateAutoEquipButton();
settingsPanel.addEventListener("click",e=>{if(e.target!==settingsPanel)return;const r=settingsPanel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)settingsPanel.close()});
panel.addEventListener("click",e=>{if(e.target!==panel)return;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()});
document.addEventListener("keydown",e=>{if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.closest("input,textarea,select,[contenteditable=true]"))return;const k=e.key.toLowerCase();if(e.repeat){if(k===" "||document.activeElement===maxButton&&k==="enter")e.preventDefault();return}if(eggPanel.open||settingsPanel.open)return;if(k==="c"&&!panel.open){e.preventDefault();collectionPanel.open?collectionPanel.close():openCollection();return}if(collectionPanel.open)return;if(k==="a"){e.preventDefault();panel.open?panel.close():openAchievements();return}if(panel.open)return;if(e.code==="Space"){if(e.target instanceof HTMLButtonElement && e.target!==maxButton)return;e.preventDefault();clickMax()}if(k==="m"){e.preventDefault();toggleSound()}});
window.addEventListener("storage",e=>{
  if(e.key===STORAGE_KEY||e.key===BACKUP_KEY)syncGame();
  if(e.key===SOUND_STORAGE_KEY){soundEnabled=read(SOUND_STORAGE_KEY)!=="off";updateSound();if(soundEnabled)startBackgroundMusic();else stopSounds()}
  if(e.key===MUSIC_VOLUME_STORAGE_KEY)setMusicVolume(readMusicVolume()*100,false);
  if(e.key===SFX_VOLUME_STORAGE_KEY)setSfxVolume(readSfxVolume()*100,false);
});
// Rainbow Egg: repeatable rainbow MAX drops; save each copy before animation.
const collectionPanel=$("collection-panel"),eggPanel=$("egg-panel"),eggOffer=$("egg-offer"),eggBuy=$("egg-buy");
let hatching=false,hatchId=null,hatchUid=null,hatchIds=[],hatchTimer=null;
let nextEggAt=Date.now()+eggDelay();
// Never pop an old offer immediately when opening the game.
state.eggOfferUntil=0;state.eggMisses=0;
const missingImageFallback=(img,fallback)=>{const show=()=>{img.hidden=true;fallback.hidden=false};img.addEventListener("error",show);if(img.complete&&!img.naturalWidth)show()};
missingImageFallback($("egg-ad"),$("egg-ad-fallback"));missingImageFallback($("hatch-egg"),$("hatch-fallback"));
function eggAvailable(type){return eggPool(type)}
function maybeRollEgg(){
  const now=Date.now();
  if(state.balance<eggPrice("rainbow")||state.eggOfferUntil>now||hatching)return;
  state.eggMisses=Math.min(EGG_PITY,state.eggMisses+1);
  if(now<nextEggAt||state.eggMisses<EGG_MIN_CLICKS)return;
  if(Math.random()<EGG_CHANCE*dbl()||state.eggMisses>=EGG_PITY){
    eggType="rainbow";
    state.eggOfferUntil=now+EGG_LIFETIME;state.eggMisses=0;
    nextEggAt=state.eggOfferUntil+eggDelay();
  }
}
function renderEggOffer(){
  const remaining=Math.max(0,state.eggOfferUntil-Date.now());
  const visible=remaining>0&&!hatching;
  eggOffer.hidden=!visible;document.body.classList.toggle("egg-visible",visible);
  if(!visible)return;
  const E=EGGS[eggType]||EGGS.rainbow,cost=eggPrice(eggType),ad=$("egg-ad");
  if(ad.dataset.egg!==eggType){ad.dataset.egg=eggType;ad.hidden=false;$("egg-ad-fallback").hidden=true;$("egg-ad-fallback").innerHTML=E.fallback;ad.alt=E.label;ad.src=E.ad;eggBuy.setAttribute("aria-label","Buy "+E.label)}
  eggBuy.disabled=state.balance<cost;$("egg-price").textContent=`${fmtBig(cost,true)} MAX`;
  $("egg-expiry").textContent=eggBuy.disabled?`NEED MAX · ${Math.ceil(remaining/1000)}s`:`LIMITED OFFER · ${Math.ceil(remaining/1000)}s`;
  $("egg-time-fill").style.width=`${100*remaining/EGG_LIFETIME}%`;
}
function updateCollectionButton(){const b=$("collection-button");b.textContent=`INVENTORY (${state.inventory.length})`;b.title=b.textContent}
function collectibleImage(id){const img=new Image();img.alt=`MAX ${id}`;img.draggable=false;img.addEventListener("error",()=>{const label=document.createElement("span");label.textContent="IMAGE UNAVAILABLE";img.replaceWith(label)},{once:true});img.src=maxSrc(id);return img}
const inventoryContextMenu=$("inventory-context-menu");
let contextItemUid=null;
function closeInventoryMenu(){inventoryContextMenu.hidden=true;contextItemUid=null}
function openInventoryMenu(uid,x,y){
  const item=state.inventory.find(entry=>entry.uid===uid);if(!item)return;
  contextItemUid=uid;const meta=getMaxMeta(item.id);
  $("inventory-context-title").textContent=`MAX ${item.id} · ${meta.rarity}${mutLabels(item).length?" · "+mutLabels(item).join("+"):""}`;
  $("inventory-context-sell").textContent=`SELL ONE · +${fmtBig(itemSellValue(item),true)} MAX`;
  inventoryContextMenu.hidden=false;
  const rect=inventoryContextMenu.getBoundingClientRect();
  inventoryContextMenu.style.left=`${Math.max(8,Math.min(x,window.innerWidth-rect.width-8))}px`;
  inventoryContextMenu.style.top=`${Math.max(8,Math.min(y,window.innerHeight-rect.height-8))}px`;
}
function removeInventoryItem(uid,mode){
  // Work from the unique inventory UID, never from the MAX image ID.
  // This guarantees that selling one duplicate removes exactly one copy.
  const index=state.inventory.findIndex(entry=>entry.uid===uid);
  if(index<0)return false;
  if(mode!=="sell"&&mode!=="delete")return false;
  if(state.inventory.length<=1){
    closeInventoryMenu();
    notify("KEEP ONE MAX","Your inventory must contain at least one MAX.");
    return false;
  }
  const item=state.inventory[index];
  const wasEquipped=state.equippedUid===uid;
  state.inventory.splice(index,1); // Remove only the selected UID.
  if(isEggMax(item.id)){
    const eggIndex=state.eggCollection.indexOf(item.id);
    if(eggIndex>=0)state.eggCollection.splice(eggIndex,1); // Remove one matching copy only.
  }
  let sale=0;
  if(mode==="sell"){
    // Fixed base sell value: no rarity multiplier and no duplicate-count multiplier.
    sale=Math.min(itemSellValue(item),LIMIT-state.balance);
    state.balance+=sale;
    state.total=plus(state.total,sale);
  }
  if(wasEquipped){
    const next=state.inventory[0];
    if(next)equipInventoryItem(next.uid,false);
  }
  closeInventoryMenu();
  saveGame();
  updateUI();
  if(collectionPanel.open)renderCollection();
  if(mode==="sell")notify("ONE MAX SOLD",`MAX ${item.id} · +${fmtBig(sale,true)} MAX`);
  else notify("ONE MAX DELETED",`MAX ${item.id} REMOVED`);
  if(mode==="sell")checkAchievements();
  return true;
}
function refreshEquippedCards(){
  const grid=$("collection-grid");if(!grid)return;
  for(const el of grid.querySelectorAll(".collection-card")){
    const uid=Number(el.dataset.uid);
    const on=uid===state.equippedUid;
    el.classList.toggle("equipped",on);
    el.setAttribute("aria-pressed",String(on));
    const pic=el.querySelector(".collection-picture");
    if(!pic)continue;
    let check=pic.querySelector(".inventory-check");
    if(on&&!check){check=document.createElement("span");check.className="inventory-check";check.textContent="✓";pic.append(check)}
    else if(!on&&check)check.remove();
  }
}
function renderCollection(){
  closeInventoryMenu();const grid=$("collection-grid");grid.replaceChildren();
  const counts=new Map();for(const item of state.inventory)counts.set(item.id,(counts.get(item.id)||0)+1);
  for(const item of state.inventory){
    const meta=getMaxMeta(item.id),equipped=item.uid===state.equippedUid;
    const button=document.createElement("button");button.type="button";button.className="collection-card"+(equipped?" equipped":"")+(item.id===SPECIAL_ID?" moon-item":"");button.dataset.uid=String(item.uid);
    button.setAttribute("aria-label",`MAX ${item.id}, ${meta.rarity}${mutLabels(item).length?", "+mutLabels(item).join(" ")+" mutation":""}${equipped?", equipped":""}. Right-click for actions.`);
    const picture=document.createElement("span");picture.className="collection-picture"+(item.id===SPECIAL_ID?" moon":"");picture.append(collectibleImage(item.id));
    // MOON BLUE card: same colour layer as the big card, full-size in the thumbnail.
    if(item.id===SPECIAL_ID){const fx=document.createElement("span");fx.className="moon-fx";fx.setAttribute("aria-hidden","true");picture.append(fx)}
    const rarity=document.createElement("span");rarity.className="collection-rarity-chip r-"+String(meta.rarity).toLowerCase().replace(/[^a-z0-9]+/g,"-");rarity.textContent=String(meta.rarity);picture.append(rarity);
    if(item.fe){const fe=document.createElement("span");fe.className="fe-flag";fe.textContent="FIRST EDITION";picture.append(fe)}
    const muts=itemMutations(item);
    if(muts.length){button.classList.add("mutated");button.style.borderColor=WEATHER_DEFS[muts[muts.length-1]].color;for(const k of muts){const fx=document.createElement("span");fx.className="mut-fx "+k;fx.setAttribute("aria-hidden","true");picture.append(fx)}}
    const tier=itemTier(item);
    if(tier){button.classList.add("mutated");button.style.borderColor=TIER_DEFS[tier].color;picture.classList.add("tiered");for(const c of ["t-"+tier,"t-sheen"]){const fx=document.createElement("span");fx.className="mut-fx "+c;fx.setAttribute("aria-hidden","true");picture.append(fx)}}
    const mult=document.createElement("span");mult.className="inventory-mult";mult.textContent=`x${fmtMultShort(itemMultiplier(item))}`;picture.append(mult);
    if(muts.length||tier){const chips=document.createElement("span");chips.className="mut-chips";if(tier){const c=document.createElement("span");c.className="mut-chip";c.textContent=TIER_DEFS[tier].label;c.style.setProperty("--c",TIER_DEFS[tier].chip);chips.append(c)}for(const k of muts){const c=document.createElement("span");c.className="mut-chip";c.textContent=WEATHER_DEFS[k].label;c.style.setProperty("--c",WEATHER_DEFS[k].chip);chips.append(c)}picture.append(chips)}
    if(equipped){const check=document.createElement("span");check.className="inventory-check";check.textContent="✓";picture.append(check)}
    button.append(picture);button.setAttribute("aria-pressed",String(equipped));
    button.addEventListener("click",()=>{
      if(button.dataset.longPress==="true"){button.dataset.longPress="false";return}
      if(item.uid===state.equippedUid)return; // already equipped: do not restart the effect loops
      syncGame();if(equipInventoryItem(item.uid,true)){refreshEquippedCards();notify("EQUIPPED",`MAX ${item.id}`)}
    });
    button.addEventListener("contextmenu",e=>{e.preventDefault();e.stopPropagation();openInventoryMenu(item.uid,e.clientX,e.clientY)});
    let longPressTimer=null;
    button.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;const x=e.clientX,y=e.clientY;longPressTimer=setTimeout(()=>{button.dataset.longPress="true";openInventoryMenu(item.uid,x,y)},550)});
    const cancelLongPress=()=>{clearTimeout(longPressTimer)};
    button.addEventListener("pointerup",cancelLongPress);button.addEventListener("pointerleave",cancelLongPress);button.addEventListener("pointercancel",cancelLongPress);
    // Strip multiplier badges/text from inventory only; keep actual click-power mechanics unchanged.
    button.querySelectorAll("*").forEach(node=>{
      if(node.children.length===0 && node.textContent)node.textContent=node.textContent.replace(/\s*[·|]?\s*1(?:\.0)?x\b/gi,"").trim();
      for(const attr of ["aria-label","title"]){const value=node.getAttribute(attr);if(value)node.setAttribute(attr,value.replace(/\s*[·|]?\s*1(?:\.0)?x\b/gi,"").trim())}
    });
    grid.append(button);
  }
  $("collection-note").textContent=state.inventory.length?"Click to equip · Right-click or long-press to SELL / DELETE · Keep at least one MAX.":"Your inventory is empty.";
  updateCollectionButton();
}
function openCollection(){if(eggPanel.open||panel.open)return;syncGame();renderCollection();if(!collectionPanel.open)collectionPanel.showModal()}
function rollCollectible(type){const pool=eggPool(type);let r=Math.random()*pool.reduce((sum,item)=>sum+item.weight,0);for(const item of pool){r-=item.weight;if(r<0)return item}return pool.at(-1)}
function buildEggShellPieces(type){
  const shellImg=(EGGS[type||eggType]||EGGS.rainbow).egg;
  const layer=$("hatch-shell-pieces");
  layer.classList.remove("breaking");
  layer.replaceChildren();
  const pieces=[
    {clip:"polygon(50% 50%, 50% 0%, 18% 8%, 4% 35%)",x:"-105px",y:"-125px",r:"-32deg"},
    {clip:"polygon(50% 50%, 50% 0%, 82% 8%, 96% 35%)",x:"105px",y:"-125px",r:"32deg"},
    {clip:"polygon(50% 50%, 96% 35%, 100% 68%, 72% 94%)",x:"145px",y:"-5px",r:"48deg"},
    {clip:"polygon(50% 50%, 72% 94%, 50% 100%, 28% 94%)",x:"35px",y:"145px",r:"18deg"},
    {clip:"polygon(50% 50%, 28% 94%, 0% 68%, 4% 35%)",x:"-145px",y:"-5px",r:"-48deg"},
    {clip:"polygon(50% 50%, 4% 35%, 18% 8%, 50% 0%)",x:"-55px",y:"-145px",r:"-18deg"}
  ];
  for(const p of pieces){
    const piece=document.createElement("span");
    piece.className="hatch-shell-piece";
    piece.style.backgroundImage=`url("${shellImg}")`;
    piece.style.clipPath=p.clip;
    piece.style.setProperty("--piece-x",p.x);
    piece.style.setProperty("--piece-y",p.y);
    piece.style.setProperty("--piece-r",p.r);
    layer.append(piece);
  }
}
function showHatchResult(){
  if(!eggPanel.open)return;
  const ids=hatchIds.length?hatchIds.slice():(hatchId!==null?[hatchId]:[]);
  if(!ids.length)return;
  const stage=$("hatch-stage");stage.classList.remove("hatching");stage.classList.add("revealed");
  $("egg-panel").classList.remove("hatch-cinematic");$("egg-panel").classList.add("hatch-revealed");
  $("hatch-egg").hidden=true;$("hatch-fallback").hidden=true;
  const result=$("hatch-result");result.replaceChildren();
  result.classList.toggle("multi",ids.length>1);
  if(ids.length>1){
    const grid=document.createElement("div");grid.id="hatch-multi";
    for(const id of ids)grid.append(collectibleImage(id));
    result.append(grid);
  }else result.append(collectibleImage(ids[0]));
  result.hidden=false;
  const revealedMax=result.querySelector("img");
  if(revealedMax){
    const bounceRevealed=()=>revealedMax.animate([
      {transform:"translateY(0) scale(1)",offset:0},
      {transform:"translateY(-34px) scale(.94,1.08)",offset:.28},
      {transform:"translateY(0) scale(1.1,.86)",offset:.52},
      {transform:"translateY(-12px) scale(.98,1.03)",offset:.72},
      {transform:"translateY(0) scale(1)",offset:1}
    ],{duration:720,easing:"cubic-bezier(.28,1.35,.48,1)"});
    if(revealedMax.complete&&revealedMax.naturalWidth)requestAnimationFrame(bounceRevealed);
    else revealedMax.addEventListener("load",()=>requestAnimationFrame(bounceRevealed),{once:true});
  }
  if(ids.length>1){
    $("hatch-title").textContent=`${ids.length} MAX DISCOVERED!`;
    $("hatch-detail").textContent=ids.map(id=>`MAX ${id}`).join(" · ");
  }else{
    const meta=getMaxMeta(ids[0]);
    $("hatch-title").textContent=`MAX ${ids[0]} DISCOVERED!`;
    $("hatch-detail").textContent=`${meta.rarity} · ADDED TO INVENTORY`;
  }
  $("hatch-close").hidden=false;$("hatch-equip").hidden=false;hatching=false;
}
function setHatchEggCount(n,src){
  const stage=$("hatch-stage");
  stage.querySelectorAll(".hatch-extra-egg").forEach(el=>el.remove());
  for(let i=1;i<n;i++){
    const img=document.createElement("img");
    img.className="hatch-extra-egg "+(i===1?"left":"right");
    img.src=src;img.alt="";img.draggable=false;
    stage.append(img);
  }
}
function buyEgg(shopType,count=1){
  if(hatching||eggPanel.open||collectionPanel.open||panel.open)return;
  const fromShop=typeof shopType==="string"&&EGGS[shopType]&&EGGS[shopType].shop;
  syncGame();const hatchType=fromShop?shopType:"rainbow",E=EGGS[hatchType],cost=eggPrice(hatchType);
  count=Math.max(1,Math.floor(Number(count)||1));
  if(state.balance<cost*count||!eggAvailable(hatchType).length||(!fromShop&&state.eggOfferUntil<=Date.now())){renderEggOffer();if(typeof renderEggShop==="function")renderEggShop();return}
  const items=[];for(let i=0;i<count;i++){const it=rollCollectible(hatchType);if(it)items.push(it)}
  if(!items.length)return;
  // Commit currency and collectibles in a single snapshot; a reload cannot lose a purchased MAX.
  state.balance-=cost*items.length;
  const invs=items.map(it=>addInventoryItem(it.id));
  const uids=invs.map(inv=>inv?inv.uid:null);
  for(const inv of invs)if(inv)assignFirstEdition(inv);
  if(!fromShop){state.eggOfferUntil=0;state.eggMisses=0;nextEggAt=Date.now()+eggDelay()}
  hatchIds=items.map(it=>it.id);hatchId=hatchIds[0];hatchUid=uids[0];hatching=true;
  saveGame();updateUI();playRareCue("rainbow");
  {const he=$("hatch-egg");he.alt=E.label;if(he.getAttribute("src")!==E.egg)he.src=E.egg}
  setHatchEggCount(items.length,E.egg);
  $("hatch-result").hidden=true;$("hatch-result").classList.remove("multi");$("hatch-result").replaceChildren();$("hatch-egg").hidden=$("hatch-egg").complete&&!$("hatch-egg").naturalWidth;$("hatch-fallback").hidden=!$("hatch-egg").hidden;
  $("hatch-title").textContent="";
  $("hatch-detail").textContent="";
  $("hatch-close").hidden=true;$("hatch-equip").hidden=true;
  $("hatch-stage").classList.remove("revealed");
  eggPanel.classList.remove("hatch-revealed");eggPanel.classList.add("hatch-cinematic");
  eggPanel.showModal();
  buildEggShellPieces(hatchType);
  restartAnimation($("hatch-stage"),"hatching");
  const shellLayer=$("hatch-shell-pieces");
  clearTimeout(hatchTimer);
  setTimeout(()=>{if(eggPanel.open&&hatching){$("hatch-egg").style.visibility="hidden";shellLayer.classList.add("breaking")}},1250);
  hatchTimer=setTimeout(showHatchResult,reducedMotion.matches?150:2450);
}
$("inventory-context-equip").addEventListener("click",()=>{const uid=contextItemUid;closeInventoryMenu();if(uid!==null&&uid!==state.equippedUid&&equipInventoryItem(uid,true)){refreshEquippedCards();updateUI()}});
$("inventory-context-sell").addEventListener("click",()=>{const uid=contextItemUid;if(uid===null)return;const item=state.inventory.find(entry=>entry.uid===uid);if(item&&itemHasMut(item)&&!confirm(`Sell MAX ${item.id}?${mutWarn(item)}`)){closeInventoryMenu();return}removeInventoryItem(uid,"sell")});
$("inventory-context-delete").addEventListener("click",()=>{const uid=contextItemUid;if(uid===null)return;const item=state.inventory.find(entry=>entry.uid===uid);if(!item)return;if(confirm(`Delete MAX ${item.id} permanently?${mutWarn(item)}`))removeInventoryItem(uid,"delete");else closeInventoryMenu()});
$("inventory-context-cancel").addEventListener("click",closeInventoryMenu);
document.addEventListener("pointerdown",e=>{if(!inventoryContextMenu.hidden&&!inventoryContextMenu.contains(e.target))closeInventoryMenu()});
collectionPanel.addEventListener("close",closeInventoryMenu);
eggBuy.addEventListener("click",()=>buyEgg());$("collection-button").addEventListener("click",openCollection);$("close-collection").addEventListener("click",()=>collectionPanel.close());
let hatchRewardEquipped=false;
$("hatch-close").addEventListener("click",()=>{if(!hatching)eggPanel.close()});
$("hatch-equip").addEventListener("click",()=>{
  if(!hatching){
    syncGame();
    hatchRewardEquipped=hatchUid!==null&&equipInventoryItem(hatchUid,true);
    eggPanel.close();
  }
});
eggPanel.addEventListener("cancel",e=>{if(hatching)e.preventDefault()});
eggPanel.addEventListener("close",()=>{
  clearTimeout(hatchTimer);hatching=false;hatchId=null;hatchUid=null;hatchIds=[];
  eggPanel.classList.remove("hatch-cinematic","hatch-revealed");
  $("hatch-stage").classList.remove("hatching","revealed");
  $("hatch-shell-pieces").classList.remove("breaking");$("hatch-shell-pieces").replaceChildren();
  $("hatch-stage").querySelectorAll(".hatch-extra-egg").forEach(el=>el.remove());
  $("hatch-egg").hidden=false;$("hatch-egg").style.visibility="visible";$("hatch-fallback").hidden=false;$("hatch-result").hidden=true;$("hatch-result").classList.remove("multi");$("hatch-result").replaceChildren();
  $("hatch-title").textContent="";$("hatch-detail").textContent="";
  renderEggOffer();
  if(hatchRewardEquipped){
    hatchRewardEquipped=false;
    requestAnimationFrame(()=>requestAnimationFrame(()=>animateHit(false)));
  }
});
collectionPanel.addEventListener("click",e=>{if(e.target!==collectionPanel)return;const r=collectionPanel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)collectionPanel.close()});
setInterval(renderEggOffer,250);


// Button-only UI click sound. Main MAX button keeps its original click audio.
const uiClickSoundTemplate = new Audio("clickbutton.mp3");
uiClickSoundTemplate.preload = "auto";
document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest("button");
  if (!button || button.id === "max-button" || button.disabled) return;
  if (!soundEnabled || sfxVolume <= 0) return;

  const clickSound = uiClickSoundTemplate.cloneNode();
  // Tiny pitch variation on each press; keep it subtle and natural.
  clickSound.playbackRate = 0.985 + Math.random() * 0.03;
  clickSound.volume = Math.min(1, 0.62 * sfxVolume);
  clickSound.play().catch(() => {});
}, true);

restoreMaxImage();checkShopUnlocks();updateSound();updateUI();
// Old saves have no timestamp, so only time after this update earns offline MAX.
const offlineGain=collectAuto(Date.now(),true);
checkAchievements(true);saveGame();startAuto();
if(offlineGain>0)notify("WELCOME BACK",`+${offlineGain} OFFLINE MAX`);
// ===== BIG UPDATE: MAX RAIN + SECRET =====
function creditBonus(g){const gain=Math.min(g,LIMIT-state.balance);if(gain<=0)return 0;state.balance+=gain;state.total=plus(state.total,gain);checkShopUnlocks();saveGame();updateUI();checkAchievements();return gain}
const rainLayer=document.createElement("div");rainLayer.id="rain-layer";document.body.append(rainLayer);
let rainActive=false;
function rainReward(){return dbl()*Math.max(25,getClickPower()*10,Math.floor(state.balance*0.01))}
function startRain(){
  if(rainActive||document.hidden||panel.open||collectionPanel.open||eggPanel.open)return;
  rainActive=true;notify("MAX RAIN!","CLICK THE FALLING MAX!");playRareCue("gold");
  let spawned=0;
  const iv=setInterval(()=>{
    if(spawned++>=14){clearInterval(iv);setTimeout(()=>{rainActive=false},6000);return}
    const el=new Image();el.src=maxSrc(currentImage||1);el.className="rain-max";el.draggable=false;
    el.style.left=Math.random()*Math.max(10,innerWidth-70)+"px";
    el.style.animationDuration=(3.5+Math.random()*2)+"s";
    el.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();if(el.dataset.hit)return;el.dataset.hit="1";const g=creditBonus(rainReward());popFx(el,g);el.remove()});
    el.addEventListener("animationend",ev=>{if(ev.animationName==="rainFall")el.remove()});
    rainLayer.append(el);
  },500);
}
(function scheduleRain(){setTimeout(()=>{startRain();scheduleRain()},(60000+Math.random()*60000)*Math.pow(.9,perk("rain")))})();
// Secret code: ↑↑↓↓←→←→ B A  (one-time +1000 MAX)
const KONAMI=["arrowup","arrowup","arrowdown","arrowdown","arrowleft","arrowright","arrowleft","arrowright","b","a"];let kPos=0;
document.addEventListener("keydown",e=>{
  if(e.target.closest&&e.target.closest("input,textarea"))return;
  const k=e.key.toLowerCase();kPos=k===KONAMI[kPos]?kPos+1:(k===KONAMI[0]?1:0);
  if(kPos===KONAMI.length){kPos=0;if(read("max_secret")!=="1"){write("max_secret","1");creditBonus(1000);notify("SECRET FOUND","+1000 MAX")}}
});
// ===== BIG UPDATE 3: QUESTS + DAILY + LUCKY + FLOATING GAINS =====
const BU_KEY="max_click_simulator_bigupdate3";
let bu={q:-1,base:0,done:0,daily:"",streak:0,boss:0,lucky:0};
// Recover Big Update data from the main save if its separate legacy key is missing.
try{const embedded=parseSave(getSavedRaw())?.bigUpdate;if(embedded&&typeof embedded==="object"&&!Array.isArray(embedded))Object.assign(bu,embedded)}catch{}
try{Object.assign(bu,JSON.parse(read(BU_KEY)||"{}"))}catch{}
const saveBU=()=>write(BU_KEY,JSON.stringify(bu));
// Floating +N on every manual click
maxButton.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  if(state.lastReward==null||panel.open||collectionPanel.open||eggPanel.open)return;
  const f=document.createElement("div");f.className="float-gain";f.textContent=`+${fmtBig(state.lastReward)}`;
  f.style.left=(e.clientX-18+Math.random()*24-12)+"px";f.style.top=(e.clientY-30)+"px";
  document.body.append(f);setTimeout(()=>f.remove(),820);
});
// Lucky click: 0.5% chance for x10 bonus
const _creditManualHit=creditManualHit;
creditManualHit=function(){
  _creditManualHit();
  if(Math.random()<(.005+.0025*perk("lucky"))*dbl()){const g=creditBonus(dbl()*Math.max(50,(state.lastReward||1)*10));bu.lucky++;saveBU();notify("LUCKY CLICK!",`+${g} MAX`);playRareCue("gold")}
};
// Daily reward with streak (max 7 days)
{
  const day=d=>new Date(d).toISOString().slice(0,10),today=day(Date.now());
  if(bu.daily!==today){
    bu.streak=bu.daily===day(Date.now()-864e5)?Math.min(7,bu.streak+1):1;bu.daily=today;saveBU();
    const g=250*bu.streak;setTimeout(()=>{creditBonus(g);notify("DAILY REWARD",`DAY ${bu.streak} · +${g} MAX`)},1800);
  }
}
// Rotating quests
const QUESTS=[
{t:"CLICK 100 TIMES",k:"manual",n:100,r:150},{t:"CLICK 300 TIMES",k:"manual",n:300,r:500},
{t:"EARN 1000 MAX",k:"total",n:1000,r:200},{t:"EARN 5000 MAX",k:"total",n:5000,r:800},
{t:"REACH COMBO 20",k:"combo",n:20,r:200},{t:"REACH COMBO 40",k:"combo",n:40,r:600}
];
const qBox=document.createElement("div");qBox.id="quest-box";
qBox.innerHTML='<b id="quest-title"></b><div id="quest-bar"><div id="quest-fill"></div></div><div id="quest-meta"></div>';
document.body.append(qBox);
function questValue(q){return q.k==="combo"?combo:Math.max(0,state[q.k]-bu.base)}
function newQuest(){
  let i;do{i=Math.floor(Math.random()*QUESTS.length)}while(QUESTS.length>1&&i===bu.q);
  bu.q=i;bu.base=state[QUESTS[i].k]||0;saveBU();
}
if(!QUESTS[bu.q])newQuest();
function tickQuest(){
  const q=QUESTS[bu.q];if(!q)return newQuest();
  const v=Math.min(q.n,questValue(q));
  $("quest-title").textContent="QUEST: "+q.t;
  $("quest-fill").style.width=(100*v/q.n)+"%";
  $("quest-meta").textContent=`${v} / ${q.n} · REWARD +${q.r} · DONE ${bu.done}`;
  if(v>=q.n){bu.done++;creditBonus(q.r);notify("QUEST COMPLETE",`${q.t} · +${q.r} MAX`);newQuest()}
}
setInterval(tickQuest,500);tickQuest();
// ===== POP animasyonu (rain) =====
function popFx(el,gain){
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const ghost=document.createElement("img");ghost.src=el.src;ghost.className="pop-ghost";
  Object.assign(ghost.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});
  document.body.append(ghost);
  ghost.animate([{transform:"scale(1) rotate(0)",opacity:1},{transform:"scale(1.35) rotate(-6deg)",opacity:1,offset:.3},{transform:"scale(.1) rotate(25deg)",opacity:0}],{duration:320,easing:"ease-out"}).onfinish=()=>ghost.remove();
  const ring=document.createElement("div");ring.className="pop-ring";
  ring.style.left=(cx-11)+"px";ring.style.top=(cy-11)+"px";document.body.append(ring);
  ring.animate([{transform:"scale(.4)",opacity:1},{transform:"scale(7)",opacity:0}],{duration:450,easing:"ease-out"}).onfinish=()=>ring.remove();
  for(let i=0;i<12;i++){
    const b=document.createElement("div");b.className="pop-bit";b.style.left=(cx-5)+"px";b.style.top=(cy-5)+"px";document.body.append(b);
    const a=i/12*Math.PI*2+Math.random()*.4,d=60+Math.random()*60;
    b.animate([{transform:"translate(0,0) scale(1)",opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d+25}px) scale(.2) rotate(${Math.random()*360}deg)`,opacity:0}],{duration:520+Math.random()*200,easing:"cubic-bezier(.1,.8,.3,1)"}).onfinish=()=>b.remove();
  }
  if(gain>0){const f=document.createElement("div");f.className="float-gain";f.textContent=`+${fmtBig(gain)}`;f.style.left=(cx-20)+"px";f.style.top=(cy-30)+"px";document.body.append(f);setTimeout(()=>f.remove(),820)}
}
// ===== BIG UPDATE 4: REBIRTH =====
// Reset MAX + Click Power. Keep inventory, achievements, stats. Gain a permanent +50% per rebirth and a starting bonus.
// NO LEVEL CAP: rebirth stays available forever. From level 26 on the price grows on a
// gentle polynomial curve (instead of 2^n) so it can never overflow to Infinity.
const REBIRTH_TIERS=25;
if(!Number.isFinite(bu.rebirths))bu.rebirths=0;
bu.rebirths=Math.max(0,Math.floor(Number(bu.rebirths)||0));
function rebirthMult(){try{const n=Math.max(0,Number(bu.rebirths)||0);return 1+0.5*Math.min(n,1e300)}catch{return 1}}
function rebirthCost(){
  const n=Math.max(0,Math.floor(Number(bu.rebirths)||0));
  if(n<=REBIRTH_TIERS)return 50000*Math.pow(2,n);
  const base=50000*Math.pow(2,REBIRTH_TIERS),k=n-REBIRTH_TIERS;
  return Math.min(LIMIT*.5,base*Math.pow(1+k,.6));
}
// Compact multiplier text so a huge rebirth count cannot blow up the button layout.
const rbMultShort=v=>v<1e6?String(Math.round(v*10)/10):v.toExponential(2).replace("e+","e");
const fmt=n=>fmtBig(n,true);
const rbBtn=document.createElement("button");rbBtn.id="rebirth-btn";rbBtn.type="button";document.body.append(rbBtn);
const rbFlash=document.createElement("div");rbFlash.id="rebirth-flash";document.body.append(rbFlash);
function updateRebirth(){
  const cost=rebirthCost();
  rbBtn.disabled=state.balance<cost||panel.open||collectionPanel.open||eggPanel.open;
  rbBtn.innerHTML=`REBIRTH ${bu.rebirths} · x${rbMultShort(rebirthMult())}<br>`+(state.balance>=cost?`CLICK TO REBIRTH → x${rbMultShort(rebirthMult()+.5)}`:`NEED ${fmt(cost)} MAX`);
}
function doRebirth(){
  collectAuto(Date.now(),true);
  const cost=rebirthCost();
  if(!Number.isFinite(cost)||state.balance<cost)return;
  const next=bu.rebirths+1;
  const headStart=(100+100*perk("start"))*next;
  // Past the old level-25 wall you keep half of the MAX you had. Without it the
  // reset would leave nothing to climb back with and the chain would dead-end.
  const start=Math.floor(Math.max(headStart,next>REBIRTH_TIERS?state.balance*.5:0));
  if(!confirm(`REBIRTH ${next}?\n\nYou LOSE: all MAX and Click Power upgrades.\nYou KEEP: inventory, achievements, stats.\nYou GET: permanent x${rbMultShort(1+.5*next)} MAX per click + ${fmt(start)} starting MAX.`))return;
  bu.rebirths=next;bu.rp=(bu.rp|0)+1;saveBU();
  state.balance=start;state.total=plus(state.total,start);
  state.clickLevel=0;state.clickOffer=0;state.eggOfferUntil=0;state.eggMisses=0;
  combo=0;comboDisplay.classList.remove("visible");frenzyUntil=0;
  checkShopUnlocks();saveGame();updateUI();
  if(sbCurrentUser()) syncOnlineScore();
  rbFlash.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:1100,easing:"ease-out"});
  notify("REBIRTH!",`LEVEL ${next} · x${rbMultShort(rebirthMult())} PERMANENT`);
  if([1,3,5,10].includes(next)){const g=1000*next;setTimeout(()=>{creditBonus(g);notify("REBIRTH MILESTONE",`+${fmt(g)} MAX`)},3000)}
  updateRebirth();
}
rbBtn.addEventListener("click",doRebirth);
// Show the real per-click value (rebirth included) in the HUD
const _updateUI=updateUI;
updateUI=function(){
  _updateUI();
  $("power-income").textContent=`+${fmtBig(getClickPower()*equippedMultiplier()*rebirthMult()*clickPerkMult(),true)} MAX/click`;
  updateRebirth();
};
setInterval(updateRebirth,400);updateUI();
// ===== BIG UPDATE 5: REBIRTH PERKS (spend 1 RP per rebirth) =====
if(!bu.perks||typeof bu.perks!=="object")bu.perks={};
if(!Number.isFinite(bu.rp))bu.rp=0;
if(bu.perks.forecast){let r=0;for(let i=0;i<(bu.perks.forecast|0);i++)r+=2+i;bu.rp+=r;delete bu.perks.forecast;saveBU()} // old WEATHER WATCH refunded
function perk(id){try{return (bu.perks[id])|0}catch{return 0}}
const PERKS=[
 {id:"lucky",name:"LUCKY CHARM",max:10,desc:"+0.25% Lucky Click chance per level"},
 {id:"rain",name:"RAIN MAKER",max:5,desc:"MAX RAIN comes 10% more often per level"},
 {id:"frenzy",name:"FRENZY EXTENDER",max:5,desc:"+2 seconds of FRENZY per level"},
 {id:"egg",name:"EGG DISCOUNT",max:5,desc:"Rainbow Egg costs 10% less per level"},
 {id:"start",name:"HEAD START",max:5,desc:"+100 starting MAX per rebirth level, per level"},
 {id:"double",name:"DOUBLE FOREVER",max:1,fixed:5,desc:"x2 click, x2 auto, x2 every luck chance (gold, rainbow, lucky, mutation, egg, special, weather) and x2 rain rewards. Forever."},
 {id:"power",name:"CLICK BOOST",max:5,base:2,desc:"+10% MAX per click, per level"},
 {id:"autoboost",name:"AUTO BOOST",max:5,base:2,desc:"+10% Auto Clicker income, per level"},
 {id:"mutant",name:"MUTANT MAGNET",max:5,base:2,desc:"+20% mutation MAX drop chance, per level"},
 {id:"storm",name:"STORM CHASER",max:5,base:2,desc:"+20% weather mutation chance, per level"},
 {id:"wxview",name:"WEATHER FORECAST",max:1,fixed:10,desc:"Unlocks the FORECAST button next to SIGN IN: every upcoming weather for the next 24 hours, in GMT+3 (Türkiye) time."}
];
const perkPanel=document.createElement("dialog");perkPanel.id="perk-panel";perkPanel.className="egg-dialog";
perkPanel.innerHTML='<div class="panel-header"><h2><img class="rp-icon" src="rp.png" alt="" draggable="false" onerror="this.remove()"> REBIRTH PERKS</h2><button id="close-perks" type="button" aria-label="Close perks">X</button></div><p id="perk-rp" style="font-size:13px;margin:14px 0"></p><p id="perk-summary"></p><div id="perk-list"></div><p class="collection-note">You earn 1 RP for every rebirth. Perks are permanent.</p>';
document.body.append(perkPanel);
const perkBtn=document.createElement("button");perkBtn.id="perk-btn";perkBtn.type="button";document.body.append(perkBtn);
perkBtn.innerHTML='<img src="rp.png" alt="" draggable="false"><span></span>';
perkBtn.querySelector("img").addEventListener("error",e=>e.target.remove());
function updatePerkBtn(){perkBtn.querySelector("span").textContent=`PERKS · ${bu.rp} RP`}
function renderPerks(){
  $("perk-rp").textContent=`REBIRTH POINTS: ${bu.rp}`;
  $("perk-summary").textContent=`ACTIVE BONUSES · CLICK x${clickPerkMult().toFixed(2)} · AUTO x${autoPerkMult().toFixed(2)} · LUCK x${dbl()} · WEATHER x${weatherLuck().toFixed(2)}`;
  const list=$("perk-list");list.replaceChildren();
  for(const k of PERKS){
    const lvl=perk(k.id),cost=k.fixed||(k.base||1)+lvl,done=lvl>=k.max;
    const row=document.createElement("div");row.className="perk-row";
    row.innerHTML=`<div class="perk-info"><b></b><small></small><div></div></div><button type="button"></button>`;
    row.querySelector("b").textContent=k.name;row.querySelector("small").textContent=k.desc;
    row.querySelector(".perk-info div").textContent=`LEVEL ${lvl} / ${k.max}`;
    const btn=row.querySelector("button");btn.textContent=done?"MAXED":`BUY · ${cost} RP`;btn.disabled=done||bu.rp<cost;
    btn.addEventListener("click",()=>{
      const c=k.fixed||(k.base||1)+perk(k.id);if(perk(k.id)>=k.max||bu.rp<c)return;
      bu.rp-=c;bu.perks[k.id]=perk(k.id)+1;saveBU();
      notify("PERK UPGRADED",`${k.name} LV ${bu.perks[k.id]}`);renderPerks();updatePerkBtn();updateUI();
    });
    list.append(row);
  }
}
perkBtn.addEventListener("click",()=>{if(panel.open||collectionPanel.open||eggPanel.open)return;renderPerks();perkPanel.showModal()});
$("close-perks").addEventListener("click",()=>perkPanel.close());
perkPanel.addEventListener("click",e=>{if(e.target!==perkPanel)return;const r=perkPanel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)perkPanel.close()});
// Keep game hotkeys from opening other panels on top of the perks window
document.addEventListener("keydown",e=>{if(perkPanel.open&&[" ","a","c","m"].includes(e.key.toLowerCase()))e.stopImmediatePropagation()},true);
setInterval(updatePerkBtn,500);updatePerkBtn();
// ===== EGG SHOP: Silver + Gold eggs are always for sale. The Rainbow Egg only comes as the limited offer. =====
const eggShop=document.createElement("dialog");eggShop.id="egg-shop";eggShop.className="egg-dialog";
eggShop.innerHTML='<div class="panel-header"><h2>EGG SHOP</h2><button id="close-egg-shop" type="button" aria-label="Close egg shop">X</button></div><div id="egg-auto-bar"><button id="auto-egg-toggle" type="button" aria-pressed="false">AUTO EGG: OFF</button><select id="auto-egg-type" aria-label="Auto egg type"><option value="cheapest">CHEAPEST</option><option value="silver">SILVER</option><option value="gold">GOLD</option><option value="offer">LIMITED OFFER</option></select><span id="auto-egg-status"></span></div><div id="egg-shop-list"></div><p class="collection-note">Silver and Gold Eggs are always for sale. The Rainbow Egg only shows up as a limited offer. BUY x3 opens three eggs at once.</p>';
document.body.append(eggShop);
const eggShopBtn=document.createElement("button");eggShopBtn.id="egg-shop-btn";eggShopBtn.type="button";eggShopBtn.textContent="EGG SHOP";document.body.append(eggShopBtn);
function renderEggShop(){
  const list=$("egg-shop-list");if(!list)return;
  const keys=Object.keys(EGGS).filter(k=>EGGS[k].shop);
  // Rebuild only when something visible changed, so a click is never lost to a re-render.
  const sig=keys.map(k=>k+":"+eggPrice(k)+":"+(state.balance>=eggPrice(k))+":"+(state.balance>=eggPrice(k)*3)+":"+eggPool(k).length).join("|");
  if(list.dataset.sig===sig)return;list.dataset.sig=sig;
  list.replaceChildren();
  for(const k of keys){
    const E=EGGS[k],cost=eggPrice(k),row=document.createElement("div");row.className="egg-row";
    const img=new Image();img.src=E.ad;img.alt=E.label;img.draggable=false;img.addEventListener("error",()=>{const f=document.createElement("span");f.className="egg-row-fallback";f.innerHTML=E.fallback;img.replaceWith(f)},{once:true});
    const info=document.createElement("div");info.className="egg-row-info";
    const name=document.createElement("b");name.textContent=E.label;
    const drops=document.createElement("small");drops.textContent="CAN DROP: "+eggPool(k).map(x=>"MAX "+x.id).join(", ");
    info.append(name,drops);
    const btn=document.createElement("button");btn.type="button";btn.className="egg-row-buy";
    btn.textContent=`BUY · ${fmtBig(cost,true)} MAX`;btn.disabled=state.balance<cost;
    btn.addEventListener("click",()=>{eggShop.close();buyEgg(k)});
    const btn3=document.createElement("button");btn3.type="button";btn3.className="egg-row-buy triple";
    btn3.textContent=`BUY x3 · ${fmtBig(cost*3,true)} MAX`;btn3.disabled=state.balance<cost*3;
    btn3.addEventListener("click",()=>{eggShop.close();buyEgg(k,3)});
    const btnWrap=document.createElement("div");btnWrap.className="egg-row-buttons";btnWrap.append(btn,btn3);
    row.append(img,info,btnWrap);list.append(row);
  }
}
eggShopBtn.addEventListener("click",()=>{if(panel.open||collectionPanel.open||eggPanel.open||perkPanel.open||settingsPanel.open||hatching)return;$("egg-shop-list").dataset.sig="";renderEggShop();eggShop.showModal()});
$("close-egg-shop").addEventListener("click",()=>eggShop.close());
eggShop.addEventListener("click",e=>{if(e.target!==eggShop)return;const r=eggShop.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)eggShop.close()});
document.addEventListener("keydown",e=>{if(eggShop.open&&[" ","a","c","m"].includes(e.key.toLowerCase()))e.stopImmediatePropagation()},true);
setInterval(()=>{if(eggShop.open)renderEggShop()},400);

/* ---------- AUTO EGG ---------- */
const AUTO_EGG_KEY="max_click_simulator_auto_egg";
const AUTO_EGG_TYPE_KEY="max_click_simulator_auto_egg_type";
let autoEgg=read(AUTO_EGG_KEY)==="on";
let autoEggType=read(AUTO_EGG_TYPE_KEY)||"cheapest";
function paintAutoEgg(){
  const b=$("auto-egg-toggle");if(!b)return;
  b.setAttribute("aria-pressed",String(autoEgg));
  b.textContent="AUTO EGG: "+(autoEgg?"ON":"OFF");
  const s=$("auto-egg-type");if(s)s.value=autoEggType;
  const st=$("auto-egg-status");
  if(st){
    if(!autoEgg)st.textContent="OFF";
    else{
      const t=autoEggTypeNow();
      st.textContent=t?`ON · ${t.toUpperCase()} · ${fmtBig(eggPrice(t),true)} MAX`:"ON · "+autoEggType.toUpperCase()+" · waiting";
    }
  }
}
function autoEggTypeNow(){
  if(autoEggType==="offer")return state.eggOfferUntil>Date.now()?eggType:null;
  if(autoEggType==="silver"||autoEggType==="gold")return autoEggType;
  const keys=Object.keys(EGGS).filter(k=>EGGS[k].shop);
  keys.sort((a,b)=>eggPrice(a)-eggPrice(b));
  return keys[0]||null;
}
function autoHatchTick(){
  try{
    if(!autoEgg)return;
    if(hatching||eggPanel.open)return;
    const type=autoEggTypeNow();if(!type)return;
    const cost=eggPrice(type);
    if(state.balance<cost)return;
    const item=rollCollectible(type);if(!item)return;
    state.balance-=cost;const invItem=addInventoryItem(item.id);if(invItem)assignFirstEdition(invItem);
    if(autoEggType==="offer"||!EGGS[type].shop){state.eggOfferUntil=0;state.eggMisses=0;nextEggAt=Date.now()+eggDelay()}
    saveGame();updateUI();
    const st=$("auto-egg-status");if(st)st.textContent="LAST: MAX "+item.id+" · "+type.toUpperCase();
    notify("AUTO EGG",`MAX ${item.id} · ${getMaxMeta(item.id).rarity}`);
  }catch(e){console.warn("auto egg failed",e)}
}
$("auto-egg-toggle").addEventListener("click",()=>{autoEgg=!autoEgg;write(AUTO_EGG_KEY,autoEgg?"on":"off");paintAutoEgg();setTimeout(autoHatchTick,150)});
$("auto-egg-type").addEventListener("change",e=>{autoEggType=e.target.value;write(AUTO_EGG_TYPE_KEY,autoEggType);paintAutoEgg();setTimeout(autoHatchTick,150)});
paintAutoEgg();
setInterval(autoHatchTick,2000);
console.log("MAXIMILIAN BULUT KRUEGER CLICK SIMULATOR — ONE-ITEM SELL + SCROLL INVENTORY");

// ===== ONLINE LEADERBOARD (Supabase) =====
// Public publishable key only. Never place a Supabase secret/service_role key in this file.
const SB_URL = 'https://xffljebfsslblozvvzyw.supabase.co';
const SB_KEY = 'sb_publishable_H0l9WxekqrPMjPyZIIZ1Rw_GIC5cOam';
const SB_SESSION_KEY = 'max_click_simulator_supabase_session_v1';
let sbSession = null;
try { sbSession = JSON.parse(localStorage.getItem(SB_SESSION_KEY) || 'null'); } catch {}
let leaderboardMode = 'total_max';
let leaderboardBusy = false;
// Always identify the project and provide an Authorization bearer token.
// Authenticated requests use the user's access token; public reads use the publishable key.
const sbHeaders = (extra={}) => ({
  apikey: SB_KEY,
  Authorization: `Bearer ${sbSession?.access_token || SB_KEY}`,
  'Content-Type':'application/json',
  ...extra
});
async function sbReadResponse(response) {
  const raw = await response.text(); let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || data?.error || `Supabase HTTP ${response.status}`);
  return data;
}
async function sbRefreshSession() {
  if (!sbSession?.refresh_token) return false;
  const response = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
    method:'POST',
    headers:{apikey:SB_KEY,Authorization:`Bearer ${SB_KEY}`,'Content-Type':'application/json'},
    body:JSON.stringify({refresh_token:sbSession.refresh_token})
  });
  if (!response.ok) { sbSaveSession(null); return false; }
  const fresh = await sbReadResponse(response);
  sbSaveSession(fresh);
  return true;
}
async function sbRequest(path, options={}) {
  const send = () => fetch(`${SB_URL}${path}`, { ...options, headers: sbHeaders(options.headers || {}) });
  let response = await send();
  if (response.status === 401 && sbSession?.refresh_token && !path.startsWith('/auth/v1/')) {
    const refreshed = await sbRefreshSession();
    if (refreshed) response = await send();
  }
  return sbReadResponse(response);
}
function sbSaveSession(session) {
  const prevId = sbSession?.user?.id;
  sbSession = session;
  if (!session) csReady = false;
  try { if(session) localStorage.setItem(SB_SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SB_SESSION_KEY); } catch {}
  updateOnlineAccountUI();
  if (session?.user?.id && session.user.id !== prevId) setTimeout(() => { try { csPull(); } catch {} }, 0);
}
async function sbRestoreSession() {
  if (!sbSession) return;
  const expiry = Number(sbSession.expires_at || 0);
  if (expiry && expiry * 1000 < Date.now() + 60000) {
    const ok = await sbRefreshSession();
    if (!ok) onlineMessage('Your session expired. Please sign in again.', true);
  }
}
function sbCurrentUser() { return sbSession?.user || null; }
function onlineUsername() { return sbCurrentUser()?.user_metadata?.username || sbCurrentUser()?.email?.split('@')[0] || 'PLAYER'; }
function onlineMessage(message, error=false) { for(const id of ['ol-message','ol-lb-message']){const el=document.getElementById(id); if(el){el.textContent=message;el.style.color=error?'#b00020':'#333';}} }
function updateOnlineAccountUI() {
  const u=sbCurrentUser();
  const btn=document.getElementById('ol-account-btn'); if(btn){btn.textContent=u?onlineUsername().toUpperCase():'SIGN IN';btn.title=u?'Account':'Sign in to join the leaderboard'}
  const status=document.getElementById('ol-account-status');
  if(status)status.textContent=u?`SIGNED IN: ${onlineUsername()}`:'NOT SIGNED IN';
  const login=document.getElementById('ol-login-form'); const logout=document.getElementById('ol-logout');
  if(login)login.hidden=!!u; if(logout)logout.hidden=!u;
}
function createLeaderboardUI() {
  const css=document.createElement('style'); css.textContent=`
  #leaderboard-button{z-index:21}
  #online-leaderboard{width:min(650px,calc(100vw - 24px));max-height:88vh;padding:18px;border:4px solid #111;background:#fff;color:#111;font-family:inherit;overflow:auto}
  #online-leaderboard::backdrop,#ol-auth::backdrop{background:#0008}
  #ol-auth{width:min(420px,calc(100vw - 24px));padding:18px;border:4px solid #111;background:#fff;color:#111;font-family:inherit}
  #ol-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}
  #ol-tabs button,#ol-login-form button,#ol-refresh,#ol-logout{font:inherit;font-size:11px;padding:8px 10px;border:2px solid #111;background:#fff;color:#111}
  #ol-tabs button:hover,#ol-refresh:hover,#ol-logout:hover{background:#111;color:#fff}
  #ol-tabs button[aria-pressed=true],#ol-login-form button[type=submit]{background:#111;color:#fff}
  #ol-login-form{display:grid;grid-template-columns:1fr;gap:8px;margin:12px 0;padding:10px;border:2px solid #111}
  #ol-login-form input{min-width:0;width:100%;padding:9px;border:2px solid #111;font:inherit;font-size:12px;box-sizing:border-box}
  .ol-auth-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px}
  .ol-auth-actions button{font:inherit;font-size:11px;padding:9px 7px;border:2px solid #111;background:#fff;color:#111}
  #ol-signup{background:#111;color:#fff}
  #ol-account-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;margin-top:10px}
  #ol-message,#ol-lb-message{font-size:11px;min-height:16px;margin:8px 0;overflow-wrap:anywhere}
  #ol-note{font-size:10px;color:#666;line-height:1.4;margin-top:12px}
  #ol-my-score{display:none;border:2px solid #111;padding:9px;margin:8px 0;font-size:11px;line-height:1.7;background:#f6f6f6}
  #combo{bottom:76px}
  #ol-account-btn{position:fixed;left:26px;bottom:22px;z-index:16;min-width:0;max-width:200px;padding:9px 14px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  /* ----- ranking rows ----- */
  #ol-rows{display:flex;flex-direction:column}
  .ol-head,.ol-row{display:grid;grid-template-columns:48px 1fr auto 70px;align-items:center;gap:8px}
  .ol-head{font-size:10px;padding:6px 8px;border-bottom:2px solid #111;color:#555}
  .ol-row{padding:10px 8px;border-bottom:1px solid #ddd;font-size:12px}
  .ol-row span{min-width:0;overflow-wrap:anywhere}
  .ol-rank{font-size:13px}
  .ol-score{text-align:right}
  .ol-rb{text-align:right;color:#555}
  .ol-row.ol-me{background:#eef3ff;font-weight:bold}
  .ol-top{position:relative;overflow:hidden;isolation:isolate;margin:8px 0 0;border:3px solid #111;padding:15px 12px;font-size:15px;color:#111}
  .ol-top .ol-rank{font-size:26px;line-height:1;text-shadow:1px 1px 0 #fff8}
  .ol-top .ol-rb{color:#111b}
  .ol-top1{background:linear-gradient(135deg,#fff7b8,#ffd84d 45%,#ffb000);animation:olGlow1 2.2s ease-in-out infinite;padding:20px 12px;font-size:17px}
  .ol-top2{background:linear-gradient(135deg,#ffffff,#dfe4ec 45%,#a9b2bf);animation:olGlow2 2.6s ease-in-out infinite}
  .ol-top3{background:linear-gradient(135deg,#ffe6cc,#e3a56d 45%,#b5703a);animation:olGlow3 3s ease-in-out infinite}
  .ol-top::before{content:"";position:absolute;inset:3px;border:1px solid #fff9;pointer-events:none;z-index:2}
  .ol-top::after{content:"";position:absolute;top:-10%;left:-60%;width:38%;height:120%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.9),transparent);transform:skewX(-20deg);animation:olShine 2.8s ease-in-out infinite;pointer-events:none;z-index:3}
  .ol-top2::after{animation-delay:.6s}.ol-top3::after{animation-delay:1.2s}
  @keyframes olShine{0%{left:-60%}55%,100%{left:135%}}
  @keyframes olGlow1{0%,100%{box-shadow:0 0 6px #ffcf3d88}50%{box-shadow:0 0 22px #ffc02bdd}}
  @keyframes olGlow2{0%,100%{box-shadow:0 0 5px #c9d1dc88}50%{box-shadow:0 0 18px #c9d1dccc}}
  @keyframes olGlow3{0%,100%{box-shadow:0 0 5px #d58a4a77}50%{box-shadow:0 0 16px #d58a4acc}}
  @media(prefers-reduced-motion:reduce){.ol-top,.ol-top::after{animation:none!important}}
  @media(max-width:760px){.ol-head,.ol-row{grid-template-columns:36px 1fr auto 46px;gap:5px}.ol-row{font-size:10px}.ol-top{font-size:12px}.ol-top1{font-size:13px}.ol-top .ol-rank{font-size:20px}#ol-account-btn{left:14px;bottom:14px;font-size:11px;padding:7px 10px;max-width:150px}}
  `; document.head.append(css);
  const button=document.createElement('button');button.id='leaderboard-button';button.className='control-button';button.type='button';button.textContent='LEADERBOARD';
  // Keep the leaderboard inside the existing top navigation so it never covers SOUND: ON/OFF.
  const topControls=document.getElementById('top-controls');
  if(topControls)topControls.prepend(button);else document.body.append(button);
  const dialog=document.createElement('dialog');dialog.id='online-leaderboard';
  dialog.innerHTML=`<div class="panel-header"><h2 style="font-weight:normal;font-size:20px;margin:0">GLOBAL LEADERBOARD</h2><button id="ol-close" type="button" style="font:inherit;border:2px solid #111;background:#fff;padding:5px 10px">X</button></div>
  <div id="ol-tabs"><button type="button" data-mode="total_max" aria-pressed="true">ALL TIME MAX</button><button type="button" data-mode="weekly_max" aria-pressed="false">WEEKLY</button><button type="button" data-mode="rebirths" aria-pressed="false">REBIRTHS</button><button type="button" data-mode="collection_count" aria-pressed="false">COLLECTION</button><button id="ol-refresh" type="button" style="margin-left:auto">REFRESH</button></div>
  <div id="ol-my-score"></div>
  <div id="ol-lb-message" role="status"></div>
  <div class="ol-head"><span>#</span><span>PLAYER</span><span>SCORE</span><span style="text-align:right">REBIRTH</span></div>
  <div id="ol-rows"><div class="ol-row"><span></span><span>Loading…</span></div></div>
  <p id="ol-note">Sign in with the SIGN IN button at the bottom right to appear on the board.</p>`;
  document.body.append(dialog);
  // ----- account (sign in) lives in its own small window opened from the bottom-right button -----
  const authDialog=document.createElement('dialog');authDialog.id='ol-auth';
  authDialog.innerHTML=`<div class="panel-header"><h2 style="font-weight:normal;font-size:20px;margin:0">ACCOUNT</h2><button id="ol-auth-close" type="button" style="font:inherit;border:2px solid #111;background:#fff;padding:5px 10px">X</button></div>
  <div id="ol-account-row"><span id="ol-account-status">NOT SIGNED IN</span><button id="ol-logout" type="button" hidden>SIGN OUT</button></div>
  <form id="ol-login-form"><input id="ol-username" maxlength="20" placeholder="USERNAME (ONLY FOR NEW ACCOUNT)" autocomplete="nickname"><input id="ol-email" type="email" placeholder="EMAIL" autocomplete="email" required><input id="ol-password" type="password" placeholder="PASSWORD (min 6 chars)" minlength="6" autocomplete="current-password" required><div class="ol-auth-actions"><button id="ol-signup" type="button">CREATE ACCOUNT</button><button id="ol-signin" type="button">SIGN IN</button></div></form>
  <div id="ol-message" role="status">Create an account or sign in to submit your score.</div>`;
  document.body.append(authDialog);
  const accountBtn=document.createElement('button');accountBtn.id='ol-account-btn';accountBtn.className='control-button';accountBtn.type='button';accountBtn.textContent='SIGN IN';
  document.body.append(accountBtn);
  accountBtn.addEventListener('click',async()=>{
    if(document.querySelector('dialog[open]'))return;
    authDialog.showModal();
    try{await sbRestoreSession()}catch{}
    updateOnlineAccountUI();
  });
  document.getElementById('ol-auth-close').addEventListener('click',()=>authDialog.close());
  authDialog.addEventListener('click',e=>{if(e.target===authDialog)authDialog.close()});
  button.addEventListener('click',async()=>{
    dialog.showModal();
    try { await sbRestoreSession(); } catch {}
    updateOnlineAccountUI();
    // A player may sign in after already earning progress. Always publish the
    // current local snapshot when opening the board, then render fresh rows.
    loadOnlineLeaderboard();
    if(sbCurrentUser()) syncOnlineScore();
  });
  document.getElementById('ol-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  document.getElementById('ol-tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-mode]');if(!b)return;leaderboardMode=b.dataset.mode;document.querySelectorAll('#ol-tabs button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));loadOnlineLeaderboard()});
  document.getElementById('ol-refresh').addEventListener('click',loadOnlineLeaderboard);
  document.getElementById('ol-logout').addEventListener('click',()=>{sbSaveSession(null);onlineMessage('Signed out.')});
  const authEmail=()=>document.getElementById('ol-email').value.trim();
  const authPassword=()=>document.getElementById('ol-password').value;
  async function runAuth(action){
    if(leaderboardBusy)return;
    leaderboardBusy=true;
    const email=authEmail(), password=authPassword();
    const username=document.getElementById('ol-username').value.trim();
    try{
      if(!email || !password) throw new Error('Enter your email and password.');
      let data;
      if(action==='signup'){
        if(!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
          throw new Error('For a new account, enter a username of 3–20 letters, numbers or underscores.');
        }
        data=await sbRequest('/auth/v1/signup',{
          method:'POST',
          headers:{Authorization:`Bearer ${SB_KEY}`},
          body:JSON.stringify({email,password,data:{username}})
        });
        if(data?.access_token && data?.user){
          sbSaveSession(data);
          document.getElementById('ol-username').value='';
          onlineMessage('ACCOUNT CREATED. You are signed in.');
          try { await syncOnlineScore(); } catch {}
        } else {
          onlineMessage('ACCOUNT CREATED. Check your email for the confirmation link, then use SIGN IN. If confirmation is disabled, try SIGN IN now.');
        }
      } else {
        // Sign-in never attempts signup, even if the username field still contains text.
        data=await sbRequest('/auth/v1/token?grant_type=password',{
          method:'POST',
          headers:{Authorization:`Bearer ${SB_KEY}`},
          body:JSON.stringify({email,password})
        });
        if(!data?.access_token || !data?.user) throw new Error('Sign-in response did not include a valid session.');
        sbSaveSession(data);
        document.getElementById('ol-username').value='';
        onlineMessage('SIGNED IN SUCCESSFULLY.');
        try { await syncOnlineScore(); } catch {}
      }
    }catch(err){
      onlineMessage(err.message||'Authentication failed.',true);
    }finally{
      leaderboardBusy=false;
      updateOnlineAccountUI();
      if(sbCurrentUser())setTimeout(()=>{if(authDialog.open)authDialog.close()},900);
    }
  }
  document.getElementById('ol-signup').addEventListener('click',()=>runAuth('signup'));
  document.getElementById('ol-signin').addEventListener('click',()=>runAuth('signin'));
  updateOnlineAccountUI();
}
function leaderboardNumber(v){const n=Number(v||0);return Number.isFinite(n)?fmtBig(Math.floor(n),true):'0'}
// Names/flags are fetched separately from the score rows. Embedding
// profiles(username) breaks whenever the database has more than one FK between
// leaderboard_scores and profiles, so the leaderboard does not depend on
// PostgREST embedding at all.
async function sbProfileMap(ids){
  const list=[...new Set((ids||[]).filter(Boolean))];
  if(!list.length)return {};
  const idsParam=list.map(encodeURIComponent).join(',');
  const toMap=rows=>{const m={};for(const p of rows||[])if(p&&p.id)m[p.id]=p;return m};
  try{
    return toMap(await sbRequest(`/rest/v1/profiles?select=id,username,is_banned&id=in.(${idsParam})`));
  }catch{
    try{return toMap(await sbRequest(`/rest/v1/profiles?select=id,username&id=in.(${idsParam})`))}catch{return {}}
  }
}
async function loadOnlineLeaderboard(){
  const body=document.getElementById('ol-rows');
  const mine=document.getElementById('ol-my-score');
  if(!body)return;
  if(!body.children.length)body.innerHTML='<div class="ol-row"><span></span><span>Loading…</span></div>';
  try{
    const allowed=['total_max','weekly_max','rebirths','collection_count'];
    if(!allowed.includes(leaderboardMode))leaderboardMode='total_max';
    const rows=await sbRequest(`/rest/v1/leaderboard_scores?select=user_id,total_max,weekly_max,rebirths,collection_count&order=${leaderboardMode}.desc&limit=50`);
    const user=sbCurrentUser();
    let own=(rows||[]).find(r=>r.user_id===user?.id)||null;
    if(user&&!own){
      const personal=await sbRequest(`/rest/v1/leaderboard_scores?select=user_id,total_max,weekly_max,rebirths,collection_count&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
      own=personal?.[0]||null;
    }
    const prof=await sbProfileMap((rows||[]).map(r=>r.user_id));
    const visible=(rows||[]).filter(r=>!prof[r.user_id]?.is_banned);
    body.replaceChildren();
    if(!visible.length){body.innerHTML='<div class="ol-row"><span></span><span>No players yet. Be the first!</span></div>';}
    else{
      visible.forEach((r,i)=>{
        const row=document.createElement('div');
        row.className='ol-row'+(i<3?` ol-top ol-top${i+1}`:'')+(user?.id===r.user_id?' ol-me':'');
        row.innerHTML='<span class="ol-rank"></span><span class="ol-name"></span><span class="ol-score"></span><span class="ol-rb"></span>';
        row.children[0].textContent=i+1;
        row.children[1].textContent=prof[r.user_id]?.username||'PLAYER';
        const raw=Number(r[leaderboardMode]||0);
        row.children[2].textContent=leaderboardNumber(raw);
        row.children[2].title=Number.isFinite(raw)?Math.floor(raw).toLocaleString('en-US'):'';
        row.children[3].textContent=leaderboardNumber(r.rebirths);
        body.append(row);
      });
    }
    if(mine&&user&&own){
      mine.style.display='block';
      mine.textContent=`YOUR SCORE | ALL-TIME MAX: ${leaderboardNumber(own.total_max)} | REBIRTH: ${leaderboardNumber(own.rebirths)} | WEEKLY: ${leaderboardNumber(own.weekly_max)}`;
    }else if(mine&&user){
      mine.style.display='block';
      mine.textContent='YOUR ONLINE SCORE HAS NOT BEEN CREATED YET. It will be sent automatically.';
    }else if(mine){mine.style.display='none';mine.textContent=''}
  }catch(err){
    body.innerHTML='<div class="ol-row"><span></span><span>Could not load leaderboard.</span></div>';
    onlineMessage(err.message||'Leaderboard load failed. Check Supabase SQL and API settings.',true);
  }
}
let onlineSyncTimer=null;
function scheduleOnlineScoreSync(){if(!sbCurrentUser())return;clearTimeout(onlineSyncTimer);onlineSyncTimer=setTimeout(()=>syncOnlineScore().catch(()=>{}),1800)}
async function syncOnlineScore(){
  if(!sbCurrentUser()){onlineMessage('Sign in first to submit your score.',true);return}
  try{
    const total=Math.max(0,Number(state.total)||0);
    const rebirths=Math.max(0,Number(bu.rebirths)||0);
    const collection=Math.max(0,Number(state.inventory?.length)||0);
    await sbRequest('/rest/v1/rpc/submit_game_score',{
      method:'POST',
      headers:{Prefer:'return=minimal'},
      body:JSON.stringify({
        p_total_max:total<=Number.MAX_SAFE_INTEGER?Math.floor(total):BigInt(Math.floor(total)).toString(),
        p_rebirths:Math.floor(rebirths),
        p_collection_count:Math.floor(collection)
      })
    });
    onlineMessage(`SYNC SUCCESS — ${leaderboardNumber(total)} MAX · ${leaderboardNumber(rebirths)} REBIRTH.`);
    if(document.getElementById('online-leaderboard')?.open)await loadOnlineLeaderboard();
  }catch(err){onlineMessage(err.message||'Score sync failed. Run the SQL setup first.',true)}
}
// Wrap the existing local save without changing its save format or stored game data.
const _saveGameWithOnline = saveGame;
saveGame = function(){const result=_saveGameWithOnline();scheduleOnlineScoreSync();return result};
createLeaderboardUI();
sbRestoreSession().then(()=>{updateOnlineAccountUI();if(sbCurrentUser())csPull()}).catch(()=>{});
console.log('ONLINE LEADERBOARD UI READY — separate SIGN UP / SIGN IN with refreshable Supabase sessions.');

// ===== CLOUD SAVE: signing in loads everything saved on that account; progress is uploaded automatically =====
// Needs the public.game_saves table + RLS policies from supabase_cloud_save.sql (run it once in the Supabase SQL editor).
var csReady=false,csTimer=null;
const CS_TABLE='/rest/v1/game_saves';
function csStatus(t,err){const row=document.getElementById('ol-account-row');if(!row)return;let el=document.getElementById('cs-status');if(!el){el=document.createElement('div');el.id='cs-status';el.style.cssText='font-size:11px;margin-top:6px';row.after(el)}el.textContent=t;el.style.color=err?'#b00020':'#333'}
function applyCloudRaw(raw,parsed){
  syncGame();
  const revision=state.revision;
  state=loadGame(raw);
  Object.assign(bu,{q:-1,base:0,done:0,daily:'',streak:0,boss:0,lucky:0,rebirths:0,rp:0,perks:{}});
  if(parsed.bigUpdate&&typeof parsed.bigUpdate==='object'&&!Array.isArray(parsed.bigUpdate))Object.assign(bu,parsed.bigUpdate);
  if(!bu.perks||typeof bu.perks!=='object')bu.perks={};
  saveBU();restoreMaxImage();
  state.revision=Math.max(state.revision,revision);
  unlocked=earned();checkShopUnlocks();saveGame();collectAuto(Date.now(),true);checkAchievements(true);
  updateUI();renderAchievements();updateRebirth();updatePerkBtn();
}
async function csPull(){
  const id=sbCurrentUser()?.id;if(!id)return;
  csReady=false;
  try{
    const rows=await sbRequest(`${CS_TABLE}?select=save&user_id=eq.${encodeURIComponent(id)}&limit=1`);
    const saved=rows?.[0]?.save,raw=typeof saved==='string'?saved:(saved?JSON.stringify(saved):''),parsed=raw?parseSave(raw):null;
    if(parsed){
      try{localStorage.setItem('max_click_simulator_pre_cloud_backup',lastSavedRaw||'')}catch{}
      applyCloudRaw(raw,parsed);csReady=true;
      csStatus('CLOUD SAVE: LOADED '+new Date().toLocaleTimeString());
      notify('CLOUD SAVE LOADED','EVERYTHING ON YOUR ACCOUNT IS BACK');
    }else{
      csReady=true;await csPush();notify('CLOUD SAVE CREATED','YOUR PROGRESS IS NOW ON YOUR ACCOUNT');
    }
  }catch(e){console.warn('Cloud load failed',e);csStatus('CLOUD SAVE ERROR: '+(e.message||'failed')+' (run the SQL setup)',true)}
}
async function csPush(){
  const id=sbCurrentUser()?.id;if(!csReady||!id)return;
  await sbRequest(`${CS_TABLE}?on_conflict=user_id`,{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:id,save:lastSavedRaw||JSON.stringify(snapshot()),updated_at:new Date().toISOString()})});
  csStatus('CLOUD SAVE: SYNCED '+new Date().toLocaleTimeString());
}
function csSchedule(){
  if(!csReady||!sbCurrentUser())return;
  if(csTimer)return; // already scheduled: keep the 4s cloud-save throttle
  csTimer=setTimeout(()=>{
    csTimer=null;
    csPush().catch(e=>csStatus('CLOUD SAVE ERROR: '+(e.message||'failed'),true));
  },4000);
}
const _saveGameCloud=saveGame;
saveGame=function(){const r=_saveGameCloud();csSchedule();return r};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&csReady&&sbCurrentUser()){if(csTimer){clearTimeout(csTimer);csTimer=null}csPush().catch(()=>{})}});
console.log('CLOUD SAVE READY — sign in and your whole account progress loads.');

