/* Animes Z - funcionar sem internet.
   Páginas, scripts e dados: tenta a internet primeiro (assim o site continua atualizando) e usa a cópia salva se não houver.
   Imagens e fontes: usa a cópia salva. O login e a sincronização (Supabase) nunca são guardados. */
const BASE="az-v1",EXT="az-ext-v1",MAX_EXT=60;
const INICIO=["./","manifest.webmanifest","css/style.css","dados/dados.js","dados/hdmap.js",
  ..."admin script genres importar capas hd privacidade config auth".split(" ").map(n=>"js/"+n+".js"),"js/offline.js",
  "icones/favicon.png","icones/icone-192.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.3/dist/umd/supabase.js"];
const chave=u=>u.origin===location.origin?u.origin+u.pathname.replace(/index\.html$/,""):u.href;

self.addEventListener("install",e=>{self.skipWaiting();
  e.waitUntil(caches.open(BASE).then(c=>Promise.all(INICIO.map(async r=>{
    const u=new URL(r,location.href),res=await fetch(u,{cache:"no-cache",mode:"cors"}).catch(()=>null);
    if(res&&res.ok)await c.put(chave(u),res)}))))});

self.addEventListener("activate",e=>e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>k.startsWith("az-")&&k!==BASE&&k!==EXT).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())));

async function redePrimeiro(req,u){
  const c=await caches.open(BASE);
  try{const res=await fetch(req);if(res.ok)c.put(chave(u),res.clone());return res}
  catch(err){const s=await c.match(chave(u));if(s)return s;throw err}
}
async function salvoPrimeiro(req,u,e){
  const proprio=u.origin===location.origin,c=await caches.open(proprio?BASE:EXT),s=await c.match(chave(u));
  const busca=()=>fetch(req).then(async res=>{
    if(res.ok||res.type==="opaque"){await c.put(chave(u),res.clone());
      if(!proprio){const ks=await c.keys();for(const k of ks.slice(0,Math.max(0,ks.length-MAX_EXT)))await c.delete(k)}}
    return res});
  if(!s)return busca();
  if(proprio)e.waitUntil(busca().catch(()=>{}));
  return s;
}
self.addEventListener("fetch",e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=="GET"||!/^https?:$/.test(u.protocol)||u.hostname.endsWith("supabase.co"))return;
  if(req.destination==="image"||req.destination==="font")e.respondWith(salvoPrimeiro(req,u,e));
  else if(u.origin===location.origin||u.hostname==="cdn.jsdelivr.net"||u.hostname==="fonts.googleapis.com")e.respondWith(redePrimeiro(req,u));
});

// só no aplicativo: baixa todas as capas e os banners do carrossel para aparecerem sem internet
self.addEventListener("message",e=>{if(e.data!=="baixar-capas")return;
  e.waitUntil((async()=>{
    const c=await caches.open(BASE),lista=[];
    for(const [arq,re] of [["dados/dados.js",/\d+\.webp/g],["dados/hdmap.js",/banners\/\d+\.webp/g]]){
      const d=await c.match(new URL(arq,location.href).href);if(!d)continue;
      for(const n of new Set((await d.text()).match(re)||[]))lista.push(n.includes("/")?n:"capas/"+n)}
    for(let i=0;i<lista.length;i+=8)await Promise.all(lista.slice(i,i+8).map(async n=>{
      const url=new URL(n,location.href).href;
      if(!await c.match(url)){const r=await fetch(url).catch(()=>null);if(r&&r.ok)await c.put(url,r)}}));
  })())});
