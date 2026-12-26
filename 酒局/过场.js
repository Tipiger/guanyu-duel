'use strict';
// 可选的自有素材。见过场配置.js。队列不参与结算。
const cues=window.BANQUET_CUES||{};
function director(){
 const stage=document.getElementById('stage'),screen=document.getElementById('screen');
 let enabled=true,playing=[],music,revision=0,idle,context;
 try{enabled=localStorage.getItem('duel.sound')!=='off'}catch{}
 function unlock(){
   if(!enabled)return;
   try{
     const Context=window.AudioContext||window.webkitAudioContext;
     if(Context&&!context){
       context=new Context();master=context.createGain();master.gain.value=volume;master.connect(context.destination);
       for(const key in clipNames)decodeTrack(key).catch(()=>{});
     }
     if(context?.state==='suspended')context.resume().catch(()=>{});
   }catch{}
 }
 // 短促的非音乐击打音。所有波形在设备内生成。
 function sfx(type){
   if(!enabled||!context||context.state!=='running')return;
   try{
     const hit=(frequency,duration,level,delay=0,ratio=.95)=>{
       const o=context.createOscillator(),g=context.createGain(),t=context.currentTime+delay;
       o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(frequency*ratio,t+duration);
       g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(level,t+.003);
       g.gain.exponentialRampToValueAtTime(.00001,t+duration);
       o.connect(g);g.connect(master);o.start(t);o.stop(t+duration+.005);
       o.onended=()=>{o.disconnect();g.disconnect()};
     };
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
 // 声音设置保存在当前浏览器，默认不含外部音频，也不会发起任何上传。
 const clips=new Map(),clipNames={theme:'关羽之歌',slide:'滑动变阻器'},limits={theme:6.5,slide:1.55};
 const requests={theme:0,slide:0},buffers=new Map(),decoding=new Map();
 let bg,requestDb;
 const dbReady=new Promise(resolve=>{
   try{
     requestDb=indexedDB.open('duel-audio-v1',1);
     requestDb.onupgradeneeded=()=>requestDb.result.createObjectStore('tracks');
     requestDb.onsuccess=()=>resolve(requestDb.result);
     requestDb.onerror=requestDb.onblocked=()=>resolve(null);
   }catch{resolve(null)}
 });
 function bind(key,file,duration=0){
   if(clips.has(key))URL.revokeObjectURL(clips.get(key).url);
   clips.delete(key);buffers.delete(key);decoding.delete(key);
   if(file){
     const item={file,url:URL.createObjectURL(file),name:file.name||clipNames[key],duration,offset:0};
     item.max=Number.isFinite(duration)?Math.max(0,Math.floor((duration-.1)*100)/100):0;
     clips.set(key,item);
     if(context)decodeTrack(key).catch(()=>{});
   }
 }
 function setOffset(key,value,save=true){
   const item=clips.get(key);if(!item)return 0;
   item.offset=Math.min(item.max,Math.max(0,Math.round((Number(value)||0)*100)/100));
   if(save){
     stopTrack(.05);
     try{localStorage.setItem('duel.cue.'+key,JSON.stringify([item.name,item.file.size,item.offset]))}catch{}
   }
   return item.offset;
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
         bind(key,file,r.duration);
         const [name,size,offset]=JSON.parse(localStorage.getItem('duel.cue.'+key)||'[]');
         if(name===file.name&&size===file.size)setOffset(key,offset,false);
       }catch{}
       done();
     };
   }catch{done()}
 }))));
 let volume=.70,master,token=0;
 try{const raw=localStorage.getItem('duel.volume');if(raw!==null&&Number.isFinite(+raw))volume=Math.max(0,Math.min(1,Number(raw)))}catch{}
 function setVolume(value){
   volume=value;
   try{localStorage.setItem('duel.volume',String(value))}catch{}
   if(master)master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.016);
   if(bg?.tagName==='AUDIO')bg.volume=volume*.66;
   for(const el of playing)el.volume=volume*Number(el.dataset.level||1);
   if(music)music.volume=volume*Number(music.dataset.level||1);
 }
 async function decodeTrack(key){
   if(!context)return;
   const override=clips.get(key);
   // 长录音交给浏览器按需读取，避免一次解码数分钟 PCM 占满手机内存。
   if(override&&(override.duration>90||override.file.size>6*1024*1024))return;
   if(buffers.get(key)?.item===override&&buffers.has(key))return buffers.get(key).buffer;
   if(decoding.has(key))return decoding.get(key);
   const job=readAudio(key,override);decoding.set(key,job);
   try{return await job}finally{if(decoding.get(key)===job)decoding.delete(key)}
 }
 async function readAudio(key,override){
   let data;
   if(override)data=await override.file.arrayBuffer();
   else{
     const raw=atob(window.SGAUDIO[key]),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     data=bytes.buffer;
   }
   const buffer=await context.decodeAudioData(data);
   if(clips.get(key)===override)buffers.set(key,{item:override,buffer});return buffer;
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
 async function playTrack(key,preview=false){
   if(!enabled||!clipNames[key]||!volume)return false;
   stopTrack(.08);const ticket=token;
   const clip=clips.get(key),duration=limits[key],offset=clip?.offset||0;
   try{
     const buffer=await decodeTrack(key);
     if(ticket!==token||!enabled)return false;
     if(!buffer||!master)throw Error('audio');
     const node=context.createBufferSource(),gain=context.createGain(),t=context.currentTime;
     const from=Math.min(offset,Math.max(0,buffer.duration-.05));
     const end=t+Math.min(buffer.duration-from,duration),level=key==='theme'?.65:.49;
     node.buffer=buffer;node.connect(gain);gain.connect(master);
     gain.gain.setValueAtTime(.0001,t);
     gain.gain.linearRampToValueAtTime(level,Math.min(t+.025,end));
     gain.gain.setValueAtTime(level,Math.max(t+.025,end-(key==='theme'?.45:.18)));
     gain.gain.linearRampToValueAtTime(.0001,end);
     node.onended=()=>{if(bg?.node===node)bg=null;node.disconnect();gain.disconnect()};
     bg={node,gain,key};node.start(t,from);node.stop(end);
     return true;
   }catch{
     if(ticket!==token||!enabled)return false;
     const a=bg=new Audio(clip?.url||'data:audio/mpeg;base64,'+window.SGAUDIO[key]);
     a.volume=volume*.66;a.currentTime=offset;
     a.onended=()=>{if(bg===a)stopTrack()};
     try{await a.play();setTimeout(()=>{if(bg===a)stopTrack()},duration*1000);return true}catch{if(bg===a)stopTrack();return false}
   }
 }
 function tension(){return playTrack('slide')}

 async function attach(key,file){
   if(!(key in clipNames))return false;
   stopTrack();const serial=++requests[key];let duration=0,record=null;
   if(file){
     if(file.size>32*1024*1024)throw Error('音频超过32 MB，请选择更短的片段。');
     const check=new Audio(),url=URL.createObjectURL(file);
     try{
       await new Promise((ok,fail)=>{
         const timer=setTimeout(()=>fail(Error('读取超时，请更换音频。')),8000);
         check.onloadedmetadata=()=>{clearTimeout(timer);duration=check.duration;ok()};
         check.onerror=()=>{clearTimeout(timer);fail(Error('无法播放，请使用本机可播放的音频文件。'))};
         check.preload='metadata';check.src=url;
       });
     }finally{check.onloadedmetadata=check.onerror=null;check.removeAttribute('src');URL.revokeObjectURL(url)}
     record={bytes:await file.arrayBuffer(),type:file.type,name:file.name,duration};
   }
   if(serial!==requests[key])return false;
   try{localStorage.removeItem('duel.cue.'+key)}catch{}
   bind(key,file,duration);
   const db=await dbReady;if(!db)return false;
   return new Promise(ok=>{
     try{
       const tx=db.transaction('tracks','readwrite');
       const tracks=tx.objectStore('tracks');if(file)tracks.put(record,key);else tracks.delete(key);
       tx.oncomplete=()=>ok(true);tx.onabort=tx.onerror=()=>ok(false);
     }catch{ok(false)}
   })
 }
 function noise(seconds,band,end,level=0.045,q=1.6){
   if(!enabled||context?.state!=='running')return null;
   const t=context.currentTime,source=context.createBufferSource();
   const buf=context.createBuffer(1,Math.ceil(seconds*context.sampleRate),context.sampleRate);
   const output=buf.getChannelData(0);
   for(let i=0;i<output.length;i++)output[i]=Math.random()*2-1;
   source.buffer=buf;const filter=context.createBiquadFilter(),vol=context.createGain();
   filter.type='bandpass';filter.Q.value=q;
   filter.frequency.setValueAtTime(band,t);filter.frequency.exponentialRampToValueAtTime(end,t+seconds);
   vol.gain.setValueAtTime(.0001,t);vol.gain.linearRampToValueAtTime(level,t+.012);
   vol.gain.exponentialRampToValueAtTime(.0001,t+seconds);
   source.connect(filter);filter.connect(vol);vol.connect(master);
   source.start();source.onended=()=>{source.disconnect();filter.disconnect();vol.disconnect()};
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
   revision++;finish();
   if(!keepMusic&&music){clear(music);music=null}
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
       music=el;el.loop=true;el.play().catch(()=>{});step();return;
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
   enabled=!enabled;if(enabled)unlock();else{stopTrack()}
   if(master)master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.007);
   for(const p of playing)p.muted=!enabled;
   if(music)music.muted=!enabled;
   try{localStorage.setItem('duel.sound',enabled?'on':'off')}catch{}
 }
 return {run,stop,toggle,sfx,unlock,clips,clipNames,limits,attach,playTrack,stopTrack,tension,setVolume,setOffset,ready,get scene(){return scene},get volume(){return volume},get enabled(){return enabled}};
}
