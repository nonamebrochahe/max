
/* ===== ACCOUNT RECOVERY: change email (needs password) / change password (needs email) ===== */
(function(){
"use strict";
const gid=id=>document.getElementById(id);
const auth=gid("ol-auth");
if(!auth)return;

const style=document.createElement("style");
style.textContent=`
#ol-recovery{margin-top:14px;border-top:3px solid #111;padding-top:10px}
#ol-rec-toggle{width:100%;font:inherit;font-size:11px;padding:9px;border:2px solid #111;background:#fff;color:#111;cursor:pointer}
#ol-rec-toggle:hover{background:#111;color:#fff}
#ol-rec-body{display:flex;flex-direction:column;gap:10px;margin-top:10px}
.ol-rec-block{border:2px solid #111;padding:10px;display:flex;flex-direction:column;gap:6px}
.ol-rec-block h3{font-size:11px;margin:0;letter-spacing:1px}
.ol-rec-block p{font-size:10px;color:#555;margin:0;line-height:1.4}
.ol-rec-block input{font:inherit;font-size:12px;padding:8px;border:2px solid #111;background:#fff;color:#111;min-width:0;width:100%}
.ol-rec-block button{font:inherit;font-size:11px;padding:9px;border:2px solid #111;background:#111;color:#fff;cursor:pointer}
.ol-rec-block button:hover{background:#fff;color:#111}
.ol-rec-note{font-size:10px;color:#666;line-height:1.4;margin:0}
`;
document.head.append(style);

const wrap=document.createElement("div");
wrap.id="ol-recovery";
wrap.innerHTML=`
<button id="ol-rec-toggle" type="button">FORGOT PASSWORD / CHANGE EMAIL</button>
<div id="ol-rec-body" hidden>
  <div class="ol-rec-block">
    <h3>CHANGE PASSWORD</h3>
    <p>Needs your account email. Signed in: the new password is set. Signed out: we email you a reset link.</p>
    <input id="ol-rec-email" type="email" placeholder="ACCOUNT EMAIL" autocomplete="email">
    <input id="ol-rec-newpass" type="password" placeholder="NEW PASSWORD (min 6)" autocomplete="new-password">
    <button id="ol-rec-pass" type="button">CHANGE PASSWORD</button>
  </div>
  <div class="ol-rec-block">
    <h3>CHANGE EMAIL</h3>
    <p>Needs your username and current password. A confirmation link is sent to the new email.</p>
    <input id="ol-rec-username" type="text" placeholder="USERNAME" autocomplete="username" maxlength="20">
    <input id="ol-rec-curpass" type="password" placeholder="CURRENT PASSWORD" autocomplete="current-password">
    <input id="ol-rec-newemail" type="email" placeholder="NEW EMAIL" autocomplete="email">
    <button id="ol-rec-emailbtn" type="button">CHANGE EMAIL</button>
  </div>
  <p class="ol-rec-note">Forgot your email? Ask the admin (zazaboy) — the admin panel can look it up by username.</p>
</div>`;
const msgEl=gid("ol-message");
if(msgEl)msgEl.after(wrap);else auth.append(wrap);

function msg(t,err){try{onlineMessage(String(t||""),!!err)}catch{}}
function keyHeaders(){return {apikey:SB_KEY,Authorization:`Bearer ${SB_KEY}`,"Content-Type":"application/json"}}

async function verifyPassword(email,password){
  const r=await fetch(`${SB_URL}/auth/v1/token?grant_type=password`,{method:"POST",headers:keyHeaders(),body:JSON.stringify({email,password})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error_description||d.msg||d.message||"Wrong password.");
  return d;
}

async function changeEmail(){
  const u=sbCurrentUser();
  if(!u){msg("Sign in first to change your email.",true);return}
  const user=gid("ol-rec-username").value.trim();
  const pass=gid("ol-rec-curpass").value;
  const newEmail=gid("ol-rec-newemail").value.trim();
  if(!user||!pass||!newEmail){msg("Enter your username, current password and the new email.",true);return}
  if(user.toLowerCase()!==String(onlineUsername()||"").toLowerCase()){msg("That username does not match the signed-in account.",true);return}
  const oldEmail=(u.email||"").trim();
  if(!oldEmail){msg("No email in this session — sign out and sign in again.",true);return}
  try{
    const fresh=await verifyPassword(oldEmail,pass);
    const r=await fetch(`${SB_URL}/auth/v1/user`,{method:"PUT",headers:{apikey:SB_KEY,Authorization:`Bearer ${fresh.access_token}`,"Content-Type":"application/json"},body:JSON.stringify({email:newEmail})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.msg||d.error_description||d.message||"Could not change email.");
    msg("EMAIL CHANGE REQUESTED — check "+newEmail+" (and "+oldEmail+") for the confirmation link.");
  }catch(e){msg(e.message||"Email change failed.",true)}
}

async function changePassword(){
  const email=gid("ol-rec-email").value.trim();
  const pass=gid("ol-rec-newpass").value;
  if(!email){msg("Enter your account email first.",true);return}
  if(!pass||pass.length<6){msg("New password must be at least 6 characters.",true);return}
  const u=sbCurrentUser();
  if(u){
    if((u.email||"").toLowerCase()!==email.toLowerCase()){msg("That is not the signed-in account email.",true);return}
    try{
      await sbRequest("/auth/v1/user",{method:"PUT",body:JSON.stringify({password:pass})});
      msg("PASSWORD CHANGED.");
    }catch(e){msg(e.message||"Could not change password.",true)}
  }else{
    try{
      await sbRequest("/auth/v1/recover",{method:"POST",headers:{Authorization:`Bearer ${SB_KEY}`},body:JSON.stringify({email})});
      msg("RESET LINK SENT TO "+email+" — open it to set a new password.");
    }catch(e){msg(e.message||"Could not send reset link.",true)}
  }
}

gid("ol-rec-toggle").addEventListener("click",()=>{
  const body=gid("ol-rec-body");
  body.hidden=!body.hidden;
  gid("ol-rec-toggle").textContent=body.hidden?"FORGOT PASSWORD / CHANGE EMAIL":"HIDE ACCOUNT RECOVERY";
});
gid("ol-rec-emailbtn").addEventListener("click",changeEmail);
gid("ol-rec-pass").addEventListener("click",changePassword);
})();
