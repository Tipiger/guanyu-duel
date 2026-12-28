'use strict';
// 模拟 Pages 子目录，首访只用玩家能看到的按钮操作。半途停下 HTTP 响应，检查两个模式的后台下载。
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {TEST_BROWSER='chromium',CHROME_PATH,GAME_SITE,DUMP_TO}=process.env;
const site=GAME_SITE||path.resolve(__dirname,'../docs'),prefix='/guanyu-duel/';
const files=['art','lines','music'].flatMap(dir=>fs.readdirSync(path.join(site,dir))
 .filter(f=>/^[a-zA-Z0-9]+\.[a-f0-9]{16}\.(mp3|webp)$/.test(f)).map(f=>dir+'/'+f));
const assets=new Set(files),expected=files.filter(f=>!/^music\/\w+96\./.test(f)).sort();
const history=[],errors=[],held=new Set();
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mp3':'audio/mpeg','.webp':'image/webp'};
let allowance=12,holdMusic=true,failTheme=false;
function advance(n){
 allowance+=n;
 for(const item of held){
   if(item.song?holdMusic:!allowance)continue;
   if(!item.song)allowance--;
   held.delete(item);item.finish();
 }
}
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const file=pathname.slice(prefix.length)||'index.html';
 if(!pathname.startsWith(prefix)||!['index.html','sw.js'].includes(file)&&!assets.has(file))return res.writeHead(404).end();
 if(failTheme&&file.startsWith('music/theme128.'))return res.writeHead(503).end();
 const data=fs.readFileSync(path.join(site,file));
 res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':data.length,'Cache-Control':file==='index.html'?'max-age=600':'no-store'});
 if(!assets.has(file))return res.end(data);
 history.push(file);
 const song=file.startsWith('music/');
 if(song?!holdMusic:allowance>0){if(!song)allowance--;return res.end(data)}
 const cut=Math.ceil(data.length/2);
 res.write(data.subarray(0,cut));
 const item={song,finish:()=>{if(!res.destroyed)res.end(data.subarray(cut))}};
 held.add(item);
 res.once('close',()=>held.delete(item));
});
const requested=prefix=>history.some(f=>f.startsWith(prefix));
async function until(predicate,reason,ms=15000){
 const end=Date.now()+ms;
 while(!await predicate()){
   assert(Date.now()<end,reason);
   await new Promise(resolve=>setTimeout(resolve,50));
 }
}
async function check(browser){
 const url='http://127.0.0.1:'+server.address().port+prefix;
 const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:375,height:667},reducedMotion:'reduce'});
 const p=await ctx.newPage();
 p.setDefaultTimeout(10000);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(url))errors.push(req.url())});
 await p.addInitScript(()=>{
   // 重载后即使进度窗只闪一帧也能捕捉。只监听 DOM，不改游戏状态。
   window.assetOpenCount=0;
   new MutationObserver(events=>{
     for(const event of events)if(event.target.id==='assetDialog'&&event.oldValue===null)window.assetOpenCount++;
   }).observe(document,{subtree:true,attributes:true,attributeFilter:['open'],attributeOldValue:true});
 });
 const tap=selector=>p.locator(selector).tap();
 const click=a=>tap('[data-a="'+a+'"]:visible');
 const save=()=>p.evaluate(()=>localStorage.getItem('duel.v5.campaign'));
 const cache=()=>p.evaluate(async root=>{
   const store=await caches.open('duel-media-v1:'+root);
   return (await store.keys()).map(k=>k.url.slice(root.length)).sort();
 },url);
 const snap=async label=>{
   if(!DUMP_TO)return;
   fs.mkdirSync(DUMP_TO,{recursive:true});
   await p.screenshot({path:path.join(DUMP_TO,TEST_BROWSER+'-'+label+'.png')});
 };
 const read=async mode=>{
   await p.locator('#assetDialog[open][data-mode="'+mode+'"]').waitFor();
   const status=await p.evaluate(()=>{
     const text=id=>document.getElementById(id).textContent.trim(),d=document.getElementById('assetDialog');
     return {percent:text('assetPercent'),bytes:text('assetBytes'),toggle:text('assetToggle'),
       fits:d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1};
   });
   assert.match(status.percent,/^\d+(\.\d+)?\s*%$/);assert.match(status.bytes,/\d/);assert(status.fits,'下载进度窗不应横向溢出');
   const n=parseFloat(status.percent);assert(n>=0&&n<=100);
   return {...status,n};
 };
 const minimize=async()=>{
   await tap('#assetMinimize');await p.locator('#assetDialog[open]').waitFor({state:'detached'});
 };
 const choose=async()=>{
   await tap('#briefing[open]');await click('cup0');
   await p.waitForSelector('body[data-mode=plan]:not(.busy),body[data-mode=aim]:not(.busy)');
 };
 const progress=async mode=>{
   await click('menu');
   const info=p.locator('#assetMenu [data-pack="'+mode+'"]');
   await info.waitFor();await until(async()=>/%|已完成/.test(await info.innerText()),'菜单必须直接显示进度');
   await tap('#assetMenu');return read(mode);
 };
 try{
   await p.addInitScript(()=>localStorage.getItem('duel.v4.seen')||localStorage.setItem('duel.v4.seen','{"SG168":1}')); // 老玩家直接入席
   await p.goto(url);
   await p.waitForSelector('#assetDialog[open][data-mode=normal]');
   await until(async()=>requested('music/theme128.')&&(await cache()).length>=10,'普通包应自动下载首轮以外的素材');
   // CacheStorage 写入后，下载面板在下一帧绘制。等页面也显示已下载，仍须通过百分比和字节数断言。
   await p.waitForFunction(()=>parseInt(document.getElementById('assetCount').textContent,10)>=10);
   const initial=await save();assert(initial);
   const normal=await read('normal');
   assert(normal.n>0&&normal.n<100);assert.match(normal.toggle,/暂停/);
   await snap('普通下载');
   await tap('#assetEndless');const future=await read('endless');
   assert(future.n<100);assert(!requested('music/remix'),'仅查看无尽进度不应预取无尽配乐');
   await tap('#assetNormal');await read('normal');await tap('#assetToggle');
   await p.waitForFunction(()=>/继续|恢复/.test(document.getElementById('assetToggle').textContent));
   await tap('#assetToggle');await p.waitForFunction(()=>/暂停/.test(document.getElementById('assetToggle').textContent));
   assert.equal(await save(),initial);
   await minimize();
   const before=(await cache()).length;
   advance(22);
   await choose();
   const played=await save();assert.notEqual(played,initial);
   await until(async()=>(await cache()).length>=before+12,'收起后普通包下载应继续推进');
   const again=await progress('normal');
   assert(again.n>normal.n&&again.n<100,'菜单应显示同一普通包的实时进度');
   assert.notEqual(again.bytes,normal.bytes);
   assert.equal(await save(),played);
   console.log('普通包自动下载、暂停、继续及收起后出牌，菜单重开',normal.percent,'→',again.percent);
   await minimize();await click('menu');await click('endless');
   assert(!requested('music/remix'),'确认进入无尽前不应加载无尽配乐');
   await click('confirmEndless');
   await p.waitForSelector('body[data-campaign=endless]');
   const endless=await read('endless');assert(endless.n<100);
   await snap('无尽下载');
   const endlessStart=await save();assert(JSON.parse(endlessStart).progress.state.endless);
   await minimize();advance(14);await choose();
   const endlessPlayed=await save();assert.notEqual(endlessPlayed,endlessStart);
   await until(()=>requested('music/remix128.'),'进入无尽后应优先请求当前配乐');
   assert(!history.some(f=>/^music\/\w+96\./.test(f)),'标准档不应同时下载省流档');
   holdMusic=false;advance(Infinity);
   await until(async()=>!await p.locator('#assetDialog[open]').count()&&(await cache()).length>=expected.length,
     '后台下载应补全两种模式的素材',60000);
   assert.deepEqual(await cache(),expected);
   assert.equal(await save(),endlessPlayed);
   const finished=await progress('endless');assert.equal(finished.n,100);
   await tap('#assetNormal');assert.equal((await read('normal')).n,100);
   await tap('#assetEndless');assert.equal((await read('endless')).n,100);
   await snap('两种模式下载完成');
   await minimize();assert.equal(await save(),endlessPlayed);
   console.log('无尽进入及收起后出牌通过，两包并集',expected.length,'项，菜单查看均为 100%。');
   const count=history.length;
   await p.reload();
   await p.waitForSelector('body[data-campaign=endless]');
   await p.waitForFunction(()=>!!window.SGAUDIO?.remix&&!document.getElementById('sound').hasAttribute('data-loading'));
   assert.equal(await p.evaluate(()=>window.assetOpenCount),0,'完整缓存的续档不应再次弹窗');
   assert.equal(history.length,count,'完整缓存重载不应重新请求素材');
   assert.equal(await save(),endlessPlayed);
   assert.deepEqual(errors,[]);
   console.log(TEST_BROWSER,'完整缓存重载无弹窗、无素材网络请求，续档一致。');
 }catch(err){
   console.error(errors,'最近请求',history.slice(-10),await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>[d.id,d.innerText])).catch(()=>null));
   await snap('双模式下载失败').catch(()=>{});throw err;
 }finally{await ctx.close()}
}
async function recovery(browser){
 // 首曲故障时其余普通包应能下完。重试也要通知当前播放器，不能只修复磁盘缓存。
 const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:320,height:568},reducedMotion:'reduce'});
 const p=await ctx.newPage(),offset=history.length;
 p.setDefaultTimeout(30000);
 p.on('pageerror',e=>errors.push(e.message));
 allowance=0;holdMusic=false;failTheme=true;
 try{
   await p.addInitScript(()=>localStorage.getItem('duel.v4.seen')||localStorage.setItem('duel.v4.seen','{"SG168":1}')); // 老玩家直接入席
   await p.goto('http://127.0.0.1:'+server.address().port+prefix);
   await p.waitForSelector('#assetDialog[open]');
   if(TEST_BROWSER==='chromium'){
     await ctx.setOffline(true);
     await p.getByText('等待联网',{exact:true}).waitFor();
     await ctx.setOffline(false);
     await p.getByText('正在下载',{exact:true}).waitFor();
   }
   advance(Infinity);
   await p.getByRole('button',{name:'重试下载'}).waitFor();
   assert.equal(await p.innerText('#assetCount'),'174 / 175 项');
   assert(!history.slice(offset).some(file=>file.startsWith('music/remix')));
   const save=await p.evaluate(()=>localStorage.getItem('duel.v5.campaign'));
   const count=history.length;
   failTheme=false;await p.locator('#assetToggle').tap();
   await p.waitForFunction(()=>!!window.SGAUDIO.theme);
   await p.waitForSelector('#briefing[open]');
   assert.equal(history.length,count+1);
   assert.equal(await p.evaluate(()=>localStorage.getItem('duel.v5.campaign')),save);
   assert.deepEqual(errors,[]);
   console.log(TEST_BROWSER,'普通包 174 项完成后仅补失败的配乐，播放器恢复、自动收起且存档不变。');
 }finally{failTheme=false;advance(Infinity);await ctx.close()}
}
(async()=>{
 await new Promise((ok,bad)=>server.once('error',bad).listen(0,'127.0.0.1',ok));
 let browser;
 try{browser=await pw[TEST_BROWSER].launch({executablePath:CHROME_PATH||undefined});await check(browser);await recovery(browser)}
 finally{holdMusic=false;advance(Infinity);await browser?.close();server.close();server.closeAllConnections?.()}
})().catch(e=>{console.error(e);process.exitCode=1});
