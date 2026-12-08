
/* the boot overlay only disappears once every game script has run */
// AUTOSAVE: write the local save every second (cloud push is throttled to 4s).
setInterval(()=>{try{if(typeof saveGame==="function")saveGame()}catch{}},1000);
setTimeout(()=>{try{if(typeof syncFirstEditions==="function")syncFirstEditions()}catch{}},3000);
setInterval(()=>{try{if(typeof syncFirstEditions==="function")syncFirstEditions()}catch{}},30000);
setTimeout(()=>{try{if(window.bootReady)window.bootReady()}catch{}},500);
window.addEventListener("load",()=>{try{if(window.bootReady)window.bootReady()}catch{}});
