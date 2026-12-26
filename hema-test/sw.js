/* Opens the app from the stored copy at once and looks for a new version in the background. Training data is not touched here. */
const CACHE="hematest-shell-2";
const SHELL=["./","config.js","manifest.webmanifest","icon-180.png","icon-192.png","fonts/anton-latin-400-normal.woff2","fonts/anton-latin-ext-400-normal.woff2","fonts/space-grotesk-latin-wght-normal.woff2","fonts/space-grotesk-latin-ext-wght-normal.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^hematest-(shell|scan)-/.test(k)&&k!==CACHE&&k!==SCAN).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
let busy=null;
// replaces the stored copy only as a whole, and never with an error or a Wi-Fi login page
function update(){
  if(!busy)busy=(async()=>{
    const c=await caches.open(CACHE),get=async u=>{const r=await fetch(u,{cache:"no-cache"});if(!r.ok||r.redirected)throw new Error(u);return r;};
    const same=async(u,r)=>{const o=await c.match(u);return !!o&&await o.text()===await r.clone().text();};
    const page=await get("./"),conf=await get("config.js");
    if(!(await page.clone().text()).includes("<title>hematogenas</title>"))return;
    if(await same("./",page)&&await same("config.js",conf))return;
    const rest=await Promise.all(SHELL.slice(2).map(async u=>[u,await get(u)]));
    await Promise.all([["./",page],["config.js",conf],...rest].map(([u,r])=>c.put(u,r)));
    for(const w of await self.clients.matchAll({type:"window"}))w.postMessage("new-version");
  })().catch(()=>{}).finally(()=>{busy=null;});
  return busy;
}
// the barcode reader (1 MB) is stored when it is used for the first time. New files there: raise the number
const SCAN="hematest-scan-1";
async function scanner(q){
  const c=await caches.open(SCAN),o=await c.match(q);if(o)return o;
  const r=await fetch(q);if(r.ok&&!r.redirected)await c.put(q,r.clone());return r;
}
self.addEventListener("message",e=>{if(e.data==="check")e.waitUntil(update());});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url),base=new URL("./",self.location).pathname;
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(base)||/^(api|_)\//.test(u.pathname.slice(base.length)))return;
  const page=e.request.mode==="navigate";
  if(u.pathname.startsWith(base+"scan/")){e.respondWith(scanner(e.request));return;}
  e.respondWith(caches.open(CACHE).then(c=>c.match(page?base:e.request)).then(r=>r||fetch(e.request)));
  if(page)e.waitUntil(new Promise(r=>setTimeout(r,1500)).then(update)); // first let the app open
});
// tap on the lock screen note: back to the app
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>l[0]?l[0].focus():self.clients.openWindow("./")));});
