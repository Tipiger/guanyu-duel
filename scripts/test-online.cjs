'use strict';
// 通过随机端口模拟启动包分段、慢速图片和音乐、失败后恢复。隔离 SW，持久缓存由专项测试覆盖。
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {TEST_BROWSER='chromium',CHROME_PATH,DUMP_TO}=process.env;
// 暂停 HTML 响应时 document.fonts.ready 尚不会触发。页面只使用系统字体。
if(DUMP_TO)process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY='1';
const root=process.env.GAME_SITE||path.resolve(__dirname,'../docs'),base='/guanyu-duel/';
const html=fs.readFileSync(path.join(root,'index.html'));
const cut=html.indexOf('</script>',html.indexOf('SGPour.step('))+9;
const seated=html.indexOf('<script>SGNetwork.line(');
assert(cut>8&&cut<seated&&seated<html.length);
const playable=require('node:zlib').gzipSync(html.subarray(0,seated)).length;
assert(playable<200*1024,'可玩段应小于 200 KiB');
const requests=[],errors=[];
let failMusic=false;
const held=new Map();
function hold(name){let resume;const wait=new Promise(resolve=>{resume=resolve});held.set(name,wait);return ()=>{held.delete(name);resume()}}
const server=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(base))return res.writeHead(404).end();
 const file=pathname.slice(base.length)||'index.html';
 if(!/^(index\.html|(music|lines|art)\/[\w.-]+\.(mp3|webp))$/.test(file))return res.writeHead(404).end();
 requests.push(file);
 if(failMusic&&file.startsWith('music/'))return res.writeHead(503).end();
 const data=file==='index.html'?html:fs.readFileSync(path.join(root,file));
 res.writeHead(200,{'Content-Type':file==='index.html'?'text/html; charset=utf-8':file.startsWith('art/')?'image/webp':'audio/mpeg','Content-Length':data.length,'Cache-Control':'no-store'});
 const gate=[...held].find(([key])=>file.startsWith(key));
 if(!gate)return res.end(data);
 const split=file==='index.html'?cut:Math.ceil(data.length/2);
 res.write(data.subarray(0,split));await gate[1];
 if(file==='index.html'&&held.has('tail')){
   res.write(data.subarray(split,seated));await held.get('tail');
   return res.end(data.subarray(seated));
 }
 res.end(data.subarray(split));
});
const songs=()=>requests.filter(f=>f.startsWith('music/')).map(f=>f.split('/')[1].split('.')[0]);
async function check(browser){
 const url='http://127.0.0.1:'+server.address().port+base;
 const ctx=await browser.newContext({serviceWorkers:'block',hasTouch:true,isMobile:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
 const p=await ctx.newPage();
 p.setDefaultTimeout(6500);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))errors.push(r.url())});
 await p.addInitScript(()=>{
   Object.defineProperty(window,'caches',{value:undefined});
   let seed=107;const original=Math.random;
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   addEventListener('DOMContentLoaded',()=>{Math.random=original},{once:true});
   const start=AudioBufferSourceNode.prototype.start;
   window.sounds=[];
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.loop){const t=this.context.currentTime;window.elapsed=()=>this.context.currentTime-t}
     if(this.loop||this.buffer?.duration>.8)sounds.push({loop:this.loop,t:this.buffer?.duration,from:args[1]});
     return start.apply(this,args);
   };
 });
 const save=()=>p.evaluate(()=>localStorage.getItem('duel.v5.campaign'));
 const tap=a=>p.locator('[data-a="'+a+'"]:visible').first().tap();
 const snap=async n=>{if(DUMP_TO){fs.mkdirSync(DUMP_TO,{recursive:true});await p.screenshot({path:path.join(DUMP_TO,TEST_BROWSER+'-'+n+'.png')})}};
 const layout=async()=>assert(await p.evaluate(()=>[document.documentElement,document.getElementById('sheetbody')].filter(Boolean).every(n=>n.scrollWidth<=n.clientWidth+1)));
 try{
   const entry=hold('index'),tail=hold('tail'),art=hold('art/'),bgm=hold('music/');
   await p.addInitScript(()=>localStorage.getItem('duel.v4.seen')||localStorage.setItem('duel.v4.seen','{"SG168":1}')); // 老玩家直接入席
   await p.goto(url,{waitUntil:'commit'});
   await p.waitForSelector('#pourScene');
   await p.waitForFunction(()=>+document.querySelector('[role=progressbar]').getAttribute('aria-valuenow')>0);
   await layout();await snap('启动');assert.deepEqual(requests,['index.html']);entry();
   await p.locator('#briefing[open]').tap();
   assert(await p.evaluate(()=>document.readyState==='loading'&&SGVOICES.courtesy.audio&&!SGVOICES.big.audio));
   // 两幅图片保持半开，第三段台词要等首批短文件释放一个并发槽。
   await p.waitForFunction(()=>['axe','drink','table'].every(k=>SGVOICES[k].audio));
   const pending=await p.locator('[data-await-picture]').evaluateAll(list=>list.map(x=>x.dataset.awaitPicture));
   assert(pending.length>0);
   assert(requests.filter(f=>f.startsWith('art/')).every(f=>/^art\/SG0(34|36)/.test(f)));
   const voiceFiles=requests.filter(f=>f.startsWith('lines/')).map(f=>f.split('/')[1].split('.')[0]);
   assert.deepEqual(voiceFiles.sort(),['axe','drink','table']);
   const first=await save();await tap('cup0');await p.waitForSelector('body[data-mode=plan],body[data-mode=aim]');
   const progressed=await save();assert.notEqual(progressed,first);
   // WebKit 可能等 HTML 传完才发送低优先级配乐请求。首杯不依赖它。
   tail();await p.waitForFunction(()=>SGVOICES.big.audio&&!!SGVOICES.general.audio);
   await p.waitForFunction(()=>parseInt(document.querySelector('#sound').style.getPropertyValue('--music-progress'),10)===50);
   assert.deepEqual(songs(),['theme128']);
   console.log('首屏请求',requests);
   console.log('可玩段 gzip',playable,'字节，入口末段未到前已选杯并存档。');
   await tap('sound');await p.waitForFunction(()=>document.querySelector('#netSize')?.textContent==='50%');
   await layout();await snap('音质');art();
   await p.waitForFunction(()=>!document.querySelector('[data-await-picture]'));
   const rendered=await p.locator('.plate [data-picture]').evaluateAll(list=>list.map(x=>x.dataset.picture));
   for(const id of pending)assert(rendered.includes(id),id);
   assert.equal(await save(),progressed);
   bgm();await p.waitForFunction(()=>sounds.some(s=>s.loop)&&window.elapsed()>.25);
   await tap('music96');await p.waitForFunction(()=>sounds.filter(s=>s.loop).length===2);
   assert.deepEqual(songs(),['theme128','theme96']);
   assert(await p.evaluate(()=>sounds.filter(s=>s.loop)[1].from>0));
   assert.equal(await save(),progressed);
   const beforeList=requests.length;
   await tap('voices');await layout();
   assert.equal(requests.length,beforeList,'打开台词目录不应下载全部录音');
   const release=hold('lines/deny.');
   await tap('hear-deny');await p.waitForSelector('[data-a=hear-deny][aria-busy=true]');
   await tap('hear-deny');
   assert.equal(await p.getAttribute('[data-a=hear-deny]','aria-pressed'),'false');
   const count=await p.evaluate(()=>sounds.length);release();
   await p.waitForFunction(()=>!!SGVOICES.deny.audio);
   await p.waitForTimeout(180);assert.equal(await p.evaluate(()=>sounds.length),count);
   await tap('hear-deny');await p.waitForFunction(n=>sounds.length>n,count);await tap('hear-deny');
   assert.equal(requests.filter(f=>f.startsWith('lines/deny.')).length,1);
   await tap('close');await tap('menu');await tap('endless');await tap('confirmEndless');
   await p.waitForFunction(()=>sounds.some(s=>s.loop&&s.t>110));
   assert.deepEqual(songs(),['theme128','theme96','remix96']);
   await p.locator('#briefing[open]').tap();await tap('sound');
   // 以新文档的导航请求为界，排除上一页已发出但尚未到达本地服务的请求。
   await tap('mute');requests.length=0;await p.reload();
   const navigation=requests.indexOf('index.html');assert(navigation>=0);
   requests.splice(0,navigation);
   await p.locator('#briefing[open]').tap();await tap('sound');await layout();
   assert.deepEqual(songs(),[]);assert(!requests.some(x=>x.startsWith('lines/')));
   await p.waitForSelector('[data-a=music96][aria-pressed=true]');
   failMusic=true;await tap('mute');await p.waitForSelector('#netRetry:visible');
   await snap('重试');assert.deepEqual(songs(),['remix96','remix96']);
   const saved=await save();failMusic=false;await tap('retryMedia');
   await p.waitForFunction(()=>sounds.some(s=>s.loop&&s.t>110)&&document.querySelector('#netError').hidden);
   assert.equal(await save(),saved);
   // 128 档已载入一半时切回 96 档再暂停。旧响应即使到达也不能开新音轨。
   const finishTrack=hold('music/remix128.');
   await tap('music128');await p.waitForFunction(()=>document.querySelector('#netSize')?.textContent==='50%');
   await tap('music96');await tap('pauseBgm');finishTrack();
   await p.waitForFunction(()=>document.querySelector('[data-a=pauseBgm]')?.textContent==='继续');
   await p.waitForTimeout(180);
   assert.equal(await p.evaluate(()=>sounds.filter(s=>s.loop).length),1,'在途的旧音质不能覆盖暂停状态');
   assert.equal(await p.evaluate(()=>SGAUDIO.remix.byteLength),fs.statSync(path.join(root,requests.find(f=>f.startsWith('music/remix96.')))).size);
   await tap('pauseBgm');await p.waitForFunction(()=>sounds.filter(s=>s.loop).length===2);
   await layout();assert.equal(await save(),saved);
   assert.deepEqual(songs(),['remix96','remix96','remix96','remix128']);
   assert.deepEqual(errors,[]);
   console.log(TEST_BROWSER,'进入酒局、慢网出牌、补图、切码率、点播取消、无尽切曲、静音恢复、重试及取消迟到的换档通过。');
 }catch(e){
   console.error(errors,requests,await p.evaluate(()=>[document.body.dataset.mode,document.querySelector('#netPanel')?.innerText,window.sounds]).catch(()=>null));
   await snap('失败').catch(()=>{});throw e;
 }finally{await ctx.close()}
}
(async()=>{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 let browser;
 try{browser=await pw[TEST_BROWSER].launch({executablePath:CHROME_PATH||undefined});await check(browser)}
 finally{await browser?.close();server.close();server.closeAllConnections?.()}
})().catch(e=>{console.error(e);process.exitCode=1});
