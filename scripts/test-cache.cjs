'use strict';
// 本机临时站，子路径模拟 Pages。查看真实 Cache Storage，断网时让浏览器自己导航。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const site=process.env.GAME_SITE||path.resolve(__dirname,'../docs'),prefix='/guanyu-duel/';
const files=['art','lines','music'].flatMap(dir=>fs.readdirSync(path.join(site,dir))
 .filter(n=>/^[a-zA-Z0-9]+\.[a-f0-9]{16}\.(mp3|webp)$/.test(n)).map(n=>dir+'/'+n));
const targets=files.filter(f=>!/^music\/(theme|remix)96\./.test(f)).sort();
const delivered=[],errors=[];
let delay=false,disconnected=false,finishCold,holdTheme=false,finishTheme;
const server=http.createServer((req,res)=>{
 if(disconnected){req.socket.destroy();return}
 const {pathname:name,search}=new URL(req.url,'http://localhost');
 const slow=search==='?slow=1';
 const file=name.slice(prefix.length)||'index.html';
 if(!name.startsWith(prefix)||!['index.html','sw.js',...files].includes(file)){res.writeHead(404).end();return}
 delivered.push(file);
 const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.webp':'image/webp','.mp3':'audio/mpeg'};
 const serve=()=>{
   if(res.destroyed)return;
   if(slow)res.setHeader('X-Cache-Test','new');
   if(search==='?body=1')res.setHeader('X-Cache-Test','slow-body');
   if(search==='?cut=1')res.setHeader('X-Cache-Test','truncated');
   res.writeHead(200,{'Content-Type':type[path.extname(file)],'Cache-Control':file==='index.html'?'max-age=600':'no-store'});
   const bytes=fs.readFileSync(path.join(site,file));
   if(holdTheme&&file.startsWith('music/theme128.')){
     holdTheme=false;
     let sent=Math.ceil(bytes.length/2);
     res.write(bytes.subarray(0,sent));
     // 保留一个未完成的配乐请求。较慢的 WebKit 在批量写缓存期间也不应触发停滞超时。
     const timer=setInterval(()=>{
       res.write(bytes.subarray(sent,sent+16384));sent+=16384;
     },4000);
     res.on('close',()=>clearInterval(timer));
     finishTheme=()=>{clearInterval(timer);if(!res.destroyed)res.end(bytes.subarray(sent))};
     return;
   }
   if(search==='?cut=1'){res.end(bytes.subarray(0,32768));return}
   if(search==='?body=1'||search==='?cold=1'){
     res.write(bytes.subarray(0,32768));
     const complete=()=>res.end(bytes.subarray(32768));
     if(search==='?cold=1')finishCold=complete;
     else setTimeout(complete,2200);
   }else res.end(bytes);
 };
 if(slow)setTimeout(serve,2200);
 else if(delay&&files.includes(file))setTimeout(serve,480);
 else serve();
});
async function run(){
 assert(fs.existsSync(path.join(site,'sw.js')),'请先生成含缓存功能的在线版');
 await new Promise((ok,bad)=>server.once('error',bad).listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port+prefix;
 const browser=await pw[process.env.TEST_BROWSER||'chromium'].launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
   const ctx=await browser.newContext({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:375,height:667}});
   // WebKit 的 setOffline 会在 SW 接手前直接取消导航，改为让服务器切断连接。
   const offline=async value=>{
     if(process.env.TEST_BROWSER==='webkit')disconnected=value;
     else await ctx.setOffline(value);
   };
   const page=await ctx.newPage();
   page.setDefaultTimeout(18000);
   page.on('pageerror',err=>errors.push(err.message));
   const navigate=async route=>{
     const res=page.url()===url+route?await page.reload():await page.goto(url+route);
     assert(res.ok());await page.waitForSelector('#cachePanel');
     await page.waitForFunction(()=>window.SGAUDIO?.theme&&document.getElementById('netState')?.textContent.includes('就绪')&&!document.getElementById('sound').hasAttribute('data-loading'));
   };
   const snapshot=()=>page.evaluate(async root=>{
     const cache=await caches.open('duel-media-v1:'+root);
     return (await cache.keys()).map(r=>r.url.slice(root.length)).sort();
   },url);
   const archive=()=>page.evaluate(()=>localStorage.getItem('duel.v5.campaign'));
   const waitForCache=async predicate=>{
     const until=Date.now()+10000;
     while(!await page.evaluate(predicate,url)){
       assert(Date.now()<until,'缓存状态超时 '+predicate);
       await new Promise(done=>setTimeout(done,40));
     }
   };
   const hit=id=>page.locator('#'+id).tap();
   await navigate('#sound');
   await waitForCache(async root=>!!navigator.serviceWorker.controller&&!!await caches.match(root));
   await waitForCache(async root=>(await(await caches.open('duel-media-v1:'+root)).keys()).some(req=>req.url.includes('/music/')));
   const initial=await snapshot(),save=await archive();assert(save);
   assert(initial.length>1&&initial.length<40);assert(!initial.some(s=>s.includes('remix')));
   assert(initial.some(s=>s.includes('theme128.')));
   const entries=delivered.filter(f=>f==='index.html').length;
   // WebKit 的导航响应并不总能被后续 force-cache 请求复用，此时多一份离线入口。
   assert(entries>=1&&entries<=(process.env.TEST_BROWSER==='webkit'?2:1));
   console.log('首次访问仅保存本轮素材及普通配乐，共',initial.length,'项，首页传输',entries,'次。');
   const network=()=>delivered.filter(f=>files.includes(f)).length;
   const count=network();
   await navigate('#sound');assert.equal(network(),count);
   const late=await page.goto(url+'?slow=1#sound');
   assert(late.ok());assert.equal(late.headers()['x-cache-test'],undefined);
   await waitForCache(async root=>(await caches.match(root))?.headers.get('X-Cache-Test')==='new');
   console.log('入口延迟 2.2 秒时先返回本地页面，新响应完成后后台缓存更新成功。');
   const start=Date.now(),slowBody=await page.goto(url+'?body=1#sound',{waitUntil:'commit'});
   assert.equal(slowBody.headers()['x-cache-test'],'new');
   console.log('响应头立即返回、正文延迟 2.2 秒时，取本地入口用时',Date.now()-start,'ms。');
   await waitForCache(async root=>(await caches.match(root))?.headers.get('X-Cache-Test')==='slow-body');
   const broken=await page.goto(url+'?cut=1#sound');
   assert.equal(broken.headers()['x-cache-test'],'slow-body');
   assert.equal(await page.evaluate(async root=>(await caches.match(root)).headers.get('X-Cache-Test'),url),'slow-body');
   console.log('慢正文已在后台更新，后续 HTTP 200 截断响应未覆盖完好的入口。');
   await offline(true);await navigate('index.html#sound');
   assert.deepEqual(await snapshot(),initial);assert.equal(await archive(),save);
   assert.equal(await page.locator('#netError').isVisible(),false);
   console.log('联网重载零素材请求，断网后从 index.html 重新打开，配乐和存档正常。');
   await offline(false);delay=true;
   await hit('cacheAll');await page.getByRole('button',{name:'停止缓存'}).waitFor();
   await hit('cacheAll');await page.getByText(/已停止/).waitFor();delay=false;
   assert((await snapshot()).length<targets.length);
   await hit('cacheAll');await page.waitForFunction(()=>document.getElementById('cacheNote')?.textContent.includes('离线'));
   assert.deepEqual(await snapshot(),targets);
   const total=targets.reduce((sum,f)=>sum+fs.statSync(path.join(site,f)).size,0);
   assert.equal(await page.innerText('#cacheSize'),(total/1e6).toFixed(2)+' MB');
   console.log('中止后可补齐，核对完整清单',targets.length,'项，合计',total,'字节。');
   await offline(true);
   await page.goto(url+'#SG006');
   await page.waitForFunction(()=>!!window.SGSTILLS?.SG006&&window.SGVOICES?.rice?.audio&&window.SGAUDIO?.theme);
   assert(await page.locator('[data-picture="SG006"]').count()>0);
   await navigate('index.html#sound');
   assert.equal(await archive(),save);
   await page.evaluate(async()=>{const other=await caches.open('unrelated-site');await other.put('/other',new Response('safe'))});
   await hit('cacheClear');await page.getByText(/已清理素材/).waitFor();
   assert.deepEqual(await snapshot(),[]);assert.equal(await archive(),save);
   assert(await page.evaluate(async root=>!!await caches.match(root)&&(await caches.match('/other')).ok,url));
   await offline(false);
   // 清空后的新页面停在首曲中途。主动缓存和按需播放只能发出一次请求。
   const offset=delivered.length;
   holdTheme=true;
   try{
     await page.goto(url+'?race=1#sound');
     await page.waitForFunction(()=>document.getElementById('netSize')?.textContent==='50%');
     await hit('cacheAll');
     await page.waitForFunction(n=>document.getElementById('cacheNote')?.textContent.includes((n-1)+' / '+n)||
       document.getElementById('cacheAll')?.textContent==='已全部缓存',targets.length,{timeout:45000});
     const withoutTheme=targets.filter(f=>!f.startsWith('music/theme128.'));
     assert.deepEqual(await snapshot(),withoutTheme);
     await hit('cacheClear');await page.getByText(/已清理素材/).waitFor();
     assert.deepEqual(await snapshot(),[]);
   }finally{finishTheme?.()}
   await page.waitForFunction(()=>!!window.SGAUDIO?.theme&&!document.getElementById('sound').hasAttribute('data-loading'));
   assert.deepEqual(delivered.slice(offset).filter(f=>files.includes(f)).sort(),targets);
   assert.deepEqual(await snapshot(),[],'清理前启动的配乐不应在响应完成后写回缓存');
   assert.equal(await archive(),save);
   console.log('首曲在途时点击缓存全部，',targets.length,'项各只请求一次，清理后迟到的配乐可播放且未写回。');
   await page.evaluate(async root=>(await caches.open('duel-entry-v1:'+root)).delete(root),url);
   try{
     await page.goto(url+'?cold=1#sound',{waitUntil:'commit',timeout:4000});
     await page.locator('#pourScene').waitFor({timeout:2500});
     assert.equal(await page.evaluate(()=>!!window.SGNetwork),false);
   }finally{finishCold?.()}
   await page.waitForSelector('#cachePanel');
   console.log('入口缓存被清除后，前 32 KB 已显示斟酒动画，无需等待正文传完。');
   assert.deepEqual(errors,[]);
   console.log('全缓存断网直入 SG006 成功。单独清理素材后，游戏存档、入口、其他站点缓存完好。');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(errors,e.stack?.slice(0,1300));process.exitCode=1}).finally(()=>server.close());
