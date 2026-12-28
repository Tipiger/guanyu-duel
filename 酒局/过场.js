'use strict';
// 可选的自有素材。见过场配置.js。队列不参与结算。
const cues=window.BANQUET_CUES||{};
function director(){
 const stage=document.getElementById('stage'),screen=document.getElementById('screen');
 const net=window.SGNetwork;
 let enabled=true,playing=[],music,revision=0,idle,context;
 try{enabled=localStorage.getItem('duel.sound')!=='off'}catch{}
 function unlock(){
   interacted=true;
   if(!enabled)return;
   try{
     const Context=window.AudioContext||window.webkitAudioContext;
     if(Context&&!context){
       context=new Context();
       context.addEventListener('statechange',()=>{
         if(allowed()&&interrupted())recoverAudio();
       });
       master=context.createGain();master.gain.value=volume;master.connect(context.destination);
       // 操作音持续很短，用独立增益让杯碰、翻牌在原曲的强奏处也清楚。
       effects=context.createGain();effects.gain.value=2.4;effects.connect(master);
       prompts=context.createGain();prompts.connect(master);
       if(clips.has('slide')||window.SGAUDIO.slide)decodeTrack('slide').catch(()=>{});
     }
     if(interrupted()&&!document.hidden)context.resume().catch(()=>{});
   }catch{}
   startTheme();
 }
 // 短促的非音乐击打音。所有波形在设备内生成。
 function sfx(type,side=0){
   if(!enabled||!context||context.state!=='running')return;
   try{
     const hit=(frequency,duration,level,delay=0,ratio=.95)=>{
       const o=context.createOscillator(),g=context.createGain(),t=context.currentTime+delay;
       o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(frequency*ratio,t+duration);
       g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(level,t+.003);
       g.gain.exponentialRampToValueAtTime(.00001,t+duration);
       o.connect(g);g.connect(effects);o.start(t);o.stop(t+duration+.005);
       o.onended=()=>{o.disconnect();g.disconnect()};
     };
     // 听箭只用噪声模拟风声和木靶的撞击，左右声道随落点移动。
     if(type==='unsheathe'){
       noise(.43,1350,5600,.072,2.7,side);
       noise(.59,3480,3140,.073,35,side,.095);
       noise(.09,680,260,.10,1.2,side,.32);
     }
     if(type==='arrow'){
       noise(.22,4600,720,.081,1.4,side);
       noise(.18,940,210,.19,2.8,side,.15);
     }
     if(type==='glass'){hit(1379,.36,.053,0,.998);hit(3131,.22,.016,.002,.998);hit(168,.095,.045,.007,.66)}
     if(type==='sweep')noise(.27,3800,250,.093);
     if(type==='paper')noise(.21,850,3900,.064);
     if(type==='pour'){noise(.58,1100,380,.085,.83);hit(295,.15,.029,.15,1.2);hit(236,.12,.031,.29,1.3)}
     if(type==='knife'){noise(.19,3100,340,.105);hit(1922,.31,.022,.07,.96)}
     if(type==='thud'){hit(101,.28,.12,0,.45);noise(.2,1900,380,.08)}
     if(type==='tap'){hit(409,.08,.048,0,.7);hit(816,.04,.014,0,.56)}
     if(type==='move'){for(let i=0;i<3;i++)hit(242+Math.random()*25,.095,.062,i*.067,.58)}
     if(type==='stamp'){hit(127,.23,.115,0,.45);hit(326,.082,.045,0,.49)}
   }catch{}
 }
 // 关羽之歌随单页离线运行。滑动变阻器只使用导入的原声。本机替换只在当前浏览器生效。
 // 常驻背景音乐有独立的播放器。短界面音、过场和跳过动画都不更改它的播放位置。
 let interacted=false,bed=null,runId=0,themeKey='theme',level=.52,paused=false;
 const positions={theme:0,remix:0};
 try{
   const saved=localStorage.getItem('duel.bgm.level');
   if(saved!=null&&Number.isFinite(+saved))level=Math.max(0,Math.min(1,+saved));
   paused=localStorage.getItem('duel.bgm.paused')==='yes';
 }catch{}
 // 台词只占一个声道。压低伴奏和桌面拟音，常驻曲的播放头始终向前。
 const voices=window.SGVOICES||{};
 const sayings=new Set(window.SGDATA.items.filter(item=>item.type==='T').map(item=>item.id));
 const replies=new Map(Object.entries(voices).filter(([,v])=>sayings.has(v.sg)).map(([key,v])=>[v.sg,key]));
 const replyKey=item=>replies.get(item?.id);
 let voice=null,voiceLevel=.90,silenceAt=0;
 try{
   const saved=localStorage.getItem('duel.voice.level');
   if(saved!==null&&Number.isFinite(+saved))voiceLevel=Math.max(0,Math.min(1,+saved));
 }catch{}
 function syncLevel(){
   const talking=!!voice?.node&&voiceLevel>0;
   const replay=document.getElementById('quoteVoice');
   if(replay&&!replay.hidden)replay.setAttribute('aria-pressed',String(talking&&voice.key===replay.dataset.key));
   const target=music?0:level*(talking ? .37 : 1);
   const ramp=talking ? .018 : .125;
   if(bed?.gain)bed.gain.gain.setTargetAtTime(target,context.currentTime,ramp);
   if(effects)effects.gain.setTargetAtTime(talking?1.25:2.4,context.currentTime,ramp);
   if(bed?.el){
     bed.el.muted=!enabled||!target||!volume;
     if(!bed.gain)bed.el.volume=volume*target;
   }
   if(prompts)prompts.gain.setTargetAtTime(talking ? .32 : 1,context.currentTime,ramp);
   if(bg?.tagName==='AUDIO')bg.volume=volume*cueLevel()*(talking ? .32 : 1);
 }
 function setVoiceLevel(n){
   voiceLevel=Math.max(0,Math.min(1,+n||0));
   try{localStorage.setItem('duel.voice.level',String(voiceLevel))}catch{}
   if(!voiceLevel)stopVoice();
   else if(voice?.gain)voice.gain.gain.setTargetAtTime(voiceLevel,context.currentTime,.016);
 }
 function stopVoice(){
   const old=voice;if(!old)return;
   voice=null;
   if(old.pending){clearTimeout(old.timer);net.waiting(old.key,false)}
   if(old.node){
     const now=context.currentTime;
     old.gain.gain.setTargetAtTime(.0001,now,.003);
     silenceAt=now+.016;
     try{old.node.stop(silenceAt)}catch{}
   }
   syncLevel();old.done?.(false);
 }
 // 先占位再解码。跳过、切关、静音或连续点试听都会令旧请求失效。
 function playVoice(key,done,manual=false,segment=null){
   const clip=voices[key];
   if(!clip||(!clip.audio&&!net)||!enabled||!volume||!voiceLevel||!master||document.hidden||playing.length)return 0;
   stopVoice();
   const entry=voice={key,done};
   const pending=!clip.audio;
   async function read(){
     if(pending){
       entry.pending=true;net.waiting(key,true);
       // 自动对白错过动作就略过。手动试听可一直等到成功、失败或再次点按。
       if(!manual)entry.timer=setTimeout(()=>{if(voice===entry)stopVoice()},600);
       const ok=await net.voice(key,manual);
       if(voice!==entry)return;
       clearTimeout(entry.timer);entry.pending=false;net.waiting(key,false,!ok&&manual);
       if(!ok)return;
     }
     return decodeTrack('voice/'+key);
   }
   read().then(buffer=>{
     if(voice!==entry)return;
     if(!buffer||!enabled||!volume||!voiceLevel||document.hidden){stopVoice();return}
     const node=context.createBufferSource(),gain=context.createGain();
     node.buffer=buffer;gain.gain.value=voiceLevel;node.connect(gain);gain.connect(master);
     Object.assign(entry,{node,gain});
     node.onended=()=>{
       node.disconnect();gain.disconnect();
       if(voice!==entry)return;
       voice=null;syncLevel();done?.(true);
     };
     // 切关和换试听都会先停旧句。即使新片段已缓存，也让上一句先淡出。
     syncLevel();
     const at=Math.max(context.currentTime,silenceAt);
     if(segment)node.start(at,segment[0],segment[1]-segment[0]);
     else node.start(at);
   }).catch(()=>{if(voice===entry)stopVoice()});
   // 还在等网络时不按整段对白的长度延迟结算。
   return pending&&!manual?1:segment?Math.round((segment[1]-segment[0])*1000):clip.ms;
 }
 function setLevel(n){
   level=Math.max(0,Math.min(1,+n||0));
   try{localStorage.setItem('duel.bgm.level',String(level))}catch{}
   syncLevel();
 }
 function position(){
   if(!bed)return positions[themeKey];
   if(bed.el)return bed.el.currentTime;
   if(!bed.node)return positions[themeKey];
   const elapsed=bed.startAt+context.currentTime-bed.at;
   return elapsed<bed.hi?elapsed:bed.lo+(elapsed-bed.hi)%(bed.hi-bed.lo);
 }
 function haltTheme(reset=false,fade=false){
   runId++;
   positions[themeKey]=reset?0:position();
   const old=bed;bed=null;
   if(!old)return;
   if(old.el){
     clearInterval(old.timer);old.el.ontimeupdate=old.el.onended=null;
     old.el.pause();old.el.removeAttribute('src');old.el.load();
     if(old.objectUrl)URL.revokeObjectURL(old.objectUrl);
   }
   if(fade&&old.node&&!old.el&&context.state==='running'){
     const now=context.currentTime;
     old.gain.gain.cancelScheduledValues(now);
     old.gain.gain.setTargetAtTime(0,now,.012);
     old.node.onended=()=>{old.node.disconnect();old.gain.disconnect()};
     old.node.stop(now+.075);return;
   }
   try{old.node?.stop()}catch{}
   old.node?.disconnect();old.gain?.disconnect();
 }
 // 《关羽之歌》原录音有自然的渐弱与渐强。只在解码后的尾部做等功率交叠。
 // 首遍从零播放。到尾部时开头已响过 1.90 秒，下一帧直接接回对应采样点。
 const overlap=1.90;
 function joinTheme(buffer){
   const n=Math.round(buffer.sampleRate*overlap),base=buffer.length-n;
   if(base<n)return;
   const out=new Float32Array(n),intro=new Float32Array(n);
   for(let i=0;i<n;i++){
     const t=Math.max(0,Math.min(1,(i/n-.14)/.72));
     out[i]=Math.cos(t*Math.PI/2);intro[i]=Math.sin(t*Math.PI/2);
   }
   for(let c=0;c<buffer.numberOfChannels;c++){
     const x=buffer.getChannelData(c);
     for(let i=0;i<n;i++)x[base+i]=x[base+i]*out[i]+x[i]*intro[i];
   }
 }
 function allowed(){return enabled&&!paused&&interacted&&!document.hidden}
 // 只在切换模式时换曲。保留两首歌各自的位置，手机只缓存当前背景乐的 PCM。
 function selectTheme(endless){
   const next=endless?'remix':'theme';
   if(themeKey===next)return;
   haltTheme(false,true);
   buffers.delete(themeKey);
   themeKey=next;
   startTheme();
 }
 async function startTheme(restart=false){
   if(restart)haltTheme(true);
   if(!allowed())return false;
   if(bed)return true;
   const key=themeKey;
   // 慢速网络下，玩家可能在内嵌音轨到达前就已入席。此时不创建空播放器。
   if(!clips.has(key)&&!window.SGAUDIO[key])return false;
   const track=clips.get(key)||(key==='remix'?remixLoop():null);
   const ticket=++runId,entry={},resumeAt=positions[key];
   bed=entry;
   const offset=track?.offset||0,end=track?.end||Infinity;
   // 带首播前奏的曲目从零开始，暂停时也可以停在循环区之前。
   const first=track?.intro?0:offset;
   const from=resumeAt>=first&&resumeAt<end?resumeAt:first;
   const current=()=>bed===entry&&ticket===runId&&allowed();
   try{
     const buffer=await decodeTrack(key);
     if(!current())return false;
     if(!buffer||!master)throw Error('native');
     const lo=track?Math.min(offset,Math.max(0,buffer.duration-.1)):overlap,hi=Math.min(end,buffer.duration);
     if(!(hi>lo))throw Error('empty loop');
     const node=context.createBufferSource(),gain=context.createGain();
     node.buffer=buffer;node.loop=true;node.loopStart=lo;node.loopEnd=hi;
     const at=context.currentTime,startAt=from<hi?from:lo;
     Object.assign(entry,{node,gain,at,startAt,lo,hi});
     node.connect(gain);gain.connect(master);gain.gain.value=0;syncLevel();
     node.start(at,startAt);
     return true;
   }catch{
     // 长音频和长视频用浏览器的原生音频通道播放，只读本机文件。
     if(!current())return false;
     const data=window.SGAUDIO[key];
     if(!track?.url&&data instanceof ArrayBuffer)entry.objectUrl=URL.createObjectURL(new Blob([data],{type:'audio/mpeg'}));
     const el=entry.el=new Audio(track?.url||entry.objectUrl||'data:audio/mpeg;base64,'+data);
     el.preload='auto';el.playsInline=true;
     el.loop=!track||offset===0&&Math.abs(end-track.duration)<.02;
     if(context&&master&&context.createMediaElementSource){
       try{
         entry.node=context.createMediaElementSource(el);entry.gain=context.createGain();
         entry.node.connect(entry.gain);entry.gain.connect(master);
       }catch{}
     }
     syncLevel();
     const wrap=()=>{
       if(!current()||el.loop||el.seeking)return;
       if(el.ended||el.currentTime>=end){
         el.currentTime=offset;
         if(el.paused)el.play().catch(()=>{if(current())haltTheme()});
       }
     };
     el.onended=el.ontimeupdate=wrap;
     if(!el.loop)entry.timer=setInterval(wrap,55);
     try{
       el.currentTime=from;
       await el.play();
       if(!current())return false;
       return true;
     }catch{if(bed===entry)haltTheme();return false}
   }
 }
 function pauseTheme(value){
   paused=!!value;
   try{localStorage.setItem('duel.bgm.paused',paused?'yes':'no')}catch{}
   if(paused)haltTheme();else return startTheme();
 }
 // 页面回到前台和系统释放音频的先后顺序不固定。复用当前循环，避免重复起播。
 const interrupted=()=>context?.state==='suspended'||context?.state==='interrupted';
 let retryAudio;
 function recoverAudio(){
   clearTimeout(retryAudio);
   if(!allowed())return;
   const delays=[150,400,900,1800];
   function attempt(){
     if(!allowed())return;
     const el=bed?.el;
     if(el?.paused)el.play().catch(()=>{});
     unlock();
     if(delays.length&&(interrupted()||el?.paused||!context))
       retryAudio=setTimeout(attempt,delays.shift());
   }
   attempt();
 }
 function visibility(){
   if(document.hidden){clearTimeout(retryAudio);stopVoice();haltTheme()}
   else recoverAudio();
 }
 window.addEventListener('pageshow',recoverAudio);
 window.addEventListener('focus',recoverAudio);
 // 部分浏览器只允许在用户手势中恢复，包括点在按钮以外的空白处。
 function retryOnGesture(){
   if(allowed()&&(interrupted()||bed?.el?.paused||!bed))recoverAudio();
 }
 document.addEventListener('pointerup',retryOnGesture,true);
 document.addEventListener('keydown',retryOnGesture,true);
 const clips=new Map(),clipNames={theme:'关羽之歌',remix:'换大盏 Remix',slide:'滑动变阻器'},limits={slide:12};
 const requests={theme:0,remix:0,slide:0},buffers=new Map(),decoding=new Map();
 let bg,requestDb;

 const dbReady=new Promise(resolve=>{
   try{
     requestDb=indexedDB.open('duel-audio-v1',1);
     requestDb.onupgradeneeded=()=>requestDb.result.createObjectStore('tracks');
     requestDb.onsuccess=()=>resolve(requestDb.result);
     requestDb.onerror=requestDb.onblocked=()=>resolve(null);
   }catch{resolve(null)}
 });
 // 只认导出时写入的整组 ID3v2.3 采样帧标记。无标签或不完整时沿用普通选段。
 function readThemeLoop(bytes,duration){
   if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<10)return;
   const u=new Uint8Array(bytes),view=new DataView(bytes);
   if(view.getUint32(0)!==0x49443303||u[5]!==0||u.subarray(6,10).some(b=>b>127))return;
   const limit=10+u.subarray(6,10).reduce((n,b)=>n*128+b,0);
   if(limit>u.length||limit>65536)return;
   const marks={};
   for(let i=10;i+10<=limit&&u[i];){
     const size=view.getUint32(i+4),next=i+10+size;
     if(!size||next>limit)return;
     // TXXX，编码 0，字段名和数值都是 ASCII。
     if(view.getUint32(i)===0x54585858&&!view.getUint16(i+8)&&!u[i+10]&&size<=40){
       const hit=/^LOOP(START|END|LENGTH|RATE)\0(\d{1,10})\0?$/.exec(String.fromCharCode(...u.subarray(i+11,next)));
       if(hit)marks[hit[1]]=Number(hit[2]);
     }
     i=next;
   }
   const {START:s,END:e,LENGTH:n,RATE:r}=marks;
   if(r>=8000&&r<=192000&&s>0&&n>=r*.1&&e-s===n&&(duration===undefined||Math.abs(e/r-duration)<.15))
     return {start:s/r,end:e/r};
 }
 // 定稿游戏 MP3 的 ID3v2.3 标记已按采样帧对齐。只读标签，避免普通局预解码整首 Remix。
 let builtInRemix;
 function remixLoop(){
   if(builtInRemix)return builtInRemix;
   const prefix=window.SGAUDIO.remix?.slice(0,4*Math.ceil(65536/3));
   if(!prefix)return null;
   const intro=readThemeLoop(prefix instanceof ArrayBuffer?prefix:Uint8Array.from(atob(prefix),c=>c.charCodeAt(0)).buffer);
   if(intro)builtInRemix={intro,offset:intro.start,end:intro.end,duration:intro.end};
   return builtInRemix;
 }
 function bind(key,file,duration=0,buffer=null,bytes=null){
   if(key===themeKey)haltTheme(true);
   else if(key==='slide')stopTrack();
   else positions[key]=0;
   if(clips.has(key))URL.revokeObjectURL(clips.get(key).url);
   clips.delete(key);buffers.delete(key);decoding.delete(key);
   if(file){
     const intro=key!=='slide'?readThemeLoop(bytes,buffer?.duration??duration):null;
     if(intro)duration=intro.end;
     const item={file,url:URL.createObjectURL(file),name:file.name||clipNames[key],duration,intro,offset:intro?.start??0,end:Math.min(duration,limits[key]||Infinity)};
     item.max=Number.isFinite(duration)?Math.max(0,Math.floor((duration-.1)*100)/100):0;
     clips.set(key,item);
     if(key===themeKey||key==='slide'){
       if(buffer)buffers.set(key,{item,buffer});
       else if(context)decodeTrack(key).catch(()=>{});
     }
   }
 }
 function saveRange(key){
   const item=clips.get(key);
   if(key===themeKey){
     haltTheme(true);positions[key]=item.offset;startTheme();
   }else if(key==='slide')stopTrack(.05);
   try{localStorage.setItem('duel.cue.'+key,JSON.stringify([item.name,item.file.size,item.offset,item.end]))}catch{}
 }
 // 面板只显示两位小数。恢复默认值时保留曲目精确到帧的接缝。
 function cueTime(value,mark){
   const t=Math.round((Number(value)||0)*100)/100;
   return mark!=null&&Math.round(mark*100)/100===t?mark:t;
 }
 function setOffset(key,value,save=true){
   const item=clips.get(key);if(!item)return 0;
   const max=key!=='slide'?Math.min(item.max,Math.max(0,item.end-.10)):item.max;
   item.offset=Math.min(max,Math.max(0,cueTime(value,item.intro?.start)));
   if(key==='slide'){
     if(item.end<item.offset+.1)item.end=Math.min(item.duration,item.offset+limits.slide);
     item.end=Math.min(item.end,item.offset+limits.slide);
   }
   if(save)saveRange(key);return item.offset;
 }
 function setEnd(value,save=true,key=themeKey){
   const item=clips.get(key);if(!item)return 0;
   item.end=Math.min(item.duration,item.offset+(limits[key]||Infinity),Math.max(item.offset+.10,cueTime(value,item.intro?.end)));
   if(save)saveRange(key);return item.end;
 }
 const ready=dbReady.then(db=>Promise.all(Object.keys(clipNames).map(key=>new Promise(done=>{
   if(!db)return done();
   try{
     const req=db.transaction('tracks').objectStore('tracks').get(key);
     req.onerror=()=>done();
     req.onsuccess=()=>{
       const r=req.result;
       if(!r||requests[key])return done();
       try{
         // 兼容此前已存的 File。WebKit 的临时会话不能持久化 Blob，改存原始字节。
         const file=r instanceof Blob?r:new File([r.bytes],r.name,{type:r.type});
         bind(key,file,r.duration,null,r.bytes);
         const [name,size,offset,end]=JSON.parse(localStorage.getItem('duel.cue.'+key)||'[]');
         if(name===file.name&&size===file.size){setOffset(key,offset,false);if(end)setEnd(end,false,key)}
       }catch{}
       done();
     };
   }catch{done()}
 })))).then(()=>{if(interacted)startTheme()});
 let volume=.70,master,effects,prompts,token=0;
 try{const raw=localStorage.getItem('duel.volume');if(raw!==null&&Number.isFinite(+raw))volume=Math.max(0,Math.min(1,Number(raw)))}catch{}
 function setVolume(value){
   volume=value;
   if(!volume)stopVoice();
   try{localStorage.setItem('duel.volume',String(value))}catch{}
   if(master)master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.016);
   syncLevel();
   for(const el of playing)el.volume=volume*Number(el.dataset.level||1);
   if(music)music.volume=volume*Number(music.dataset.level||1);
 }
 async function decodeTrack(key){
   if(!context)return;
   const override=clips.get(key);
   const audio=key.startsWith('voice/')?voices[key.slice(6)]?.audio:window.SGAUDIO[key];
   if(!override&&!audio)return;
   // 长录音交给浏览器按需读取，避免一次解码数分钟 PCM 占满手机内存。
   if(override&&(override.duration>125||override.file.size>32*1024*1024))return;
   const cached=buffers.get(key);
   if(cached&&cached.item===override){
     if(key.startsWith('voice/')){buffers.delete(key);buffers.set(key,cached)}
     return cached.buffer;
   }
   if(decoding.has(key))return decoding.get(key);
   const job=readAudio(key,override,audio);decoding.set(key,job);
   try{return await job}finally{if(decoding.get(key)===job)decoding.delete(key)}
 }
 async function readAudio(key,override,audio){
   let data;
   if(override)data=await override.file.arrayBuffer();
   else if(audio instanceof ArrayBuffer)data=audio.slice(0);
   else{
     const raw=atob(audio),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     data=bytes.buffer;
   }
   const buffer=await context.decodeAudioData(data);
   if(key==='theme'&&!override)joinTheme(buffer);
   if(clips.get(key)===override&&(!(key in positions)||key===themeKey&&(override||audio===window.SGAUDIO[key]))){
     buffers.set(key,{item:override,buffer});
     // 试听整本台词时，手机只保留最近 12 段解码后的对白。常驻音乐和自选音轨不淘汰。
     if(key.startsWith('voice/')){
       const speech=[...buffers.keys()].filter(k=>k.startsWith('voice/'));
       if(speech.length>12)buffers.delete(speech[0]);
     }
   }
   return buffer;
 }
 function stopTrack(fade=0){
   token++;
   if(!bg)return;
   const current=bg;bg=null;
   if(current.tagName==='AUDIO'){current.pause();current.removeAttribute('src');current.load();return}
   try{
     const now=context.currentTime;
     current.gain.gain.cancelScheduledValues(now);current.gain.gain.setTargetAtTime(.0001,now,Math.max(.004,fade*.25));
     current.node.stop(now+fade+.019);
   }catch{}
 }
 const cueLevel=()=>clips.has('slide') ? .49 : .93;
 async function playTrack(key){
   if(key==='theme'){
     paused=false;try{localStorage.setItem('duel.bgm.paused','no')}catch{}
     return startTheme(true);
   }
   if(!enabled||!clipNames[key]||!volume||!clips.has(key)&&!window.SGAUDIO[key])return false;
   stopTrack(.08);const ticket=token;
   const clip=clips.get(key),offset=clip?.offset||0,duration=clip?Math.min(limits[key],clip.end-offset):limits[key];
   try{
     const buffer=await decodeTrack(key);
     if(ticket!==token||!enabled)return false;
     if(!buffer||!master)throw Error('audio');
     const node=context.createBufferSource(),gain=context.createGain(),t=context.currentTime;
     const from=Math.min(offset,Math.max(0,buffer.duration-.05));
     const end=t+Math.min(buffer.duration-from,duration),level=cueLevel();
     node.buffer=buffer;node.connect(gain);gain.connect(prompts);
     gain.gain.setValueAtTime(.0001,t);
     gain.gain.linearRampToValueAtTime(level,Math.min(t+.025,end));
     gain.gain.setValueAtTime(level,Math.max(t+.025,end-.18));
     gain.gain.linearRampToValueAtTime(.0001,end);
     node.onended=()=>{if(bg?.node===node)bg=null;node.disconnect();gain.disconnect()};
     bg={node,gain,key};node.start(t,from);node.stop(end);
     return true;
   }catch{
     if(ticket!==token||!enabled)return false;
     const a=bg=new Audio(clip?.url||'data:audio/mpeg;base64,'+window.SGAUDIO[key]);
     a.volume=volume*cueLevel()*(voice?.node ? .32 : 1);a.currentTime=offset;
     a.onended=()=>{if(bg===a)stopTrack()};
     try{await a.play();setTimeout(()=>{if(bg===a)stopTrack()},duration*1000);return true}catch{if(bg===a)stopTrack();return false}
   }
 }
 function tension(){return playTrack('slide')}

 async function attach(key,file){
   if(!(key in clipNames))return false;
   const serial=++requests[key],cap=32*1024*1024;
   let duration=0,record=null,buffer=null;
   if(file){
     const check=new Audio(),url=URL.createObjectURL(file);
     try{
       await new Promise((ok,fail)=>{
         const timer=setTimeout(()=>fail(Error('读取超时，请更换音频。')),11000);
         check.onloadedmetadata=()=>{clearTimeout(timer);duration=check.duration;ok()};
         check.onerror=()=>{clearTimeout(timer);fail(Error('无法读取音轨，请改用浏览器可播放的音频或视频。'))};
         check.preload='metadata';check.src=url;
       });
       if(!Number.isFinite(duration)||duration<.1)throw Error('音轨时长无效，请重新选取。');
       // WebKit 在 loadedmetadata 时可能还没填充 audioTracks。短视频直接核验解码结果。
     }finally{check.onloadedmetadata=check.onerror=null;check.removeAttribute('src');URL.revokeObjectURL(url)}
     if(file.size<=cap){
       record={bytes:await file.arrayBuffer(),type:file.type,name:file.name,duration};
       if(duration<=125&&context){
         try{buffer=await context.decodeAudioData(record.bytes.slice(0))}
         catch{if(file.type.startsWith('video/'))throw Error('未能读出视频音轨，请确认有声音或改用音频文件。')}
       }
     }
   }
   if(serial!==requests[key])return false;
   try{localStorage.removeItem('duel.cue.'+key)}catch{}
   bind(key,file,duration,buffer,record?.bytes);
   if(key===themeKey){
     if(file){paused=false;try{localStorage.setItem('duel.bgm.paused','no')}catch{}}
     startTheme();
   }
   const db=await dbReady;if(!db||serial!==requests[key])return false;
   return new Promise(ok=>{
     try{
       const tx=db.transaction('tracks','readwrite');
       const tracks=tx.objectStore('tracks');if(record)tracks.put(record,key);else tracks.delete(key);
       tx.oncomplete=()=>ok(!file||!!record);tx.onabort=tx.onerror=()=>ok(false);
     }catch{ok(false)}
   })
 }
 function noise(seconds,band,end,level=0.045,q=1.6,pan=0,delay=0){
   if(!enabled||context?.state!=='running')return null;
   const t=context.currentTime+delay,source=context.createBufferSource();
   const buf=context.createBuffer(1,Math.ceil(seconds*context.sampleRate),context.sampleRate);
   const output=buf.getChannelData(0);
   for(let i=0;i<output.length;i++)output[i]=Math.random()*2-1;
   source.buffer=buf;const filter=context.createBiquadFilter(),vol=context.createGain();
   filter.type='bandpass';filter.Q.value=q;
   filter.frequency.setValueAtTime(band,t);filter.frequency.exponentialRampToValueAtTime(end,t+seconds);
   vol.gain.setValueAtTime(.0001,t);vol.gain.linearRampToValueAtTime(level,t+.012);
   vol.gain.exponentialRampToValueAtTime(.0001,t+seconds);
   source.connect(filter);filter.connect(vol);
   const stereo=pan&&context.createStereoPanner?context.createStereoPanner():null;
   if(stereo){stereo.pan.value=pan*.91;vol.connect(stereo);stereo.connect(effects)}
   else vol.connect(effects);
   source.start(t);source.onended=()=>{source.disconnect();filter.disconnect();vol.disconnect();stereo?.disconnect()};
   return {filter,source,vol};
 }
 let release,scene;
 function clear(el){
   el.onended=el.onerror=null;el.pause();el.removeAttribute('src');el.load();
 }
 function finish(){
   clearTimeout(idle);screen.replaceChildren();stage.hidden=true;
   for(const el of playing)clear(el);
   playing=[];
   release?.();release=null;scene=null;
 }
 function stop(keepMusic=false){
   revision++;finish();stopVoice();
   if(!keepMusic&&music){clear(music);music=null;syncLevel()}
 }
 function run(e,phase){
   const queue=[phase,e?.id].flatMap(k=>k&&Array.isArray(cues[k])?cues[k]:[]).filter(c=>c&&typeof c.url==='string'&&c.url&&['voice','sfx','music','video','cutout'].includes(c.type));
   if(!queue.length)return;
   stop(true);const token=revision;
   if(queue.some(c=>['video','cutout'].includes(c.type)||c.wait))scene=new Promise(resolve=>{release=resolve});
   const step=()=>{
     if(revision!==token)return;
     clearTimeout(idle);screen.replaceChildren();stage.hidden=true;
     const c=queue.shift();if(!c){finish();return}
     const visual=['cutout','video'].includes(c.type);
     if(!visual&&!enabled){step();return}
     const el=document.createElement(visual?'video':'audio');
     const level=Number.isFinite(c.volume)?Math.max(0,Math.min(1,c.volume)):1;
     el.dataset.level=level;el.playsInline=true;el.muted=!enabled;el.volume=volume*level;el.src=c.url;
     if(c.type==='music'){
       if(music)clear(music);
       music=el;el.loop=true;syncLevel();el.play().catch(()=>{if(music===el){music=null;syncLevel()}});step();return;
     }
     playing.push(el);
     if(visual){stage.hidden=false;stage.className=c.type;screen.append(el)}
     let done=false;const next=()=>{if(done||revision!==token)return;done=true;el.pause();step()};
     el.onended=el.onerror=next;idle=setTimeout(next,Math.min(90000,Math.max(150,Number(c.timeout)||12000)));
     el.play().catch(next);
   };
   step();
 }
 function toggle(){
   enabled=!enabled;if(enabled)unlock();else{stopVoice();stopTrack();haltTheme()}
   if(master)master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.007);
   for(const p of playing)p.muted=!enabled;
   if(music)music.muted=!enabled;
   try{localStorage.setItem('duel.sound',enabled?'on':'off')}catch{}
 }
 return {run,stop,toggle,sfx,unlock,clips,clipNames,limits,attach,playTrack,stopTrack,tension,setVolume,setOffset,setEnd,setLevel,pauseTheme,visibility,ready,
   selectTheme,get themeKey(){return themeKey},trackReady(replacing=false){
     if(replacing&&!clips.has(themeKey)){
       // 切音质时等新文件到齐才接管，保留正在播放的时间点和暂停状态。
       haltTheme(false,true);buffers.delete(themeKey);decoding.delete(themeKey);
     }
     return startTheme();
   },
   voices,replyKey,playVoice,stopVoice,setVoiceLevel,get voiceLevel(){return voiceLevel},get voiceKey(){return voice?.key},
   get unlocked(){return !!master&&interacted&&enabled&&volume>0&&voiceLevel>0},
   get level(){return level},get paused(){return paused},get scene(){return scene},get volume(){return volume},get enabled(){return enabled}};
}
