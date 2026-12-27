'use strict';
// 用正式引擎生成一份独立无尽存档，在新浏览器里观察真实的待机、闪卡和杯型变化。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {GAME_FILE,PLAYWRIGHT_PATH,TEST_BROWSER='chromium',CHROME_PATH,DUMP_TO}=process.env;
const pw=require(PLAYWRIGHT_PATH||'playwright');
const file=pathToFileURL(GAME_FILE||path.resolve(__dirname,'../docs/offline.html')).href;
const banquet=require('../酒局/engine.js'),archive=require('../酒局/存档.js');
global.window={};require('../酒局/牌库.js');
function fixture(){
 const {items}=window.SGDATA;
 let seed=27193,save;
 const g=banquet(items,()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),{},true);
 g.newGame(null,false,{endless:true});
 // 无尽第五局的酒度才到 11，保留三张手牌测试闪卡错峰。
 const levels=require('../酒局/酒量.js');
 Object.assign(g.s,{stage:7,level:levels.level(7),meMax:27,guanMax:42,knockouts:4,score:4000});
 g.s.hand.push(g.ops.fire);assert(g.renew());
 assert.deepEqual(g.s.cups,[3,8,11]);assert.equal(g.s.hand[0].op,'edit');
 archive(items,{getItem(){return null},setItem(k,v){save=v}}).save(g);
 return save;
}
async function check(browser){
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'no-preference'});
 const errors=[];
 page.setDefaultTimeout(10500);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 await page.addInitScript(save=>{
   localStorage.setItem('duel.v5.campaign',save);
   localStorage.setItem('duel.sound','off');
   const rng=Math.random;
   window.draws=0;
   Math.random=()=>{window.draws++;return rng()};
 },fixture());
 const shot=async name=>{
   if(!DUMP_TO)return;
   fs.mkdirSync(DUMP_TO,{recursive:true});
   await page.screenshot({path:path.join(DUMP_TO,TEST_BROWSER+'-'+name+'.png')});
 };
 const tap=a=>page.locator('[data-a="'+a+'"]:visible').first().tap();
 const idle=()=>page.waitForSelector('body:not(.busy)');
 const checkpoint=()=>page.evaluate(()=>[window.draws,localStorage.getItem('duel.v5.campaign')]);
 const foil=selector=>page.locator(selector).evaluateAll(nodes=>nodes.map(el=>{
   const s=getComputedStyle(el,'::before');
   return {name:s.animationName,duration:parseFloat(s.animationDuration),delay:s.animationDelay,
     state:s.animationPlayState,position:s.backgroundPosition,layer:s.zIndex,hit:s.pointerEvents};
 }));
 const stop=async()=>{
   await page.waitForSelector('#night.playing,#portrait[data-idle]',{state:'detached'});
   assert.equal(await page.locator('#portrait .warrior').evaluate(n=>[n,...n.querySelectorAll('[style]')].filter(el=>el.style.transform||el.style.opacity).length),0);
 };
 const covers=async()=>{
   assert.equal(await page.locator('.tray .vessel,.tray .wine,.tray .strong').count(),0);
   const lids=await page.locator('.tray .cup').evaluateAll(list=>list.map(c=>{
     const lid=c.querySelector('.lid');
     return [lid.offsetWidth,lid.offsetHeight,lid.innerHTML.replaceAll(/cover[012]/g,'cover'),c.getAttribute('aria-label').includes('点数未知')];
   }));
   assert.equal(lids.length,3);assert(lids[0][3]);assert.deepEqual(lids,[lids[0],lids[0],lids[0]]);
 };
 try{
   await page.goto(file);
   await page.waitForSelector('#briefing[open] .nightCrest');
   await stop();
   assert.equal((await foil('.ruleHero'))[0].name,'slowFoil');
   assert((await foil('.hand .playcard')).every(c=>c.state==='paused'));
   await page.waitForTimeout(680);await shot('首轮规则');
   await page.locator('#briefing').tap();
   await page.waitForSelector('#night.playing');
   assert.equal(await page.locator('.tray .wine').count(),3);
   assert.deepEqual(await page.locator('.tray .strong').allTextContents(),['11']);
   assert.match(await page.locator('[data-a=cup2]').getAttribute('aria-label'),/11点 金色兽耳盏/);
   const cards=await foil('.entry.rule,.hand .playcard');
   assert.equal(cards.length,4);assert.equal(new Set(cards.slice(1).map(c=>c.delay)).size,3);
   for(const c of cards){
     assert(c.name==='slowFoil'&&c.duration>=12&&c.layer==='-1'&&c.hit==='none'&&c.state==='running');
   }
   const snapshot=await checkpoint();
   await page.waitForTimeout(500);await shot('备酒');
   const gestures=[];
   for(let i=0;i<6;i++){
     await page.waitForFunction(last=>{
       const name=document.querySelector('#portrait').dataset.idle;return name&&name!==last;
     },gestures.at(-1)||'');
     const name=await page.locator('#portrait').getAttribute('data-idle');
     gestures.push(name);
     if(i===5)break;
     const joints=()=>page.locator('#portrait :is(.warrior,#heroHead,#toastArm,.wrist,.beard,.ribbon,.freeArm,.hiccup,.laughMarks,.aroma,.cupGlint)').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).transform));
     const start=await joints();
     await page.waitForTimeout(name==='hiccup'?1430:1070);
     const moving=(await joints()).filter((value,i)=>value!=='none'&&value!==start[i]).length;
     assert(moving>=4,name+' 应有多个关节同时运动');
     await shot(name);
     if(!i)assert.notEqual((await foil('.entry.rule'))[0].position,cards[0].position);
   }
   assert.deepEqual(gestures.slice(0,5).sort(),['hiccup','laugh','savor','stroke','toast']);
   assert.notEqual(gestures[4],gestures[5]);
   assert.deepEqual(await checkpoint(),snapshot,'待机不应改动随机序列或存档');
   await tap('menu');await stop();await tap('collection');
   assert((await foil('#sheet .cardInfo')).every(c=>c.name==='slowFoil'));
   await tap('close');
   await page.waitForSelector('#portrait[data-idle]');
   await tap('cup0');
   await page.waitForSelector('body[data-anim=shuffle]');await stop();await covers();
   await idle();await covers();await shot('暗杯');
   await page.waitForSelector('#portrait[data-idle]');
   await page.emulateMedia({reducedMotion:'reduce'});
   await stop();
   assert((await foil('.entry.rule,.playcard')).every(c=>c.name==='none'));
   assert(!await page.locator('#night canvas').isVisible());
   assert(await page.locator('#night .panorama').isVisible());
   const cups=await page.evaluate(()=>JSON.parse(localStorage.getItem('duel.v5.campaign')).progress.state.cups);
   const ix=cups.indexOf(8);
   await tap('hand0');await idle();await tap('cup'+ix);await idle();
   assert.equal(await page.locator('.vessel.strong').count(),0);
   await page.emulateMedia({reducedMotion:'no-preference'});
   await tap('write10');await page.waitForSelector('#still:not([hidden]) .silk');await stop();
   const [still]=await foil('#still .silk');
   assert(still.name==='slowFoil'&&still.duration===15&&still.state==='running'&&still.hit==='none');
   await tap('hold');await shot('定格闪卡');await tap('hold');await idle();
   assert.equal(await page.locator('.vessel.strong').innerText(),'10');
   await shot('改为烈酒');
   await page.waitForSelector('#night.playing');
   await page.evaluate(()=>{location.hash='C13'});
   await page.waitForSelector('body[data-campaign=practice]');
   await stop();assert(!await page.locator('#night').isVisible());
   assert.equal((await foil('.entry.rule'))[0].name,'none');
   assert.equal(await page.locator('.nightCrest').count(),0);
   assert.equal(await page.locator('.tray .wine').count(),3);
   assert.equal(await page.locator('.tray .strong').count(),0);
   assert.deepEqual(errors,[]);
   console.log(TEST_BROWSER,'五种待机及跨组去重、规则与手牌错峰、打断和恢复、统一暗杯、8 → 10 点换盏、减少动态、试梗隔离通过。',gestures.join(' / '));
 }finally{await page.close()}
}
(async()=>{
 const browser=await pw[TEST_BROWSER].launch({executablePath:TEST_BROWSER==='chromium'?CHROME_PATH:undefined});
 try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,1500));process.exitCode=1});
