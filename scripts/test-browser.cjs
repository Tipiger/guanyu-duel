'use strict';
// 固定随机种子，仅通过页面可见操作通两局、击倒两次并入榜。不注入对局或修改存档。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const file=pathToFileURL(process.env.GAME_FILE||path.resolve(__dirname,'../docs/offline.html')).href;
const images=process.env.DUMP_TO;
const pathByStage=[
 'cup0 cup1 cup1 cup0 cup1 cup1 cup1 cup0 cup1 cup1 cup1 trade0 cup0 cup2 cup2 cup1 trade0 cup0 cup2 cup2 cup1 trade0 cup0 cup2 cup2',
 'cup0 cup2 cup1 cup0 cup1 cup1 cup1 cup0 cup0 cup0 cup1 trade0 cup0 cup0 cup0 cup1 trade0 cup0 cup2 cup2',
 'cup0 cup0 cup1 cup0 cup1 cup1 trade0 cup0 cup0 cup2 cup1 trade0 cup0 cup0 cup0 cup1 trade0 cup0 cup2',
 'trade0 cup0 cup1 cup1 trade0 cup0 cup0 cup0 cup2 cup1 trade0 cup0 cup1',
 'trade0 cup0 cup0 cup1 trade0 cup0 cup1 cup1 trade0 cup0 cup0 cup1 trade0 cup0 cup2'
];
const draftActions={2:'pick-SG047',3:'pick-SG152'};
const key='duel.v5.campaign';
const viewport=(width,height)=>({isMobile:true,hasTouch:true,viewport:{width,height},reducedMotion:'reduce'});
// 独立浏览器从普通首局直入无尽，不消耗下方固定通关路线的随机序列。
async function directEntry(browser,blocked){
 const ctx=await browser.newContext(viewport(320,568)),p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(5500);
 p.on('pageerror',e=>errors.push(e.message));
 if(blocked)await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{
   get(){throw new DOMException('此浏览器不允许本地存储','SecurityError')}
 }));
 else await p.addInitScript(()=>localStorage.setItem('duel.sound','off'));
 const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const tap=a=>p.locator('[data-a="'+a+'"]:visible').first().tap();
 const warning=async()=>{
   assert(await p.locator('#sheet[open] [data-a=endless]').isEnabled());
   await tap('endless');
   assert.match(await p.innerText('#sheet[open] .endlessConfirm'),/难度较高/);
   assert.equal(await p.getAttribute('body','data-campaign'),'normal');
 };
 try{
   await p.goto(file);await p.locator('[data-a=finishLesson]').tap();await p.locator('#briefing[open]').tap();
   await tap('cup0');await p.waitForSelector('body[data-mode=plan],body[data-mode=aim]');
   const before=blocked?null:await read();
   await tap('menu');
   if(blocked)assert.match(await p.innerText('.saveStatus'),/未能存档/);
   await warning();await tap('cancelEndless');
   assert(await p.locator('#sheet[open] [data-a=endless]').isVisible());
   if(!blocked)assert.deepEqual(await read(),before);
   await warning();await tap('confirmEndless');
   await p.waitForSelector('body[data-campaign=endless][data-stage="3"]');
   assert.equal(await p.locator('#sheet[open]').count(),0);
   await p.locator('#briefing[open]').tap();
   assert.equal(await p.locator('.hand .playcard').count(),2);
   await tap('cup0');await p.waitForSelector('body[data-mode=plan],body[data-mode=aim]');
   if(!blocked){
     const saved=await read();
     assert.equal(saved.unlocked,false);
     assert.equal(saved.progress.state.endless,true);
     await p.reload();await p.waitForSelector('body[data-campaign=endless]');
     assert.deepEqual(await read(),saved);
     await tap('menu');await tap('endless');
     assert.match(await p.innerText('#sheet[open] .endlessConfirm'),/重新挑战/);
     await tap('cancelEndless');await tap('close');assert.deepEqual(await read(),saved);
     await tap('menu');await tap('reset');await tap('confirm');
     await p.locator('#briefing[open]').tap();
     await tap('menu');await warning();await tap('cancelEndless');
     assert.equal((await read()).unlocked,false);
   }
   assert.deepEqual(errors,[]);
   console.log(blocked?'停用浏览器存储时提示无法存档，仍可确认进入无尽并选杯。':'未通关时取消保留原局、确认直入无尽、刷新续局、重开确认与返回普通后再次提醒通过。');
 }finally{await ctx.close()}
}
async function run(ctx,width,height){
 const p=await ctx.newPage(),errors=[],issues=[];
 p.setDefaultTimeout(5500);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 await p.addInitScript(()=>{
   localStorage.setItem('duel.sound','off');
   let seed=Number(sessionStorage.seed||107);
   Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;sessionStorage.seed=String(seed);return seed/4294967296};
 });
 const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const state=async()=>(await read()).progress.state;
 const shot=async name=>{
   if(!images)return;
   fs.mkdirSync(images,{recursive:true});
   await p.screenshot({path:path.join(images,width+'-'+name+'.png'),animations:'disabled'});
 };
 const dismiss=async()=>p.evaluate(()=>{const d=document.getElementById('briefing');if(d.open)d.click()});
 const click=async action=>{
   await dismiss();
   await p.evaluate(action=>{
     const sel='[data-a="'+action+'"]:not(:disabled)';
     const btn=[...document.querySelectorAll(sel)].find(x=>x.getClientRects().length&&!x.closest('dialog:not([open])'));
     if(!btn)throw Error('找不到按钮 '+action+' '+document.body.dataset.mode+' '+document.getElementById('task').textContent);
     btn.click();
   },action);
   await p.waitForFunction(()=>!document.body.classList.contains('busy'));
   assert.deepEqual(errors,[]);
 };
 const check=async(where)=>{
   const out=await p.evaluate(()=>{
     const list=[],w=innerWidth,h=innerHeight,d=document.documentElement;
     if(d.scrollWidth>w+1||d.scrollHeight>h+1)list.push(['page',d.scrollWidth,d.scrollHeight]);
     for(const n of document.querySelectorAll('#game .playcard,#game .rule-text,#game .entry,#score,#player,.handCap,.hand,.table-title,#quote,.cup,.preview,dialog[open] .endMenu,.ranking')){
       if(!n.getClientRects().length)continue;
       if(n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2)list.push([n.className||n.id,n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight,n.textContent.slice(0,45)]);
     }
     for(const n of document.querySelectorAll('#verdict[open] button,#verdict[open] .endStamp,#game .cup,#game .hand .playcard')){
       const r=n.getBoundingClientRect();
       if(r.top< -1||r.bottom>h+1||r.left< -1||r.right>w+1)list.push([n.dataset.a||n.className,r.top,r.bottom]);
     }
     if(document.body.dataset.mode==='show'){
       let last=-1,prevWidth=0;
       for(const v of document.querySelectorAll('.vessel')){
         const width=parseFloat(v.style.width),n=+v.textContent;
         if(!Number.isFinite(width)||width>100||width<56||n>last&&width<=prevWidth)list.push(['cup',v.style.width,n]);
         last=n;prevWidth=width;
       }
     }
     return list;
   });
   if(out.length){if(!issues.length)await shot('溢出');issues.push([where,out])}
 };
 const reload=async()=>{
   const before=await read();
   await p.reload();await p.locator('#game .cup').first().waitFor();await dismiss();
   assert.deepEqual(await read(),before);
   assert(!await p.locator('#intro').isVisible());
   assert.deepEqual(errors,[]);
 };
 try{
   await p.goto(file);await p.locator('[data-a=finishLesson]').tap();await p.locator('#game .cup').first().waitFor();await dismiss();
   assert.equal((await state()).stage,1);assert(!(await read()).unlocked);
   await shot('普通首局');
   await click('menu');assert(await p.locator('#sheet [data-a=endless]').isEnabled());
   await shot('对局菜单');
   await click('endless');assert.match(await p.innerText('#sheet .endlessConfirm'),/难度较高/);
   await shot('无尽难度提醒');await click('cancelEndless');await click('close');
   // 进入试梗，关闭页面后重新打开该试梗，再回到原局。
   const old=await read();
   await p.goto(file+'#SG090');await p.locator('[data-card=deer]').waitFor();
   await click('hand0');await click('liftStove');await click('deliver');
   await p.reload();await p.locator('[data-card=deer]').waitFor();await click('free');
   await p.waitForFunction(()=>document.body.dataset.campaign==='normal');await dismiss();
   assert.deepEqual(await read(),old);
   const expected=[[15,18,0,0],[15,27,0,0],[15,18,0,0],[18,24,1,1166],[27,30,2,2245]];
   let prevHand=[];
   for(const [i,words] of pathByStage.entries()){
     const entry=await state();
     assert.deepEqual([entry.meMax,entry.guanMax,entry.knockouts,entry.score],expected[i]);
     assert.deepEqual([entry.me,entry.guan,entry.stage,entry.round],[0,0,i+1,1]);
     if(i>=3)assert.deepEqual(entry.hand.slice(0,prevHand.length),prevHand);
     assert.equal(await p.locator('#portrait.silver').count(),Number(i>0));
     assert.equal(await p.locator('#player [data-a=rank],.profile .goal,.profile .playername').count(),0);
     assert.equal(await p.locator('#line + #score .finishMark,#player .finishMark').count(),2);
     assert.equal(await p.getAttribute('.opponent .meter','aria-valuemax'),String(entry.guanMax));
     assert.equal(await p.getAttribute('.me .meter','aria-valuemax'),String(entry.meMax));
     if(i===2){assert.equal(entry.hand.length,2);await click('menu');await click('collection');await shot('新牌');assert.equal(await p.locator('#sheet .cardInfo').count(),34);await click('close')}
     await dismiss();await shot('入局'+(i+1));await check('入局'+(i+1));await reload();
     let j=0;
     for(const a of words.split(' ')){
       j++;
       if(a.startsWith('cup')&&await p.locator('.nextRound').isVisible()){
         await p.locator('.nextRound').tap({position:{x:10,y:10}});
         await p.waitForFunction(()=>!document.body.classList.contains('busy'));
         assert.equal(await p.locator('.nextRound').count(),0);
       }else await click(a);
       await dismiss();await check([i+1,j,a]);
       const v=await state();
       if(i===0&&j===1){
         await click('hand0');assert.equal((await state()).mode,'mini');
         await reload();await click('cancel');assert.deepEqual((await state()).hand,v.hand);
       }
       if(v.mode==='aim'&&v.request==='pain'){await reload();await click('cancel');await click(a)}
       if(i===0&&j===2||i===2&&j===2||i===2&&j===15||i===3&&j===8)await reload();
       if(v.stage===4&&v.round===5&&v.mode==='plan'&&!v.played.length)await shot('伤心酒');
       if(v.stage===5&&v.round===2&&v.mode==='show')await shot('烈酒');
     }
     const last=await state();prevHand=last.hand;
     assert.equal(last.over,i===4?'loss':'win');assert(await p.locator('#verdict').isVisible());
     assert.equal((await read()).unlocked,i>=1);
     if(i===1){
       assert.equal(await p.innerText('#outcome'),'普通模式通关');
       assert.match(await p.innerText('#verdict'),/22 张手牌和 12 条规则/);
     }
     if(i===2)assert.equal(last.score,1166);
     if(i===3||i===4)assert.equal(last.score,2245);
     await shot('结果'+(i+1));await reload();
     assert(await p.locator('#verdict').isVisible());
     if(draftActions[i]){
       assert(await p.locator('#verdict [data-a=advance]').isDisabled());
       assert.equal(await p.locator('.pouchPick').count(),3);
       assert.match(await p.innerText('#nextGrowth'),/你的上限.*[+]3/);
       assert.match(await p.innerText('#nextGrowth'),/关羽上限.*[+]6/);
       await click('dismiss');await click('cup1');
       assert.deepEqual((await state()).report.options,last.report.options);
       await click('carryInfo');await click('close');
       await click(draftActions[i]);await reload();
       assert.equal(await p.getAttribute('.pouchPick[aria-pressed=true]','data-kit'),draftActions[i].slice(5));
       if(i===3)assert.match(await p.innerText('#nextGrowth'),/祖茂另加 6 点/);
       await check('已选锦囊');await shot('选计'+i);
     }
     if(i!==4)await click('advance');
   }
   const finished=await read();
   assert.equal(finished.board.length,1);assert.equal(finished.stats.win,2);
   await click('rank');await shot('排行榜');assert.match(await p.innerText('.ranking'),/2245/);await click('close');
   await click('endless');await dismiss();assert.deepEqual([(await state()).stage,(await state()).score],[3,0]);
   await click('menu');await shot('普通已通关');await click('reset');await click('confirm');await dismiss();
   assert.equal((await state()).stage,1);assert.deepEqual((await read()).board,finished.board);
   await click('menu');await click('endless');assert.equal(await p.locator('#sheet[open]').count(),0);await dismiss();
   assert.equal((await state()).stage,3);assert.equal((await state()).meMax,15);
   await reload();
   // 真实动画尚未播放完时刷新。盖杯已提交，不能回到备酒重洗。
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.locator('[data-a=cup0]').tap();
   await p.waitForFunction(()=>document.body.classList.contains('busy'));
   await reload();
   assert(['plan','aim'].includes((await state()).mode));
   assert.deepEqual(errors,[]);
   console.log(width+'×'+height+' · 普通通关、直接进无尽、两次击倒、2245 分、续档与排行榜通过。布局异常',issues.length);
   if(issues.length)console.log(JSON.stringify(issues.slice(0,4)));
   assert.equal(issues.length,0);
   return await read();
 }catch(e){
   await shot('错误');console.error(errors);
   throw e;
 }finally{await ctx.close()}
}
module.exports={pathByStage,draftActions};
if(require.main===module)(async()=>{
 const type=pw[process.env.TEST_BROWSER||'chromium'];
 const launch={executablePath:process.env.CHROME_PATH||undefined};
 const sizes=(process.argv[2]||'390x844,320x568,375x667,430x932').split(',').map(v=>v.split('x').map(Number));
 if(type===pw.chromium){
   const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'duel-local-test-'));
   const size=sizes.shift(),open=()=>type.launchPersistentContext(dir,{...launch,...viewport(...size)});
   try{
     const before=await run(await open(),...size);
     const fresh=await open();
     try{
       const page=await fresh.newPage();await page.goto(file);
       await page.waitForSelector('#portrait.silver');
       assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),before);
       assert.equal(await page.locator('body').getAttribute('data-mode'),before.progress.state.mode);
       assert.equal(await page.locator('#intro[open]').count(),0);
       console.log('关闭整个 Chromium 进程再启动，存档、手牌、杯位和排行榜完全一致。');
     }finally{await fresh.close()}
   }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 const browser=await type.launch(launch);
 try{
   await directEntry(browser,true);
   await directEntry(browser,false);
   for(const size of sizes)await run(await browser.newContext(viewport(...size)),...size);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,1500));process.exitCode=1});
