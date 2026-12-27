'use strict';
// 仅处理当前游戏入口。媒体按内容指纹由页面读写，其他页面不受影响。
const root=self.registration.scope,entry='duel-entry-v1:'+root;
let sequence=0,lastSaved=0;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

// 拒绝重定向、局部响应、网关错误页及中途截断的 HTML，不能用它们覆盖可玩的入口。
async function intact(response){
 if(response?.status!==200||response.redirected||!response.headers.get('Content-Type')?.includes('text/html'))return false;
 const text=await response.clone().text();
 return text.includes('id="pourScene"')&&text.includes('window.SGNetwork=banquetNetwork(')&&
   text.slice(-512).includes('<!--duel-ready-->')&&/<\/body>\s*<\/html>\s*$/i.test(text);
}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 url.search='';url.hash='';
 if(req.method!=='GET'||req.mode!=='navigate'||(url.href!==root&&url.href!==root+'index.html'))return;
 const id=++sequence,cache=caches.open(entry).catch(()=>null);
 const saved=cache.then(c=>c?.match(root)).then(async r=>await intact(r)?r:null).catch(()=>null);
 // 在返回原始响应前复制流。校验和缓存写入都不阻塞无缓存时的首屏绘制。
 const network=fetch(req).then(response=>({response,copy:response.clone()})).catch(()=>null);
 const checked=network.then(async result=>await intact(result?.copy)?result:null).catch(()=>null);
 event.waitUntil(checked.then(async result=>{
   const store=await cache;
   if(!store||!result||id<lastSaved)return;
   lastSaved=id;
   await store.put(root,result.copy);
 }).catch(()=>{}));
 event.respondWith((async()=>{
   let timer;
   const deadline=new Promise(done=>{timer=setTimeout(done,800)});
   try{
     const previous=await saved;
     if(!previous)return (await network)?.response||Response.error();
     // 响应头很快、正文很慢时也先回到上次的酒桌。新入口下载完整后才供下次访问。
     const fresh=await Promise.race([checked,deadline]);
     return fresh?.response||previous;
   }finally{clearTimeout(timer)}
 })());
});
