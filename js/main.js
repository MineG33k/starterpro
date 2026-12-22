/* ================================================================
   INIT
================================================================ */

if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('SW:',e));
}

async function init(){
  await openDB();
  profile=await dbGet('profile','profile');
  navTo('home');
}
init().catch(console.error);

