'use strict';
// 按引擎实际牌池划分。接话不受牌池排名限制，跨卡借用的台词只要有一个普通入口就算共用。
function banquetCache({songs,lines,stills},prepare,pending,retry){
 const root=new URL('./',location.href).href,name='duel-media-v1:'+root;
 const items=window.SGDATA.items,{cards,events}=duelLevels.pools(items).normal;
 const common=new Set([...cards,...events,...items.filter(x=>x.type==='T')].map(x=>x.id));
 const shared=[],extra=[];
 for(const [key,file] of Object.entries(lines)){
   const {sg,trial}=window.SGVOICES[key];
   (common.has(sg)||common.has(trial)?shared:extra).push(file);
 }
 for(const [key,{file}] of Object.entries(stills))(common.has(key.slice(0,5))?shared:extra).push(file);
 const base=[...shared,...extra],modes=['normal','endless'];
 const files=new Map([...base,...Object.values(songs).flatMap(Object.values)].map(f=>[new URL(f[0],root).href,f]));
 const $=id=>document.getElementById(id),dialog=$('assetDialog'),saved=new Set(),memory=new Map();
 const active=new Set(),paused=new Set(),seen=new Set(),missed=new Set(),running=new Map();
 const mb=n=>(n/1e6).toFixed(2)+' MB';
 let storage=null,clearing=false,rate=128,msg='',entry=false,serial=0,current='normal',view=current;
 let frame=0,after=null,closeTimer=0,opening=0,offline=navigator.onLine===false,suspended=false;
 const pack=mode=>mode==='normal'?[songs.theme[rate],...shared]:[songs.remix[rate],...base];
 const selected=()=>[...base,songs.theme[rate],songs.remix[rate]];
 const init=(async()=>{
   try{
     if(!isSecureContext||location.protocol==='file:')return;
     storage=await caches.open(name);
     for(const key of await storage.keys()){
       const file=files.get(key.url);
       if(file)saved.add(file);
       else await storage.delete(key);
     }
   }catch{storage=null;saved.clear()}
 })();
 async function install(){
   if(!storage||!('serviceWorker' in navigator))return;
   try{
     const controlled=navigator.serviceWorker.controller?.scriptURL===new URL('sw.js',root).href;
     const cache=await caches.open('duel-entry-v1:'+root);
     if(controlled&&await cache.match(root)){entry=true;paint()}
     const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});
     if(reg.scope!==root)return;
     if(!entry){
       const response=await fetch(location.href,{cache:'force-cache'});
       if(response.status!==200||response.redirected||!response.headers.get('Content-Type')?.includes('text/html'))return;
       const html=await response.clone().text();
       if(!html.includes('window.SGNetwork=banquetNetwork(')||!html.slice(-512).includes('<!--duel-ready-->')||!/<\/body>\s*<\/html>\s*$/i.test(html))return;
       await cache.put(root,response);
     }
     await navigator.serviceWorker.ready;
     entry=true;paint();
   }catch{}
 }
 document.addEventListener('DOMContentLoaded',()=>init.then(install),{once:true});
 async function read(file){
   await init;
   if(clearing)return null;
   if(!storage)return memory.get(file)||null;
   try{
     const res=await storage.match(file[0]);
     if(res){
       const data=await res.arrayBuffer();
       if(data.byteLength===file[1]){saved.add(file);return data}
       await storage.delete(file[0]);
     }
     saved.delete(file);
   }catch{}
   return null;
 }
 async function put(file,bytes,revision){
   await init;
   if(clearing||revision!==serial||bytes.byteLength!==file[1])return false;
   try{
     const type=file[0].endsWith('.mp3')?'audio/mpeg':'image/webp';
     if(storage)await storage.put(file[0],new Response(bytes,{headers:{'Content-Type':type}}));
     else memory.set(file,bytes);
     if(revision!==serial)return false;
     saved.add(file);missed.delete(file);paint();return true;
   }catch{msg='浏览器未能保存素材，仍可在线玩。';paint();return false}
 }
 // 两包共享三个后台下载位。优先当前模式，暂停一包时保留另一包和正在出牌所需的请求。
 function pump(){
   const todo=new Set();
   for(const mode of [current,current==='normal'?'endless':'normal']){
     if(!active.has(mode))continue;
     const missing=pack(mode).filter(f=>!saved.has(f)&&!missed.has(f));
     if(!missing.length)active.delete(mode);
     if(!offline&&!suspended)for(const file of missing)todo.add(file);
   }
   for(const [file,task] of running)if(!todo.has(file)){
     running.delete(file);
     if(!saved.has(file))task.abort();
   }
   for(const file of todo){
     if(running.size>=3)break;
     if(running.has(file))continue;
     const task=new AbortController();
     running.set(file,task);
     prepare(file,task.signal).catch(()=>false).then(()=>{
       if(running.get(file)!==task)return;
       running.delete(file);
       if(!saved.has(file))missed.add(file);
       pump();
     });
   }
   paint();
 }
 function start(mode){
   msg='';active.add(mode);paused.delete(mode);
   for(const file of pack(mode))missed.delete(file);
   pump();
 }
 function stop(){
   active.clear();
   for(const task of running.values())task.abort();
   running.clear();paint();
 }
 function refresh(value){
   if(rate!==value&&[96,128].includes(value)){
     rate=value;msg='';missed.clear();pump();
   }
   paint();
 }
 function suspend(value){
   suspended=value;
   if(!value)offline=navigator.onLine===false;
   pump();
 }
 function progress(mode){
   const group={lines:[0,0],art:[0,0],music:[0,0]};
   let total=0,bytes=0,count=0,failed=0;
   const list=pack(mode);
   for(const file of list){
     const [url,len]=file,row=group[url.split('/')[0]];
     total+=len;row[1]++;
     if(saved.has(file)){bytes+=len;count++;row[0]++}
     else{
       const job=pending.get(file);
       if(job?.revision===serial)bytes+=Math.min(len,job.received);
       if(missed.has(file))failed++;
     }
   }
   const complete=count===list.length;
   const percent=complete?100:Math.min(99,Math.floor(100*bytes/total));
   return {percent,complete,total,bytes,group,failed,count,size:list.length};
 }
 function paint(){if(!frame)frame=requestAnimationFrame(draw)}
 function draw(){
   frame=0;
   const status={normal:progress('normal'),endless:progress('endless')};
   const head=document.querySelector('.tools [data-a="menu"]');
   const focus=active.has(current)?current:[...active][0];
   if(head){
     head.toggleAttribute('data-downloading',!!focus);
     head.style.setProperty('--download',(focus?status[focus].percent:0)+'%');
     head.setAttribute('aria-label',focus?'菜单，'+(focus==='normal'?'普通':'无尽')+'素材下载 '+status[focus].percent+'%':'菜单');
   }
   for(const mode of modes){
     const state=status[mode],slot=$('assetMenu')?.querySelector('[data-pack="'+mode+'"]');
     if(slot){
       slot.textContent=state.complete?'已完成':(active.has(mode)?offline?'待联网 ':'下载中 ':paused.has(mode)?'已暂停 ':state.failed?'待重试 ':'已有 ')+state.percent+'%';
       slot.style.setProperty('--download',state.percent+'%');
     }
   }
   if(dialog.open){
     const {percent,bytes,total,complete,group,failed,count,size}=status[view];
     const busy=active.has(view),isPaused=paused.has(view);
     dialog.dataset.mode=view;
     dialog.toggleAttribute('data-active',busy);
     $('assetNormal').setAttribute('aria-pressed',String(view==='normal'));
     $('assetEndless').setAttribute('aria-pressed',String(view==='endless'));
     $('assetPercent').textContent=percent+'%';
     $('assetMeter').setAttribute('aria-valuenow',percent);
     $('assetMeter').style.setProperty('--download',percent+'%');
     $('assetBytes').textContent=mb(bytes)+' / '+mb(total);
     $('assetCount').textContent=count+' / '+size+' 项';
     const label=complete?'下载完成':busy?offline?'等待联网':'正在下载':failed?'部分失败':isPaused?'已暂停':bytes?'已有部分':'未下载';
     if($('assetState').textContent!==label)$('assetState').textContent=label;
     for(const [type,[n,max]] of Object.entries(group))$('asset-'+type).textContent=n+' / '+max;
     const toggle=$('assetToggle');
     toggle.disabled=clearing||complete;
     toggle.textContent=complete?'已完成':busy?'暂停下载':failed?'重试下载':isPaused?'继续下载':'开始下载';
     $('assetMinimize').textContent=complete?'继续游戏':'收起到菜单';
     $('assetHint').textContent=busy&&offline?'已断网，联网后自动继续。可先收起。':!storage?'当前浏览器仅在本页保留素材。':complete?(entry?'本模式可离线游玩。':'本模式素材已备齐。'):
       !busy&&failed?failed+' 项未能保存，可重试或先玩。':busy?'收起后继续下载，可在菜单查看进度。':
       '共用素材已计入，还需下载 '+mb(total-bytes)+'。';
     if(complete&&after&&view===current&&!closeTimer)closeTimer=setTimeout(()=>minimize(),650);
   }
   if(!$('cachePanel'))return;
   const choices=selected(),have=choices.filter(f=>saved.has(f)).length,complete=have===choices.length;
   const all=$('cacheAll'),clear=$('cacheClear');
   $('cacheState').textContent=storage?'素材缓存':'本页临时素材';
   $('cacheSize').textContent=mb([...saved].reduce((n,f)=>n+f[1],0));
   all.textContent=active.size?'停止缓存':complete?'已全部缓存':'缓存全部';
   all.disabled=clearing||complete&&!active.size;
   clear.disabled=clearing||(!saved.size&&!active.size);
   const note=msg||(active.size?(offline?'等待联网 ':'正在缓存 ')+have+' / '+choices.length+'，可继续游戏。':
     complete?(entry?'可离线游玩，':'素材已备好，')+'两首配乐均为 '+rate+' kbps。':
     '两种模式还需 '+mb(choices.reduce((n,f)=>n+(saved.has(f)?0:f[1]),0))+'。清理不影响存档。');
   if($('cacheNote').textContent!==note)$('cacheNote').textContent=note;
 }
 function minimize(resume=true){
   opening++;clearTimeout(closeTimer);closeTimer=0;
   const next=after;after=null;
   if(dialog.open)dialog.close();
   if(resume)next?.();
 }
 function open(mode=current,next=null){
   view=mode;after=next;
   if($('sheet').open)$('sheet').close();
   dialog.showModal();draw();
   $('assetMinimize').focus({preventScroll:true});
 }
 function enter(mode,next){
   current=mode;
   if(seen.has(mode)||location.protocol==='file:'){pump();next();return}
   seen.add(mode);
   const id=++opening;
   // 存储初始化异常时按需入席；手动点菜单仍可在本页下载完整素材包。
   const fallback=setTimeout(()=>{if(id===opening){opening++;next()}},450);
   init.then(()=>{
     if(id!==opening)return;
     clearTimeout(fallback);
     if(!storage||paused.has(mode)||pack(mode).every(f=>saved.has(f))){next();return}
     start(mode);open(mode,next);
   });
 }
 function select(mode){
   clearTimeout(closeTimer);closeTimer=0;view=mode;draw();
 }
 $('assetNormal').onclick=()=>select('normal');
 $('assetEndless').onclick=()=>select('endless');
 $('assetToggle').onclick=()=>{
   if(active.delete(view)){paused.add(view);pump()}
   else{start(view);retry()}
   draw();
 };
 $('assetMinimize').onclick=()=>minimize();
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();minimize()});
 dialog.addEventListener('click',ev=>{
   if(ev.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)minimize();
 });
 window.addEventListener('offline',()=>{offline=true;pump()});
 window.addEventListener('online',()=>{
   offline=false;
   for(const mode of active)for(const f of pack(mode))missed.delete(f);
   pump();
 });
 async function action(a){
   await init;
   if(clearing)return;
   if(a==='cacheAll'){
     if(active.size){
       for(const mode of active)paused.add(mode);
       stop();msg='已停止，保存的素材仍可使用。';
     }else for(const mode of modes)start(mode);
   }else if(a==='cacheClear'){
     stop();serial++;clearing=true;missed.clear();paint();
     try{
       if(storage){await caches.delete(name);storage=await caches.open(name)}
       memory.clear();saved.clear();
       msg='已清理素材，保留进度和本机替换音轨。';
     }catch{msg='清理失败，请稍后重试。'}
     clearing=false;
   }
   paint();
 }
 function menu(){
   paint();
   return '<button id="assetMenu" data-a="assets" aria-haspopup="dialog"><b>素材下载</b>'+
     '<span>普通 <small data-pack="normal"></small></span><span>无尽 <small data-pack="endless"></small></span><i>›</i></button>';
 }
 function panel(){
   return '<div id="cachePanel"><div class="cacheRead"><span id="cacheState">素材缓存</span><span id="cacheSize"></span></div>'+
     '<div class="cacheChoices"><button id="cacheAll" data-a="cacheAll">缓存全部</button><button id="cacheClear" data-a="cacheClear">清理素材</button></div>'+
     '<small id="cacheNote" role="status"></small></div>';
 }
 return {read,put,panel,refresh,action,suspend,enter,open,menu,paint,minimize,get revision(){return serial},get available(){return !!storage}};
}
