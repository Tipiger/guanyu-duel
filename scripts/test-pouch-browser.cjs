'use strict';
// 用引擎造出可重现的正式局存档。之后从启动、读档到使用锦囊，全部点实际页面。
const assert=require('node:assert/strict'),eq=assert.deepEqual,path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {save,seat,board,win,drink,select}=require('./test-pouches.cjs');
const kits=require('../酒局/锦囊.js');
const {CHROME_PATH,DUMP_TO,GAME_FILE,TEST_BROWSER='chromium'}=process.env;
const file=pathToFileURL(GAME_FILE||path.resolve(__dirname,'../docs/offline.html')).href;
const key='duel.v5.campaign';
async function run(browser){
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))});
 p.setDefaultTimeout(6000);
 await p.addInitScript(()=>{
   localStorage.setItem('duel.sound',sessionStorage.sound||'off');
   localStorage.setItem('duel.bgm.paused','yes');
   // 只记录本页原声的起止参数，确保四声按真实出牌次数截取，不改变音频。
   window.segments=[];
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
     if(args.length===3&&args[1]>0&&this.buffer?.duration>5.5)window.segments.push(args.slice(1).map(v=>Math.round(v*1000)));
     return start.apply(this,args);
   };
 });
 const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)).progress.state,key);
 const dismiss=()=>p.evaluate(()=>document.querySelector('#briefing[open]')?.click());
 const tap=async a=>{
   await dismiss();
   await p.locator('[data-a="'+a+'"]:visible').first().tap();
   await p.waitForFunction(()=>!document.body.classList.contains('busy'));
   eq(errors,[]);
 };
 const shot=async name=>{
   if(!DUMP_TO)return;
   fs.mkdirSync(DUMP_TO,{recursive:true});
   await p.screenshot({path:path.join(DUMP_TO,name+'.png')});
 };
 async function open(g,sound=false){
   if(g)await p.evaluate(([key,raw,sound])=>{
     localStorage.setItem(key,raw);sessionStorage.sound=sound?'on':'off';
   },[key,save(g),sound]);
   await p.reload();await dismiss();
   eq(errors,[]);
   if(g)eq((await state()).pouch,g.s.pouch);
 }
 async function checkLayout(name){
   const issues=await p.evaluate(()=>{
     const bad=[],d=document.documentElement;
     if(d.scrollWidth>innerWidth+1||d.scrollHeight>innerHeight+1)bad.push(['page',d.scrollWidth,d.scrollHeight]);
     const dialog=document.querySelector('#verdict[open]');
     const selector=dialog?'#verdict,.nextCaps>div,.pouchPick,.endMenu':'#pouch button,.playcard,.rule-text,.handCap,#quote,.table-title';
     for(const el of document.querySelectorAll(selector)){
       const r=el.getBoundingClientRect();if(!r.width)continue;
       if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2||r.top< -1||r.bottom>innerHeight+1)
         bad.push([el.id||el.className,el.scrollHeight-el.clientHeight,r.top,r.bottom,el.textContent.slice(0,14)]);
     }
     const fresh=document.querySelector('.newDraw .playcard');
     if(fresh&&fresh.getBoundingClientRect().top+1<document.querySelector('.table-title').getBoundingClientRect().bottom)bad.push(['新牌遮住操作提示']);
     return bad;
   });
   if(issues.length)await shot('异常-'+name);
   eq(issues,[],name+' '+JSON.stringify(issues));
 }
 await p.goto(file);
 const groups=kits.groups.map((_,i)=>kits.list.filter(x=>x.group===i));
 for(let i=0;i<Math.max(...groups.map(xs=>xs.length));i++){
   const g=win(['seal','duck','sword']);
   const ids=g.s.report.options=groups.map(xs=>xs[i%xs.length].id);
   await open(g);assert(await p.isDisabled('#verdict [data-a=advance]'));
   for(const id of ids){
     await tap('pick-'+id);
     eq((await state()).report.choice,id);
     eq(await p.getAttribute('#verdict [aria-pressed="true"]','data-kit'),id);
     if(id==='SG152')assert.match(await p.innerText('#nextGrowth'),/祖茂另加 5 点，下局共 23 点/);
   }
   await checkLayout('选计'+i);
   if(!i){
     await tap('carryInfo');assert.match(await p.innerText('#sheetbody'),/下一局/);await tap('close');
     await open();eq((await state()).report.options,ids);eq((await state()).report.choice,ids[2]);
     await tap('advance');await dismiss();await tap('pouchInfo');await tap('pouchList');
     eq(await p.locator('#sheet .pouchIntro').count(),17);
     assert.doesNotMatch(await p.innerText('#sheetbody'),/SG017/);await tap('close');
   }
 }
 console.log(TEST_BROWSER,'17 个锦囊点选、改选、留牌预览、刷新、图鉴通过');
 let g=seat('SG024',['pain','heart','wine']);await open(g);
 await checkLayout('四张加待选');await tap('tradeNew');eq((await state()).hand.length,4);
 for(const cards of [['assist','deer','sword','wine'],['deny','fork','marry','oath']]){
   board(g,{cards,ev:'host',cover:false,me:2});await open(g);
   for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(80);
     await checkLayout('四张-'+cards[0]+width);await shot('四张-'+cards[0]+width);
   }
   await p.setViewportSize({width:320,height:568});
 }
 g=seat('SG024');board(g,{cards:['seal','sword','fire','wine'],guan:17});drink(g);g=select(g,'SG050');await open(g);
 assert((await state()).trimming);await tap('trade0');await tap('tradeNew');await open();await tap('trade1');
 eq((await state()).hand.length,3);assert.match(await p.innerText('#panel'),/无需还酒/);
 g=seat('SG055',['pain','heart','wine']);await open(g);
 const pending=(await state()).pending;await tap('usePouch');assert.notDeepEqual((await state()).pending,pending);
 await open();eq(await p.locator('#pouch .pouchAction').count(),0);await tap('trade0');await tap('renew');
 eq(await p.locator('#pouch .pouchAction').count(),0);
 g=seat('SG105');board(g,{ev:'pioneer',cover:false});await open(g);await tap('usePouch');
 await p.reload();eq(await p.locator('#briefing[open]').count(),0);assert.match(await p.innerText('#edict'),/已否认/);
 await tap('cup1');eq((await state()).limit,null);eq((await state()).pouch.left,1);
 g=seat('SG070');board(g,{ev:'lastbreath',cards:['swap','eat']});await open(g);
 assert.match(await p.innerText('#pouch'),/中杯小于右杯/);await tap('hand0');assert.match(await p.innerText('#pouch'),/中杯大于右杯/);
 await tap('hand0');await tap('cup2');assert.match(await p.innerText('#pouch'),/左杯大于中杯/);
 g=seat('SG092');board(g,{cards:['fire']});await open(g);
 for(const a of ['hand0','cup2','usePouch'])await tap(a);
 await open();await tap('cancel');assert(!(await state()).pouch.used);
 await tap('usePouch');await tap('cup2');eq((await state()).forced,2);
 await tap('cup0');eq((await state()).report.gainB,14);
 console.log(TEST_BROWSER,'四张手牌、满手换局、换新牌、否认规则、军师情报、用玺取消和读档通过');
 await p.setViewportSize({width:390,height:844});
 g=seat('SG047');board(g,{cards:['seal','sword','fire']});await open(g,true);
 await tap('hand0');await tap('cancel');eq(await p.evaluate(()=>window.segments),[]);
 for(const [index,actions] of ['hand0 cup0','hand0 cup0 cup1','hand0 cup2'].entries()){
   for(const a of actions.split(' '))await tap(a);
   await p.waitForFunction(n=>window.segments.length>=n,index+1);
 }
 eq(await p.evaluate(()=>window.segments),[[50,1010],[1860,960],[3020,1020]]);
 await tap('cup0');eq((await state()).pouch.count,3);
 const h=seat('SG047');board(h,{cards:['seal']});h.s.pouch.count=3;h.s.forced=2;await open(h,true);
 await tap('hand0');await tap('cup0');await p.waitForFunction(()=>window.segments.length);
 eq(await p.evaluate(()=>window.segments),[[4120,1560]]);assert.match(await p.innerText('#pouch'),/逆贼！ 4 \/ 4/);
 await tap('cup0');eq((await state()).report.gainB,14);await tap('bill');
 assert.match(await p.innerText('#sheetbody'),/四声骂齐/);await tap('close');
 g=seat('SG085');board(g);await p.emulateMedia({reducedMotion:'no-preference'});await open(g);
 await p.locator('[data-a=cup1]').tap();
 await p.waitForSelector('#still[data-source=SG085] .pouchIcon',{timeout:12000});
 await p.locator('[data-a=hold]').tap();await shot('锦囊结算');await p.locator('[data-a=fast]').tap();
 await p.waitForSelector('body[data-mode=result]:not(.busy)');eq((await state()).report.gainA,2);
 await tap('bill');assert.match(await p.innerText('#sheetbody'),/朕不能自立吗/);eq(errors,[]);
 console.log(TEST_BROWSER,'马超四声逐段播放、第四声结算、锦囊定格与明细通过');
}
(async()=>{
 const browser=await pw[TEST_BROWSER].launch({executablePath:CHROME_PATH||undefined});
 try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
