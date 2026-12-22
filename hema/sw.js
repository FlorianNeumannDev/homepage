/* Keeps a copy of the app so it opens without signal. Online, the newest version always wins. Training data is not touched here. */
const CACHE="hema-shell-1";
const SHELL=["./","config.js","manifest.webmanifest","icon-180.png","icon-192.png","fonts/anton-latin-400-normal.woff2","fonts/anton-latin-ext-400-normal.woff2","fonts/space-grotesk-latin-wght-normal.woff2","fonts/space-grotesk-latin-ext-wght-normal.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("hema-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url),base=new URL("./",self.location).pathname;
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(base)||/^(api|_)\//.test(u.pathname.slice(base.length)))return;
  const key=e.request.mode==="navigate"?base:e.request;
  const net=fetch(e.request,{cache:"no-cache"}).then(async r=>{if(r.ok&&!r.redirected){const c=await caches.open(CACHE);await c.put(key,r.clone());}return r;});
  e.waitUntil(net.catch(()=>{}));
  // weak signal: after 3 s take the stored copy
  e.respondWith((async()=>{
    const slow=new Promise(res=>setTimeout(res,3000)).then(()=>caches.match(key)).then(r=>r||net);
    try{return await Promise.race([net,slow]);}catch(err){const r=await caches.match(key);if(r)return r;throw err;}
  })());
});
