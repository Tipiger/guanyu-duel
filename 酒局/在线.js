'use strict';
// 仅在在线构建中注入。清单里的 URL 含内容指纹，旧版单页不依赖网络或此模块。
function banquetNetwork({songs,lines,stills}){
 const $=id=>document.getElementById(id),pending=new Map(),failed=new Set();
 const cache=banquetCache({songs,lines,stills},prepare,pending,retry);
 const queue=[];
 let transfers=0,backoff=0;
 const voices=window.SGVOICES,spoken=new Map(),art=new Map(),played={};
 const delayed=new Map(),waitingArt=new Map();
 let masks;
 let media,state,dbReady=false,track=null,frame=0,needed=new Set(),rate=128;
 try{rate=Number(localStorage.getItem('duel.bgm.kbps'))===96?96:128}catch{}
 function group(index,id,key){
   if(!index.has(id))index.set(id,[]);
   index.get(id).push(key);
 }
 for(const [key,clip] of Object.entries(voices)){
   if(!clip.audio&&!lines[key]){
     let done;
     const promise=new Promise(resolve=>{done=resolve});
     delayed.set(key,{promise,done});
   }
   group(spoken,clip.sg,key);
   // 例：「绝对不可能」的追问、「百米听箭」的答错声来自另一条梗。
   if(clip.trial!==clip.sg&&/^SG\d+$/.test(clip.trial))group(spoken,clip.trial,key);
 }
 for(const key of Object.keys(stills))group(art,key.slice(0,5),key);
 document.addEventListener('DOMContentLoaded',()=>{
   for(const item of delayed.values())item.done(false);
   delayed.clear();
 },{once:true});
 const audible=()=>media.enabled&&media.volume>0;
 const musicWanted=()=>dbReady&&audible()&&media.level>0&&!media.paused&&!media.clips.has(media.themeKey);
 const pct=(n,d)=>Math.min(100,Math.floor(n*100/d));
 const mb=n=>(n/1000000).toFixed(2)+' MB';
 function schedule(){
   if(!frame)frame=requestAnimationFrame(paint);
 }
 function paint(){
   frame=0;
   const file=track,job=pending.get(file),key=media.themeKey,errors=[...failed].filter(f=>needed.has(f)||f===file);
   const active=[...pending.keys()].some(f=>needed.has(f)||f===file||pending.get(f).manual);
   const speaker=$('sound');
   speaker.toggleAttribute('data-loading',active);
   speaker.toggleAttribute('data-missing',!!errors.length);
   const amount=job?pct(job.received,file[1]):0;
   speaker.style.setProperty('--music-progress',amount+'%');
   speaker.setAttribute('aria-label','声音设置，当前'+(media.enabled?'已开启':'已关闭')+
     (errors.length?'，有素材未载入，点按可重试':job?'，配乐已载入 '+amount+'%':active?'，正在加载本轮素材':''));
   const panel=$('netPanel');if(!panel)return;
   const custom=media.clips.has(key),ready=played[key]===rate;
   const label=custom?'使用本机音轨':ready?'配乐已就绪':job?'正在加载配乐':
     failed.has(file)?'配乐未载入':media.paused?'配乐已暂停':!audible()||!media.level?'静音时暂停加载':'等候加载';
   $('netState').textContent=label;
   $('netSize').textContent=custom?'':job?amount+'%':mb(songs[key][rate][1]);
   $('netBar').hidden=!job;
   $('netBar').firstElementChild.style.transform='scaleX('+amount/100+')';
   $('netError').hidden=!errors.length;
   $('netRetry').textContent='重试'+(errors.length?' ('+errors.length+')':'');
   for(const button of panel.querySelectorAll('[data-rate]')){
     button.setAttribute('aria-pressed',String(+button.dataset.rate===rate));
     button.disabled=!!custom;
   }
 }
 // 浏览器读缓存不排队。网络同时最多四个短文件，另给播放中的背景乐留一个位置。
 // 连续换牌时先取手动点播和现在桌上的内容，上一轮的请求不挤占队首。
 function pump(){
   if(backoff)return;
   const priority=task=>task.job.manual?2:needed.has(task.file)?1:0;
   while(queue.length&&transfers<4){
     queue.sort((a,b)=>priority(b)-priority(a));
     const task=queue.shift();
     if(pending.get(task.file)!==task.job){task.start(false);continue}
     transfers++;task.start(true);
   }
 }
 async function transfer(file,job,again){
   if(file===track)return download(file,job,again);
   const go=await new Promise(start=>{queue.push({file,job,start});pump()});
   if(!go)return null;
   try{return await download(file,job,again)}
   catch(err){
     // 断网或刷新时 WebKit 会先批量中止请求，再通知旧页面离场。
     // 让队列也跟随请求退避，避免在同一瞬间把剩余文件全部发出去。
     if(err instanceof TypeError&&!backoff)backoff=setTimeout(()=>{backoff=0;pump()},380);
     throw err;
   }
   finally{transfers--;pump()}
 }
 // 所有资源共享在途请求。按实际收到的字节计算进度，停滞超时才中断，慢速但畅通时不设总时限。
 async function download(file,job,again){
   const [url,size]=file,controller=job.controller=new AbortController();
   let timeout;
   function watch(){
     clearTimeout(timeout);
     timeout=setTimeout(()=>controller.abort(),14000);
   }
   watch();job.received=0;
   try{
     const response=await fetch(url,{signal:controller.signal,cache:cache.available?'no-store':again?'reload':'force-cache',
       priority:file===track||!job.accept?'low':job.manual?'high':'auto'});
     if(!response.ok)throw Error('HTTP '+response.status);
     const reader=response.body?.getReader();
     if(!reader){
       const data=await response.arrayBuffer();
       if(data.byteLength!==size)throw Error('素材大小不符');
       return data;
     }
     const data=new Uint8Array(size);
     for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       if(job.received+value.length>size){controller.abort();throw Error('响应超出清单大小')}
       data.set(value,job.received);job.received+=value.length;
       watch();cache.paint();if(file===track)schedule();
     }
     if(job.received!==size)throw Error('素材未传完');
     return data.buffer;
   }finally{clearTimeout(timeout)}
 }
 function release(file,job){
   job.accept=null;job.manual=false;
   if(!job.background){pending.delete(file);job.controller?.abort()}
 }
 function leave(){
   window.removeEventListener('beforeunload',leave);
   for(const job of pending.values())job.controller?.abort();
   pending.clear();
   for(const task of queue.splice(0))task.start(false);
   clearTimeout(backoff);backoff=0;
   cache.suspend(true);
 }
 async function prepare(file,signal){
   const promise=request(file,null),job=pending.get(file);
   job.background=true;job.revision=cache.revision;
   const stop=()=>{
     job.background=false;
     if(!job.accept&&pending.get(file)===job)release(file,job);
   };
   signal.addEventListener('abort',stop,{once:true});
   try{await promise}finally{signal.removeEventListener('abort',stop)}
 }
 function request(file,accept,manual=false){
   const same=pending.get(file);
   if(same){
     if(manual)same.manual=true;
     if(accept&&!same.accept){
       same.accept=accept;
       if(same.bytes)accept(same.bytes);
     }
     return same.promise;
   }
   if(accept&&failed.has(file)&&!manual)return Promise.resolve(false);
   // 清理操作使所有此前发出的下载失去写入资格，晚到的文件仍可供本局播放。
   const retry=failed.delete(file),job={received:0,manual,accept,revision:cache.revision};
   // WebKit 在 pagehide 之前就会取消网络，只有下载中才需要更早停队，不弹确认框。
   if(!pending.size)window.addEventListener('beforeunload',leave);
   pending.set(file,job);schedule();
   job.promise=(async()=>{
     const saved=await cache.read(file);
     if(pending.get(file)!==job)return false;
     if(saved){job.bytes=saved;job.accept?.(saved);return true}
     for(let i=0;i<2;i++){
       if(pending.get(file)!==job)return false;
       try{
         const bytes=await transfer(file,job,retry||i===1);
         if(pending.get(file)!==job)return false;
         job.bytes=bytes;job.accept?.(bytes);
         await cache.put(file,bytes,job.revision);
         return true;
       }catch(err){
         if(pending.get(file)!==job)return false;
         if(i===0&&navigator.onLine!==false){await new Promise(resolve=>setTimeout(resolve,380));continue}
         if(job.accept)failed.add(file);
         return false;
       }
     }
   })().finally(()=>{
     if(pending.get(file)===job)pending.delete(file);
     if(!pending.size)window.removeEventListener('beforeunload',leave);
     schedule();
   });
   return job.promise;
 }
 function voice(key,manual=false){
   if(voices[key]?.audio)return Promise.resolve(true);
   const file=lines[key];
   if(!file)return delayed.get(key)?.promise||Promise.resolve(false);
   return request(file,bytes=>window.SGReceive({voices:{[key]:bytes}}),manual);
 }
 function line(key,audio){
   window.SGReceive({voices:{[key]:audio}});
   delayed.get(key)?.done(true);delayed.delete(key);
 }
 // 裁剪路径跟在可玩段后面。图片可同时下载，两者都到后再原位替换图标。
 function showPicture(key,bytes){
   if(!masks){waitingArt.set(key,bytes);return}
   const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
   window.SGReceive({photos:{[key]:{...masks[key],url}}});
 }
 function crops(data){
   masks=data;
   for(const [key,bytes] of waitingArt)showPicture(key,bytes);
   waitingArt.clear();
 }
 function picture(key,manual=false){
   if(window.SGSTILLS[key]||waitingArt.has(key))return;
   if(stills[key])request(stills[key].file,bytes=>showPicture(key,bytes),manual);
 }
 function music(){
   const key=media.themeKey,choice=rate;
   const next=musicWanted()?songs[key][choice]:null;
   if(track!==next){
     const old=pending.get(track);
     if(old)release(track,old);
     track=next;
   }
   if(next&&played[key]!==choice&&!document.hidden){
     request(next,bytes=>{
       if(track!==next||media.themeKey!==key||!musicWanted())return;
       played[key]=choice;
       window.SGReceive({songs:{[key]:bytes}});
     });
   }
   schedule();
 }
 function plan(s=state){
   if(!s)return;
   state=s;needed=new Set();
   // 先补齐桌面上已经发出的牌，再取已确定的下一轮。绝不额外抽牌或消耗随机数。
   const ids=new Set([s.event,s.trial,...s.hand,s.pending,...(s.drawQueue||[]),s.guest,s.say,s.pouch,s.upcoming?.event,s.upcoming?.guest,s.upcoming?.returned]
     .map(x=>x?.id).filter(Boolean));
   for(const id of ids)for(const key of art.get(id)||[]){
     needed.add(stills[key].file);picture(key);
   }
   if(audible()&&media.voiceLevel){
     const keys=new Set();
     for(const id of ids)for(const key of spoken.get(id)||[])keys.add(key);
     if(s.over)keys.add(s.over==='tie'?'last':s.over);
     for(const key of keys)if(lines[key]){needed.add(lines[key]);voice(key)}
   }else{
     for(const [file,job] of pending)if(file[0].startsWith('lines/')){
       release(file,job);
     }
   }
   // 快速换局时，尚未发出的上一桌素材无需再消耗流量。保留点播和正在说的台词。
   for(const [file,job] of pending){
     if(file!==track&&!needed.has(file)&&!job.manual&&!job.controller&&file!==lines[media.voiceKey])release(file,job);
   }
   music();
 }
 function waiting(key,value,failed=false){
   const row=$('voiceRows')?.querySelector('[data-a="hear-'+key+'"]');
   const quote=$('quoteVoice');
   for(const el of [row,quote.dataset.key===key?quote:null]){
     if(!el)continue;
     if(value)el.setAttribute('aria-busy','true');else el.removeAttribute('aria-busy');
   }
   if(row&&$('sheet').open){
     const note=$('voiceNote');
     if(failed){
       note.textContent='这句没载入，点一下可重试。';note.hidden=false;
       row.dataset.failed='true';
     }else if(value){delete row.dataset.failed;note.hidden=true}
   }
 }
 function retry(){
   for(const f of failed)if(needed.has(f)||f===track)failed.delete(f);
   plan();
 }
 function bind(player){
   media=player;
   cache.refresh(rate);
   const ready=()=>{if(!dbReady){dbReady=true;music()}};
   // 给 IndexedDB 留出还原本地替换曲的机会。存储不可用或旧标签页阻塞也不能卡住游戏。
   const fallback=setTimeout(ready,1600);
   media.ready.then(()=>{clearTimeout(fallback);dbReady=true;music()});
   window.addEventListener('online',retry);
   window.addEventListener('pagehide',leave);
   window.addEventListener('pageshow',e=>{if(e.persisted){cache.suspend(false);plan()}});
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)music()});
 }
 function quality(value){
   if(![96,128].includes(value)||value===rate)return;
   rate=value;
   try{localStorage.setItem('duel.bgm.kbps',String(rate))}catch{}
   cache.refresh(rate);
   music();
 }
 function panel(){
   queueMicrotask(()=>cache.refresh(rate));
   return '<div id="netPanel"><div class="netChoice" role="group" aria-label="在线配乐音质">'+
     '<button data-a="music128" data-rate="128">标准 <small>128 kbps</small></button>'+
     '<button data-a="music96" data-rate="96">省流 <small>96 kbps</small></button></div>'+
     '<div class="netRead"><span id="netState"></span><span id="netSize"></span></div>'+
     '<div id="netBar" hidden><i></i></div><div id="netError" hidden><span>部分素材未载入，可继续玩。</span>'+
     '<button id="netRetry" data-a="retryMedia">重试</button></div></div>'+cache.panel();
 }
 return {bind,plan,voice,line,crops,waiting,quality,panel,retry,music,cache:cache.action,
   enter:cache.enter,menu:cache.menu,downloads:()=>cache.open(media.themeKey==='remix'?'endless':'normal'),dismiss:()=>cache.minimize(false),
   collection:()=>document.querySelectorAll('#sheetbody [data-await-picture]').forEach(el=>picture(el.dataset.awaitPicture,true))};
}
