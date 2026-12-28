'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const file=pathToFileURL(process.env.GAME_FILE||__dirname+'/../docs/offline.html').href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  for(const [width,height] of [[320,568],[390,844]]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},reducedMotion:'reduce'});
   p.setDefaultTimeout(4500);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(file);
   const tap=a=>p.locator('[data-a="'+a+'"]:visible').first().tap();
   assert.deepEqual(await p.locator('header button').evaluateAll(bs=>bs.map(b=>b.dataset.a)),['menu','sound']);
   await tap('menu');await tap('speed2');await tap('help');
   assert.equal(await p.innerText('#dialogTitle'),'怎么玩');
   await tap('close');await p.reload();await tap('menu');
   assert.equal(await p.getAttribute('[data-a=speed2]','aria-pressed'),'true');
   await tap('speed1');await tap('close');
   const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('duel.v5.campaign')));
   const target=p.locator('body:not(.busy) .lessonTarget:enabled');
   for(const [i,key] of ['cup1','cup0','next','cup1','hand0','cup0','hand0','cup0','cup2','cup1'].entries()){
    if(i===5)await p.reload();
    await target.waitFor();
    if(i===0)assert.match(await p.innerText('#quote'),/醉意满了就倒/);
    assert.equal(await target.getAttribute('data-a'),key);
    assert.equal(await p.locator('.cup:enabled, .nextRound:enabled, #panel [data-a^=hand]:enabled').count(),1);
    const box=await target.boundingBox();
    assert.ok(box.y>=0&&box.y+box.height<=height+1,JSON.stringify(box));
    assert.equal(await p.locator('#line + #score .finishMark').count(),1);
    assert.equal(await p.locator('#player .finishMark').count(),1);
    if(process.env.SHOTS)await p.screenshot({path:'/tmp/lesson'+width+'-'+i+'.png'});
    if(i===9){
     const {stats,progress}=await save();
     assert.deepEqual([progress.state.me,progress.state.guan,stats.win],[2,18,0]);
    }
    await target.tap();
   }
   await p.reload();
   assert.ok(!(await save()).progress.state.tutorial);
   assert.equal((await save()).progress.state.stage,1);
   await p.evaluate(()=>localStorage.clear());
   await p.reload();
   await p.locator('[data-a=finishLesson]').tap();
   assert.ok(!(await save()).progress.state.tutorial);
   assert.deepEqual(errors,[]);
   console.log(width,'通过');
   await p.close();
  }
 }finally{await browser.close()}
})();
