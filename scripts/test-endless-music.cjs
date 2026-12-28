'use strict';
// 从全新浏览器通过两局，再连续击倒两次。只控制随机种子，不写入存档。
// 加 --full 后按原速越过回跳点，对照分析器的实际 PCM 与引子、循环段各自的波形。
// 加 --extras 后另测本机换曲与恢复，最后将原生音频定位到尾部验证回跳。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{pathByStage,draftActions}=require('./test-browser.cjs');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {GAME_FILE,GAME_URL,CHROME_PATH,TEST_BROWSER='chromium',DUMP_TO}=process.env;
const file=GAME_FILE||path.resolve(__dirname,GAME_URL?'../docs/index.html':'../docs/offline.html');
const start=1006942/44100,end=5038942/44100,full=process.argv.includes('--full');
const near=(a,b,d=.001)=>assert(Math.abs(a-b)<d,a+' vs '+b);
// 本地单个 HTTP 响应分四次写出，分别停在入席、原曲、Remix 和完整素材库。
async function slowPage(){
 const html=fs.readFileSync(file),marker='<script>window.SGReceive(';
 const cuts=[0];
 for(let i=0;i<3;i++){
   cuts.push(html.indexOf(marker,cuts.at(-1)+1));
   assert(cuts.at(-1)>0);
 }
 cuts.push(html.length);
 const head=html.subarray(0,cuts[1]),size=require('node:zlib').gzipSync(head).length;
 assert(size<256*1024);
 let send;
 const server=require('node:http').createServer((req,res)=>{
   if(req.url!=='/'){res.writeHead(404).end();return}
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
   res.write(head);
   let index=1;
   send=()=>{
     const part=html.subarray(cuts[index],cuts[++index]);
     if(index===4)res.end(part);else res.write(part);
   };
 });
 await new Promise((resolve,reject)=>server.on('error',reject).listen(0,'127.0.0.1',resolve));
 console.log('首批字节',head.length,'gzip',size);
 return {url:'http://127.0.0.1:'+server.address().port+'/',next:()=>send(),close:()=>server.close()};
}
async function check(browser,feed){
 const url=feed?.url||GAME_URL||pathToFileURL(file).href;
 // 原速验收耗时约两分钟。对照启动时的构建，避免中途重新打包改变本次参照。
 const expected=GAME_URL||feed?fs.readFileSync(file,'utf8'):null;
 const ctx=await browser.newContext({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:375,height:667}});
 const page=await ctx.newPage(),errors=[];
 if(!GAME_URL&&!feed)await page.route(/^https?:/,r=>r.abort());
 page.setDefaultTimeout(12500);
 if(GAME_URL)page.setDefaultNavigationTimeout(600000);
 if(process.argv.includes('--low'))await page.addInitScript(()=>localStorage.setItem('duel.bgm.kbps','96'));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)errors.push(r.url().slice(0,150))});
 await page.addInitScript(({rate,full})=>{
   // 引擎入席时捕获随机序列。之后拟音合成用浏览器自己的随机数，避免推动牌序。
   let seed=107;
   const rand=Math.random;
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   window.restoreRandom=()=>{Math.random=rand};
   document.addEventListener('DOMContentLoaded',window.restoreRandom,{once:true});
   if(rate)window.AudioContext=class extends window.AudioContext{constructor(){super({sampleRate:rate})}};
   const history=window.beds=[],nodes=new WeakMap(),proto=AudioBufferSourceNode.prototype;
   const {start,stop,disconnect}=proto;
   // WebKit 立即断开输出时不一定派发 ended，分别检查停止请求、断连和渐隐结束。
   proto.stop=function(...args){
     const res=stop.apply(this,args),row=nodes.get(this);
     if(row)row.stopAt=args[0]||0;
     return res;
   };
   proto.disconnect=function(...args){
     const res=disconnect.apply(this,args),row=nodes.get(this);
     if(row&&!args.length)row.disconnected=true;
     return res;
   };
   AudioBufferSourceNode.prototype.start=function(when=0,from=0,...args){
     const res=start.call(this,when,from,...args);
     if(!this.loop)return res;
     const node=this,b=node.buffer,rate=b.sampleRate;
     const row={from,lo:node.loopStart,hi:node.loopEnd,rate,channels:b.numberOfChannels,stopped:false,samples:0,min:0};
     history.push(row);nodes.set(node,row);node.addEventListener('ended',()=>row.stopped=true);
     if(!full||row.hi<110||history.length!==2)return res;
     const analyser=node.context.createAnalyser();analyser.fftSize=4096;node.connect(analyser);
     const pcm=new Float32Array(analyser.fftSize),L=b.getChannelData(0),R=b.getChannelData(1);
     function correlation(seconds){
       let best=0;
       const center=Math.round(seconds*rate)-pcm.length;
       for(let lag=-4096;lag<=4096;lag++){
         let a=1e-14,c=1e-14,d=0;
         for(let j=16;j<pcm.length-16;j+=19){
           const x=pcm[j],y=L[center+lag+j]+R[center+lag+j];
           a+=x*x;c+=y*y;d+=x*y;
         }
         best=Math.max(best,d/Math.sqrt(a*c));
       }
       return +best.toFixed(4);
     }
     const timer=setInterval(()=>{
       const t=node.context.currentTime-when+from;
       if(row.stopped||t>row.hi+3){clearInterval(timer);return}
       if(t>3&&t<row.hi-2)return;
       analyser.getFloatTimeDomainData(pcm);
       if(Math.abs(t-row.hi)<1.8){
         let energy=0;for(const x of pcm)energy+=x*x;
         row.min=Math.min(row.min,10*Math.log10(energy/pcm.length+1e-14));row.samples++;
       }
       const time=t>row.hi?t-row.hi:t,key=t>row.hi?'wrapped':'intro';
       if(time>.9&&time<3&&!row[key])row[key]=[correlation(time),correlation(time+row.lo)];
     },47);
     return res;
   };
 },{full,rate:process.argv.includes('--48k')?48000:0});
 const press=async name=>{
   await page.evaluate(name=>{
     const downloads=document.getElementById('assetDialog');
     if(downloads?.open)document.getElementById('assetMinimize').click();
     const rule=document.getElementById('briefing');if(rule.open)rule.click();
     const btn=[...document.querySelectorAll('[data-a="'+name+'"]:not(:disabled)')].find(n=>n.getClientRects().length&&!n.closest('dialog:not([open])'));
     if(!btn)throw Error([name,document.body.dataset.mode,document.getElementById('task').textContent].join(' '));
     btn.click();
   },name);
   await page.waitForFunction(()=>!document.body.classList.contains('busy'));
 };
 const beds=()=>page.evaluate(()=>window.beds);
 const wait=async n=>{await page.waitForFunction(n=>beds.length>=n,n,{timeout:GAME_URL?360000:12500});const a=await beds();assert.equal(a.length,n);return a.at(-1)};
 const snap=async name=>{if(DUMP_TO){fs.mkdirSync(DUMP_TO,{recursive:true});await page.screenshot({path:path.join(DUMP_TO,TEST_BROWSER+'-'+name+'.png')})}};
 const intro=async()=>{const n=await wait(1);near(n.lo,1.9);near(n.hi,80,.15);assert.equal(n.from,0)};
 const remix=r=>{near(r.lo,start);near(r.hi,end);near(r.hi-r.lo,4032000/44100);assert.equal(r.channels,2)};
 try{
   const options=feed||GAME_URL?{waitUntil:'commit'}:{};
   await page.addInitScript(()=>localStorage.getItem('duel.v4.seen')||localStorage.setItem('duel.v4.seen','{"SG168":1}')); // 老玩家直接入席
   const response=await page.goto(url,options);
   if(GAME_URL)assert(response.ok());
   const enter=async()=>{
     if(GAME_URL){
       await page.waitForSelector('#assetDialog[open],#briefing[open]',{timeout:90000});
       await page.evaluate(()=>document.querySelector('#assetDialog[open] #assetMinimize')?.click());
     }
     const first=page.locator('#briefing[open]');
     await first.waitFor({timeout:GAME_URL?90000:12500});
     await page.evaluate(()=>restoreRandom());
     console.log('首轮已可操作',await page.evaluate(()=>Math.round(performance.now())),'ms');
     await first.tap();
   };
   await enter();
   if(feed){
     const save=()=>page.evaluate(()=>localStorage.getItem('duel.v5.campaign'));
     const start=await save();
     assert(await page.evaluate(()=>SGLOADING&&SGVOICES.courtesy.audio&&SGVOICES.big.audio&&!SGAUDIO.theme));
     await press('cup0');
     const after=await save();assert.notEqual(after,start);
     await press('sound');await press('pauseBgm');
     assert(await page.isDisabled('[data-a=preview-theme]'));
     feed.next();await page.waitForFunction(()=>!!SGAUDIO.theme);
     assert.deepEqual(await beds(),[]);
     await press('pauseBgm');await intro();
     feed.next();await page.waitForFunction(()=>!!SGAUDIO.remix);
     assert.equal((await beds()).length,1);
     await press('voices');assert(await page.locator('.voicePlay:disabled').count()>0);
     const art=await page.locator('[data-await-picture]').evaluateAll(list=>list.map(n=>n.dataset.awaitPicture));
     assert(art.length>0);
     feed.next();await page.waitForLoadState();
     assert.equal(await page.locator('.voicePlay:disabled,[data-await-picture],#loadingNote').count(),0);
     assert.deepEqual(await page.locator('.plate svg[data-picture]').evaluateAll(list=>list.map(n=>n.dataset.picture)),art);
     assert.equal(await save(),after);await press('close');
     console.log('素材未到先选杯、暂停等待、只播普通、台词与插图补齐、存档不变通过。');
   }
   await intro();
   await press('sound');assert.match(await page.innerText('.audioBox:first-of-type'),/赵季平/);await press('close');
   for(const [i,actions] of pathByStage.entries()){
     if(i===2){
       const r=await wait(2);remix(r);assert.equal(r.from,0);
       await page.waitForFunction(()=>beds[0].stopped);
       await press('sound');
       const label=await page.locator('.audioBox').first().innerText();
       assert.match(label,/换大盏 Remix/);assert.match(label,/无说唱/);
       assert(await page.evaluate(()=>document.getElementById('sheetbody').scrollWidth<=document.getElementById('sheetbody').clientWidth+1));
       await snap('无尽音乐');await press('close');
       console.log('进入无尽，普通曲已停，Remix 首次播放',r);
     }
     for(const a of actions.split(' ').slice(feed&&i===0?1:0))await press(a);
     assert.deepEqual(errors,[]);
     assert.equal(await page.getAttribute('body','data-result'),i===4?'loss':'win');
     assert.equal((await beds()).length,i<2?1:2);
     if(draftActions[i])await press(draftActions[i]);
     await press(i===4?'endless':'advance');
   }
   assert.equal((await beds()).length,2);
   console.log('普通两局、切入无尽、两次击倒及再战无尽均未多开音轨。');
   await press('sound');
   if(full){
     await page.waitForFunction(()=>beds[1].wrapped&&beds[1].samples>22,null,{timeout:136000});
     const r=(await beds())[1];console.log('原速回跳',r);
     assert(r.intro[0]>.88&&r.intro[1]<.8&&r.wrapped[1]>.88&&r.wrapped[0]<.8&&r.min> -70);
   }
   await press('pauseBgm');
   assert.equal(await page.innerText('[data-a=pauseBgm]'),'继续');
   await page.waitForFunction(()=>beds[1].stopAt===0&&beds[1].disconnected);
   await press('pauseBgm');const resumed=await wait(3);remix(resumed);
   assert(resumed.from>0);if(full)assert(resumed.from>start&&resumed.from<start+8);
   await press('close');await press('menu');await press('reset');await press('confirm');
   const normal=await wait(4);near(normal.lo,1.9);assert(normal.from>0);
   await press('menu');await press('endless');
   const back=await wait(5);remix(back);assert(back.from>=resumed.from);
   await press('sound');await press('preview-theme');const rewind=await wait(6);remix(rewind);assert.equal(rewind.from,0);
   if(GAME_URL||feed){
     await page.waitForLoadState('load',{timeout:600000});
     // 大单页可能超过浏览器调试缓存容量。直接对照页面实际执行过的脚本及内嵌素材。
     const bundle=[...expected.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\0');
     const hash=await page.evaluate(async()=>{
       const data=new TextEncoder().encode([...document.scripts].map(s=>s.textContent).join('\0'));
       return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
     });
     assert(Buffer.from(hash).equals(require('node:crypto').createHash('sha256').update(bundle).digest()));
     console.log('页面实际脚本和内嵌素材与本地发布包一致。');
   }
   await press('mute');await page.reload(options);
   await enter();await press('sound');assert.deepEqual(await beds(),[]);
   await press('mute');
   if(feed){
     feed.next();await page.waitForFunction(()=>!!SGAUDIO.theme);
     assert.deepEqual(await beds(),[]);
     feed.next();
   }
   const loaded=await wait(1);remix(loaded);assert.equal(loaded.from,0);
   if(feed){feed.next();await page.waitForLoadState()}
   await page.waitForTimeout(200);assert.equal((await beds()).length,1);
   assert.deepEqual(errors,[]);
   console.log('暂停续播、切回普通、直进无尽、从头播放、刷新读档、静音记忆通过。');
   if(process.argv.includes('--extras')&&!feed){
     const js=fs.readFileSync(path.resolve(__dirname,'../酒局/声音.js'),'utf8');
     const original=JSON.parse(js.slice(js.indexOf('{'),js.lastIndexOf('}')+1)).theme;
     await page.locator('input[data-track=remix]').setInputFiles({
       name:'本机选段.mp3',mimeType:'audio/mpeg',buffer:Buffer.from(original,'base64')
     });
     const cue=page.locator('[data-seconds=remix]');
     await cue.waitFor();near((await wait(2)).lo,0);
     await cue.fill('2.31');await cue.blur();
     await page.waitForFunction(()=>beds.at(-1).lo===2.31);
     await press('close');await press('menu');await press('reset');await press('confirm');
     await page.waitForFunction(()=>beds.at(-1).lo===1.9);
     await press('menu');await press('endless');
     await page.waitForFunction(()=>beds.at(-1).lo===2.31);
     await page.reload();await page.locator('#briefing[open]').tap();await press('sound');
     await cue.waitFor();assert.equal(await cue.inputValue(),'2.31');
     await page.waitForFunction(()=>beds.at(-1)?.lo===2.31);
     await press('clear-remix');await cue.waitFor({state:'detached'});
     await page.waitForFunction(()=>beds.at(-1).lo>22);
     remix((await beds()).at(-1));
     console.log('无尽替换与选段、普通曲保持、刷新恢复选段及重置内置曲通过。');
     await page.addInitScript(()=>{
       window.AudioContext=window.webkitAudioContext=undefined;
       const play=HTMLMediaElement.prototype.play;
       HTMLMediaElement.prototype.play=function(...args){
         if(this.src.startsWith('data:audio/mpeg')||this.src.startsWith('blob:'))window.nativeBed=this;
         return play.apply(this,args);
       };
     });
     await page.reload();await page.locator('#briefing[open]').tap();
     await page.waitForFunction(()=>window.nativeBed?.currentTime>.2);
     const native=await page.evaluate(()=>{
       const a=window.nativeBed;
       const first={loop:a.loop,time:a.currentTime,duration:a.duration};
       a.currentTime=a.duration-.6;return first;
     });
     near(native.duration,end,.2);assert(!native.loop&&native.time<start);
     await page.waitForFunction(lo=>!nativeBed.paused&&nativeBed.currentTime>=lo&&nativeBed.currentTime<lo+2,start);
     assert.deepEqual(errors,[]);console.log('无 Web Audio 时的原生音频回跳通过。');
   }
 }catch(e){
   console.error(errors,await beds().catch(()=>[]));
   if(!feed&&!GAME_URL)await snap('错误').catch(()=>{});
   throw e;
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await pw[TEST_BROWSER].launch({executablePath:CHROME_PATH||undefined});
 let feed;
 try{
   if(process.argv.includes('--stream'))feed=await slowPage();
   await check(browser,feed);
 }finally{await browser.close();feed?.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1450));process.exitCode=1});
