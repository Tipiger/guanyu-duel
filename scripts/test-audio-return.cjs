'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const file=pathToFileURL(process.env.GAME_FILE||__dirname+'/../docs/offline.html').href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.addInitScript(()=>{
   const start=AudioBufferSourceNode.prototype.start,resume=AudioContext.prototype.resume;
   window.loops=[];
   AudioBufferSourceNode.prototype.start=function(at,from,...rest){
    if(this.loop){
     const meter=this.context.createAnalyser();
     this.connect(meter);
     loops.push({ctx:this.context,from,meter});
    }
    return start.call(this,at,from,...rest);
   };
   AudioContext.prototype.resume=function(){
    if(window.blocked)return Promise.reject(new Error('interrupted'));
    return resume.call(this);
   };
   window.hideGame=value=>{
    Object.defineProperty(document,'hidden',{configurable:true,value});
    document.dispatchEvent(new Event('visibilitychange'));
   };
  });
  await p.goto(file);
  await p.locator('[data-a=sound]').tap();
  const audible=()=>p.waitForFunction(()=>{
   const last=loops.at(-1);
   if(last?.ctx.state!=='running')return false;
   const pcm=new Float32Array(2048);
   last.meter.getFloatTimeDomainData(pcm);
   return pcm.some(v=>Math.abs(v)>.001);
  });
  await audible();
  await p.waitForTimeout(350);
  // 切回时系统仍占用音频，首次恢复失败，稍后才释放。
  await p.evaluate(async()=>{
   hideGame(true);
   await loops[0].ctx.suspend();
   window.blocked=true;
   hideGame(false);
   setTimeout(()=>window.blocked=false,250);
  });
  await audible();
  assert.ok(await p.evaluate(()=>loops.length===2&&loops[1].from>0));
  // 前台通知比音频中断早到，且没有第二次 visibilitychange。
  await p.evaluate(()=>loops.at(-1).ctx.suspend());
  await audible();
  await p.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('focus'))});
  assert.equal(await p.evaluate(()=>loops.length),2);
  // 自动重试耗尽后，在非按钮处轻触，仍能唤醒声道。
  await p.evaluate(async()=>{window.blocked=true;await loops.at(-1).ctx.suspend()});
  await p.waitForTimeout(3700);
  await p.evaluate(()=>window.blocked=false);
  await p.locator('#sheet h2').first().tap();
  await audible();
  assert.equal(await p.evaluate(()=>loops.length),2);
  for(const action of ['pauseBgm','mute']){
   await p.locator('[data-a='+action+']').tap();
   const count=await p.evaluate(()=>{hideGame(true);hideGame(false);return loops.length});
   await p.waitForTimeout(1300);
   assert.equal(await p.evaluate(()=>loops.length),count);
   await p.locator('[data-a='+action+']').tap();
   await audible();
  }
  assert.deepEqual(errors,[]);
  console.log('前台恢复、续播位置、延迟中断、重复通知、暂停与静音通过');
 }finally{await browser.close()}
})();
