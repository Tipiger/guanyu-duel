'use strict';
// 规则在 engine 中执行一次。这个队列只使用已提交的杯位，允许随时跳过或中断。
function makeTimeline({$,art,media,esc,pouchIcon,reduced,speed,stage,render,cup,stats,checkpoint,current}){
 const aborted=Symbol('已取消'),ids=[0,1,2];
 const at=i=>document.querySelector('.tray [data-a="cup'+i+'"]');
 const part=(i,cls)=>at(i)?.querySelector(cls);
 const bowl=i=>part(i,'.bowl');
 const center=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
 const xy=(x,y,r=0,k=1)=>'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+k+')';
 const roundSound=new WeakMap();
 const spoken=new WeakMap();
 const kitSpoken=new WeakSet();
 // 原有马超对白的四个声段。图鉴仍整句试听，对局按实际确认的出牌次序播放。
 const shouts=[[.05,1.06],[1.86,2.82],[3.02,4.04],[4.12,5.68]];
 // 只记录实际开播的动作。换酒、取消选牌、再点一次同一条规则都不重置。
 function say(s,key,done,segment=null){
   if(!key||document.hidden)return 0;
   let memo=spoken.get(s);
   if(!memo||memo.round!==s.round){
     memo={round:s.round,keys:new Set(),general:memo?.general};
     spoken.set(s,memo);
   }
   const token=segment||key;
   if(memo.keys.has(token))return 0;
   // 「谁的部将」只在没别的台词的一轮收尾，不连续两轮重复。
   if(key==='general'&&(memo.keys.size||memo.general===s.round-1))return 0;
   const duration=media.playVoice(key,done,false,segment);
   if(duration){
     memo.keys.add(token);
     if(key==='general')memo.general=s.round;
   }
   return duration;
 }
 function opening(s){
   if(s.round===1&&['SG024','SG152','SG050'].includes(s.pouch?.id)&&!kitSpoken.has(s)){
     if(say(s,media.replyKey(s.pouch))){kitSpoken.add(s);return}
   }
   if(!s.trial&&!s.challenge&&!media.voiceKey&&!['dragon','pioneer'].includes(s.ev))say(s,media.replyKey(s.say));
 }
 let live=null,intros=[];
 function wipe(){
   for(const a of intros)a.cancel();intros=[];
   $('still').hidden=true;$('still').replaceChildren();delete $('still').dataset.source;$('edict').classList.remove('trigger');
   $('hold').hidden=true;$('hold').textContent='定格';$('hold').setAttribute('aria-pressed','false');
   $('moving').replaceChildren();$('barrier').hidden=true;
   document.body.classList.remove('busy');delete document.body.dataset.anim;
   $('table').removeAttribute('aria-busy');
 }
 function stop(){
   if(live){live.halt=true;skip();for(const a of live.hold)a.cancel();live=null}
   wipe();
 }
 function jump(t){
   t.skip=true;t.fast=true;t.paused=false;t.unfreeze?.();
   for(const a of t.now){try{a.finish()}catch{a.cancel()}}
   for(const resume of t.waits)resume();
 }
 function skip(){if(live){jump(live);media.stopTrack(.06);media.stopVoice()}}
 // 定格仅延长人物卡和锦囊的停留，已确认的杯位和计分不重新执行。
 function hold(){
   if(!live||live.skip||$('still').hidden)return;
   live.paused=!live.paused;
   $('hold').textContent=live.paused?'继续':'定格';
   $('hold').setAttribute('aria-pressed',String(live.paused));
   if(!live.paused)live.unfreeze?.();
 }
 function lock(){
   stop();
   const token=live={halt:false,skip:reduced()||document.hidden,now:new Set(),hold:new Set(),waits:new Set()};
   $('barrier').hidden=token.skip;
   document.body.classList.add('busy');$('table').setAttribute('aria-busy','true');
   return token;
 }
 function unlock(t){
   if(live!==t)return false;
   for(const a of t.hold)a.cancel();
   live=null;wipe();return true;
 }
 function start(s){
   if(reduced())return;
   ids.forEach(i=>{
     const el=bowl(i);if(!el)return;
     intros.push(el.animate([{opacity:0,transform:xy((1-i)*47,-30,12-i*10,.77)},{opacity:1,transform:xy(0,3,1,1.02),offset:.8},{opacity:1,transform:'none'}],{duration:350/speed(),delay:i*60/speed(),fill:'backwards',easing:'ease-out'}));
   });
 }
 async function play(t,a,old,el){
   const game=current(),s=game.s;
   const pos=game.pos.map(n=>n+'杯'),c=old.guest,x=c?.op;
   const ensure=()=>{if(t.halt||live!==t)throw aborted};
   const key=a.startsWith('cup')?Number(a.slice(3)):null;
   const brief=label=>{ensure();document.body.dataset.anim=label};
   // 系统“减少动态效果”仍应能听到提示。瞬时结算时避免将十几道拟音叠起来。
   const sound=name=>{
     if(t.fast||document.hidden||t.skip&&t.sounded)return;
     media.sfx(name);t.sounded=true;
   };
   function line(key,done,segment){
     if(t.fast||t.halt||document.hidden)return 0;
     const ms=say(s,key,ended=>{
       if(!ended||current().s!==s||s.round!==old.round)return;
       if(t.verdict)say(s,t.verdict);
       else done?.();
     },segment);
     if(ms){
       t.said=key;
       // 台词的速度和人物的最短停留时间独立于操作动画的倍速。
       if(!t.skip&&!$('still').hidden)t.readUntil=Math.max(t.readUntil,performance.now()+ms+90);
     }
     return ms;
   }
   function pouchLine(){
     if(!s.pouch||kitSpoken.has(s)||s.pouch.id==='SG047')return;
     if(line(media.replyKey(s.pouch)))kitSpoken.add(s);
   }
   function tension(){
     if(!t.fast&&!document.hidden&&roundSound.get(s)!==s.round){roundSound.set(s,s.round);media.tension()}
   }
   function wait(ms){
     ensure();if(t.skip)return Promise.resolve();
     return new Promise(done=>{
       const end=()=>{clearTimeout(timer);t.waits.delete(end);done()};
       const timer=setTimeout(end,ms/speed());t.waits.add(end);
     }).then(ensure);
   }
   async function move(node,frames,duration,delay=0,save=false,easing='cubic-bezier(.25,.73,.29,1)'){
     ensure();if(!node||t.skip||!node.animate)return;
     const an=node.animate(frames,{duration:duration/speed(),delay:delay/speed(),easing,fill:save?'both':'backwards'});
     t.now.add(an);if(save)t.hold.add(an);
     try{await an.finished}catch{}finally{t.now.delete(an)}
     ensure();
   }
   function float(x,y,html,cls=''){
     const n=document.createElement('div');n.className='flying '+cls;n.innerHTML=html;
     n.style.left=x+'px';n.style.top=y+'px';$('moving').append(n);return n;
   }
   function cut(key,label,small,type){
     ensure();if(t.skip||!key)return;
     const still=$('still'),item=key.startsWith('SG')?window.SGDATA.items.find(v=>v.id===key.slice(0,5)):game.ops[key]||game.ops[x];
     const id=key.startsWith('SG')?key:item?.id,kit=type==='席间锦囊';
     const portrait=kit?null:art.picture(id,'bigPrint');
     const face=kit?pouchIcon(duelPouches.byId[key]):portrait||art.prop(item?.op||key);
     const headline=label||item?.short||'',name=item?.short||'';
     const eyebrow=type?'<span>'+esc(type)+'</span>':portrait&&name&&!headline.includes(name)&&!name.includes(headline)&&name!==small?'<span>'+esc(name)+'</span>':'';
     still.innerHTML='<div class="silk"></div><div class="rays"></div>'+face+
      '<div class="punch">'+eyebrow+'<b>'+esc(headline)+'</b>'+(small?'<small>'+esc(small)+'</small>':'')+'</div>';
     still.hidden=false;
     // 按实际阅读时间计时。杯子动作可以加速，抠像保留独立的最短展示时间。
     const letters=headline.length+(small||'').length+(eyebrow?name.length:0);
     const base=portrait?(speed()===2?1800:2250):kit?1400:1000/speed();
     t.readUntil=performance.now()+base+(portrait?Math.min(1050,Math.max(0,letters-(type?22:11))*53):0);
     t.paused=false;$('hold').hidden=!portrait&&!kit;$('hold').textContent='定格';$('hold').setAttribute('aria-pressed','false');
     move(still.querySelector('.silk'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],140).catch(()=>{});
     move(still.querySelector('.punch'),[{transform:xy(15,4,3,1.28),opacity:0},{transform:xy(-3,-2,-3,.96),opacity:1,offset:.73},{transform:xy(0,0,-3,1),opacity:1}],215).catch(()=>{});
   }
   async function finishCut(){
     ensure();
     if($('still').hidden)return;
     const ms=t.readUntil-performance.now();
     if(ms>0&&!t.skip)await wait(ms*speed());
     ensure();
     while(t.paused&&!t.skip){
       await new Promise(done=>{t.unfreeze=done});
       ensure();t.unfreeze=null;
     }
     $('hold').hidden=true;$('still').hidden=true;$('still').replaceChildren();
   }
   async function stamp(i,label,delay=0,duration=460){
     if(t.skip)return;
     const [x0,y0]=center(bowl(i));
     const n=float(x0,y0-8,esc(label),'stamp');
     await move(n,[{opacity:0,transform:xy(0,-30,-18,2.4)},{opacity:1,transform:xy(0,1,-9,.92),offset:.29},{transform:xy(0,0,-10,1),opacity:1,offset:.78},{transform:xy(0,-12,-10,1),opacity:0}],duration,delay);
     n.remove();
   }
   async function burst(x0,y0,count=8,kind='spark'){
     if(t.skip)return;
     await Promise.all(Array.from({length:count},async(_,i)=>{
       const angle=(i+1)/(count+1)*Math.PI,v=30+(i%3)*12;
       const dx=Math.cos(angle)*v,dy=-Math.sin(angle)*v;
       const n=float(x0,y0,'',kind);
       await move(n,[{transform:xy(0,0,0,.45),opacity:0},{opacity:1,transform:xy(dx*.68,dy,60*i,1.1),offset:.46},{opacity:0,transform:xy(dx*1.27,dy*.57+17,90*i,.3)}],330+i%3*30,0,false,'ease-out');
       n.remove();
     }));
   }
   async function prop(i,type,duration=340,source=null,slam=false){
     if(t.skip)return;
     const dest=bowl(i),to=center(dest),from=source?center(source):[to[0]-20,to[1]-96];
     const n=float(to[0],to[1]-8,art.prop(type),'tool '+type);
     const dx=from[0]-to[0],dy=from[1]-to[1],turn=['sword','seal','edit','letter'].includes(type);
     let frames=[{transform:xy(dx,dy,26,.32),opacity:0},{opacity:1,transform:xy(dx*.35,Math.min(-49,dy*.41-34),-11,1.12),offset:.52},{opacity:1,transform:xy(0,3,0,1),offset:.86},{opacity:1,transform:xy(0,0,0,.96)}];
     if(turn)frames=[{transform:xy(-27,-59,-61,.6),opacity:.15},{transform:xy(0,-29,48,1.28),opacity:1,offset:.45},{transform:xy(11,5,117,1),opacity:.96,offset:.84},{transform:xy(15,13,124,.81),opacity:0}];
     if(type==='fork')frames=[{transform:xy(-12,65,8,.8),opacity:.1},{transform:xy(0,4,5,1.13),opacity:1,offset:.38},{transform:xy(0,-35,3,1.23),opacity:1,offset:.65},{transform:xy(25,-112,26,.93),opacity:0}];
     if(type==='middle')frames=[{transform:xy(-154,44,-15,.8),opacity:.4},{transform:xy(-11,-2,-15,1.1),opacity:1,offset:.7},{transform:xy(10,-3,-15,.99),opacity:.5}];
     // 扣碗声起于片段第 724 毫秒。先抬碗，稍顿，再向桌面砸下。
     if(slam)frames=[{transform:xy(dx,dy,22,.45),opacity:0},{transform:xy(dx*.28,-78,-11,1.08),offset:.48,opacity:1},{transform:xy(0,-87,-6,1.22),offset:.77,opacity:1,easing:'ease-in'},{transform:xy(0,2,0,1),opacity:1}];
     await move(n,frames,slam?730*speed():duration,0,true,slam?'linear':'cubic-bezier(.28,.22,.51,.98)');n.remove();
   }
   const shake=(target,ms=230)=>move(target,[{transform:xy(0,0)},{transform:xy(-5,1,-3)},{transform:xy(4,0,2)},{transform:xy(-1,1,-1)},{transform:'none'}],ms);
   async function reveal(i,delay=0,uncover=false){
     ensure();
     const el=at(i);if(!el)return;
     const lid=el.querySelector('.lid');
     if(delay)await wait(delay);
     ensure();
     const fresh=document.createElement('template');
     const view=uncover?{...s,info:s.info.map((v,j)=>j===i?{...v,open:true}:v)}:s;
     fresh.innerHTML=cup(view,i);
     const replacement=fresh.content.firstElementChild,glass=replacement.querySelector('.bowl');
     el.querySelector('.bowl').replaceWith(glass);
     el.setAttribute('aria-label',replacement.getAttribute('aria-label'));
     el.querySelector('.foot').textContent=replacement.querySelector('.foot').textContent;
     if(lid){
       sound('tap');glass.append(lid);
       await Promise.all([
         move(lid,[{transform:'none'},{transform:xy(0,-14,3),opacity:1,offset:.33},{transform:xy(9,-76,14,.9),opacity:0}],310,0,true),
         move(glass.querySelector('.vessel'),[{opacity:0,transform:'translateX(-50%) scale(.87)'},{opacity:1,transform:'translateX(-50%) scale(1.045)',offset:.66},{opacity:1,transform:'translateX(-50%) scale(1)'}],265,68)
       ]);
       lid.remove();
     }
     await move(part(i,'.value'),[{opacity:.6,scale:'.72'},{scale:'1.15',opacity:1,offset:.6},{scale:'1',opacity:1}],171);
   }
   async function unveil(prev,targets=ids,step=60){
     const unseen=targets.filter(i=>!prev.info[i].open&&s.info[i].open);
     if(unseen.length)await Promise.all(unseen.map((i,k)=>reveal(i,k*step)));
   }
   function paint(tag=a){ensure();render(tag)}
   async function enter(){
     if(t.skip)return;
     await Promise.all(ids.map(i=>move(bowl(i),[{opacity:0,transform:xy((1-i)*60,-45,-11+i*9,.68)},{opacity:1,transform:xy(0,4,-1,1.015),offset:.72},{transform:'none',opacity:1}],300,55*i)));
   }
   async function shift(p,hidden=true){
     const centers=ids.map(i=>center(bowl(i)));
     const mid=centers[1][0];
     await Promise.all(ids.map(i=>{
       const dest=p.indexOf(i),d=centers[dest][0]-centers[i][0],dx=mid-centers[i][0];
       const frames=hidden?[{transform:'none'},{transform:xy(dx*.91,[-17,17,-2][i],(i-1)*9,.91),offset:.26},{transform:xy(dx*1.72,[12,-5,-17][i],9-i*9,.96),offset:.48},{transform:xy(dx+(d-dx)*.22,[11,-16,7][i],i*6-7,.92),offset:.71},{transform:xy(d,0,0,1)}]:
       [{transform:'none'},{transform:xy(d*.5,(i%2?-1:1)*(i===2?24:-15),i===2?-13:9,.95),offset:.55},{transform:xy(d,0)}];
       return move(bowl(i),frames,hidden?675:450,0,true,'cubic-bezier(.36,0,.66,1)');
     }));
   }
   async function shuffle(){
     brief('cover');stage(0,'盖上酒杯','即将打乱');
     if(!s.trial&&!s.challenge&&!['dragon','pioneer'].includes(s.ev))line(media.replyKey(old.say));
     const dummy={...old,info:ids.map(()=>({open:false,mark:'',delta:0}))};
     sound('move');
     await Promise.all(ids.map(async i=>{
       const base=bowl(i),glass=part(i,'.vessel');
       base.insertAdjacentHTML('beforeend',vessels.lid(i));
       await Promise.all([
         move(part(i,'.lid'),[{transform:xy(0,-67,-10),opacity:0},{transform:xy(0,-39,-5),opacity:1,offset:.3},{opacity:1,transform:xy(0,3,1),offset:.81},{opacity:1,transform:'none'}],290,i*42),
         move(glass,[{opacity:1},{opacity:0}],96,124+i*42,true)
       ]);
       glass?.remove();
       at(i).setAttribute('aria-label',pos[i]+' 点数未知');
       part(i,'.foot').textContent='未翻开';
     }));
     brief('shuffle');stage(0,'打乱位置','点数　'+s.menu.join(' · '));sound('move');
     await shift(s.permutation);
     ensure();
     ids.forEach(i=>at(i).querySelector('.bowl').getAnimations().forEach(m=>m.cancel()));
     if(s.ev==='pioneer')line('pioneer');
     if(s.info.some(b=>b.open)){
       brief('rule');stage(1,s.event?.short||'翻开酒杯','本轮规则');
       if(s.event)cut(s.event.id,s.event.short);
       if(s.ev==='dragon')line('dragon');
       await unveil(dummy);
       await wait(180);
     }
     await finishCut();paint();
   }
   async function deal(){
     brief('deal');stage(0,a==='next'?'下一轮':'重新发酒','');
     if(a==='next')media.stopVoice();
     media.stopTrack(.16);sound('move');
     await Promise.all(ids.map(i=>move(bowl(i),[{opacity:1,transform:'none'},{opacity:0,transform:xy(13*(i-1),-42,13*i-16,.67)}],170,i*28,true)));
     paint();await enter();
     if(a==='next'&&!t.skip){
       const fresh=document.querySelector('.newDraw .filigree,.playcard.fresh .filigree');
       if(fresh)await move(fresh,[{transform:'scale(.91)',opacity:0},{transform:'scale(1.05)',opacity:1,boxShadow:'0 0 25px #ffcb6b',offset:.4},{transform:'none',opacity:.8}],326);
     }
   }

   async function react(){
     brief('reply');
     const i=old.mode==='reconsider'?old.mine:old.his;
     if(old.mine===s.mine&&old.his===s.his){sound('tap');paint();return}
     const twist=x==='deny'&&s.denied.length===2&&s.info[s.mine].open&&
       s.denied.every(j=>s.info[j].open&&s.cups[s.mine]>s.cups[j]);
     if(x==='fork'){
       const j=s.banned,who=j===old.his?'关羽':'你';
       cut(c.id,'叉出去！',who+'改喝'+pos[3-old.mine-old.his]);line('fork');sound('sweep');
       await Promise.all([prop(j,'fork',546),move(bowl(j),[{transform:'none',opacity:1},{transform:xy(0,-19,-5),offset:.45,opacity:1},{transform:xy(32,-113,33,.66),opacity:0}],365,175,true)]);
       sound('thud');
     }else if(x==='veto'||x==='deny'){
       const no=x==='deny',second=s.denied.length===2;
       const title=no?(second?'绝对不可能！':'不可能！'):'竟然不许！';
       cut(no&&!second?'SG010laugh':c.id,title,no?'排除'+pos[i]:'改喝'+pos[s.his]);
       // 减少动态效果时结算是瞬时的，等第二句说完再接荀彧。中断时丢弃后句。
       const reply=twist&&t.skip?()=>say(s,'possible'):null;
       line(no?(second?'denyAgain':'deny'):'veto',reply);
       sound('stamp');
       await Promise.all([stamp(i,no?'不可能':'驳回'),shake(bowl(i)),burst(...center(bowl(i)))]);
     }else if(x==='joke'){
       cut(c.id,'开玩笑呢！','双方交换酒杯');line('joke');sound('move');
       const [a0,b0]=[old.mine,old.his].map(i=>center(part(i,'.place')));
       await Promise.all([old.mine,old.his].map((i,n)=>move(part(i,'.place'),[{transform:'none'},{transform:xy((b0[0]-a0[0])*(n?-.45:.45),n?12:-16,6)},{transform:xy((b0[0]-a0[0])*(n?-1:1),0)}],453,0,true)));
     }
     if(x==='deny')await unveil(old);
     paint();
     if(s.mode==='chosen'){
       const j=x==='fork'&&s.banned===old.mine?s.mine:s.his;
       await move(part(j,'.place'),[{transform:xy(0,-14,0,1.2),opacity:.45},{transform:'none',opacity:1}],240);
     }
     await wait(110);await finishCut();
     if(twist&&!t.skip&&line('possible')){
       stage(2,'最后一杯 · '+s.cups[s.mine]+' 点','比刚才两杯都高');
       await stamp(s.mine,s.cups[s.mine]+' 点',0,730*speed());
     }
   }
   async function overturn(){
     brief('flip');stage(1,'舍不得这张帅案','掀桌 · 全部换酒');tension();
     if(t.skip){paint();return}
     const desk=document.querySelector('.desk'),tray=desk.parentElement;
     const [xx,yy]=center(desk);
     tray.classList.add('overturn');
     // 酒桌已经确定整桌更换，罩子甩开时才画出即将退场的酒杯。
     for(const i of ids)if(part(i,'.lid')&&!part(i,'.vessel'))bowl(i).insertAdjacentHTML('afterbegin',vessels.glass(old.cups[i],s));
     await move(desk,[{transform:'none'},{transform:'perspective(450px) rotateX(15deg) translateY(9px)'}],233,0,true);
     sound('sweep');
     const toss=(one,i)=>{
       const d=i-1,h=113+(i===1?39:0);
       return move(one,[{transform:'none',opacity:1},{transform:xy(15*d,-h*.75,d*64,.99),opacity:1,offset:.23},{transform:xy(31*d,-h,d*129+67,1.08),opacity:1,offset:.45},{transform:xy(51*d,15,216+d*90,.97),opacity:.89,offset:.77},{transform:xy(75*d,142,286+d*114,.46),opacity:0}],901,i*32,true,'cubic-bezier(.3,.25,.55,.88)');
     };
     await Promise.all([
       move(desk,[
         {transform:'perspective(450px) rotateX(15deg) translateY(9px)'},
         {transform:'perspective(450px) translateY(-36px) rotateZ(-4deg) rotateX(-46deg) scale(1.02,1.3)',offset:.19},
         {transform:'perspective(450px) translateY(-69px) rotateZ(-10deg) rotateX(-159deg) scale(.88,1.65)',offset:.46},
         {transform:'perspective(450px) translateY(-18px) rotateZ(-14deg) rotateX(-203deg) scale(.95,1.35)',offset:.71,opacity:1},
         {transform:'perspective(450px) translateY(113px) rotateZ(-18deg) rotateX(-241deg) scale(.85)',opacity:0}
       ],813,0,true,'cubic-bezier(.12,.3,.59,.92)'),
       ...ids.map(i=>toss(bowl(i),i)),
       ...ids.map(async i=>{
         const [u,v]=center(bowl(i)),lid=part(i,'.lid');
         if(lid)await move(lid,[{transform:'none'},{transform:xy((1-i)*21,-73,-79,1),offset:.6,opacity:.93},{transform:xy((1-i)*39,-90,-166,.89),opacity:0}],440,71,true);
         else await wait(164);
         await burst(u,v-76,8,'drop');
       }),
       (async()=>{await wait(148);sound('thud');await Promise.all([shake($('table'),290),burst(xx,yy,19),stamp(1,'掀桌！',0,612)])})()
     ]);
     brief('newTable');paint();sound('thud');
     const fresh=document.querySelector('.desk');
     await Promise.all([move(fresh,[{transform:xy(0,28,2,.52),opacity:0},{transform:xy(0,-4,0,1.05),opacity:1,offset:.72},{transform:'none',opacity:1}],304),enter()]);
     await wait(171);
   }
   async function response(){
     brief('response');sound('paper');
     if(x==='deny')tension();
     if(x==='bird'){cut('SG020answer',c.short,s.note);line('bird');await stamp(s.his,'应战')}
     else{
       await unveil(old,[s.mine,s.his].filter(v=>v!=null),85);
       if(x==='deny')cut(c.id,'翻开了！','可排除这杯，再选一杯');
       else cut(c.id,c.short,{joke:'点关羽的杯交换',fork:'点要移除的杯',veto:'点剩余杯驳回'}[x]);
     }
     paint();await finishCut();
   }

   async function card(){
     const op=x,title=c.short;
     brief('play');sound('paper');
     if(s.mode==='mini'||op!=='table'&&inTarget(s.mode)){
       if(el)await move(el.querySelector('.card-header b')||el.querySelector('b')||$('task'),[{transform:'none'},{transform:xy(0,-5,0,1.08),color:'#c25226'},{transform:'none'}],190);
       paint();return;
     }
     const {one,two,three}=s.level;
     const desc={zhao:'本轮 −'+three+'，下轮 +'+two,sour:'押低点，酸酒醒酒',bare:'首杯比关羽低则转移醉意',
       wine:s.endless?'双方 +'+two+'，你的上限 +'+one:'双方 +1，连打关羽再 +2',heart:s.endless?'醒酒，醉意上限 −'+one:'',
       assist:'每张其他牌替你挡 '+one+' 点',sick:'关羽先选，不揭杯',mild:'只出此牌，少加 '+two+' 点',bug:'同奇偶，关羽替你喝',
       far:'相邻你 −'+two+'，隔杯关羽 +'+three,spring:s.note,back:s.note,calm:'本轮 −'+three+'，结束出牌',sleep:'立减 '+two+' 点，锁定中杯',table:'掀桌换酒'};
     cut(c.id,title,desc[op]||'');
     // 即时牌在生效时说话。翻杯、改点和小游戏由各自的确认步骤负责。
     if(!['sour','bug','wind'].includes(op))line(op);
     const touched=ids.filter(i=>s.info[i].open&&!old.info[i].open||s.info[i].mark!==old.info[i].mark);
     if(op==='wind'||op==='swap'){
       sound('sweep');await shift(s.permutation,false);paint();await wait(145);
       if(op==='wind')line('wind');
     }else if(op==='table'){
       await overturn();
     }else{
       const which=touched.length?touched:[1];
       const props=which.map((i,k)=>prop(i,op,315+k*51,el));
       await Promise.all(props);
       sound(op==='fire'?'sweep':'stamp');
       if(touched.length)await unveil(old);
       else await wait(150);
       await instant();paint();
       if(s.forced!==null&&old.forced!==s.forced)await stamp(s.forced,'关羽',0,346);
     }
     await finishCut();
   }
   const inTarget=mode=>['aim','guess','shoot','readMore'].includes(mode);
   async function aimed(){
     const op=old.request;
     brief('target');
     if(op==='jade'){
       sound('stamp');pouchLine();paint();await stamp(key,'奉旨饮酒');return;
     }
     const item=old.ev===op?old.event:old.guest;
     const titles={letter:'军师来信',flag:'插标卖首',cover:'曹操盖饭',eat:'吃什么？',sword:old.first===null?'第一剑':'第二剑',guess:s.hit?'吓汝一跳！':'名号报错了',seal:'一万个透明窟窿',love:'我爱死他了！',honey:s.cups[key]===0?'蜜水！':'蜜水呢？'};
     const text={cover:'扣住'+pos[key],sword:pos[key]+' 醉意 −'+s.level.one,eat:'本轮抵消 '+s.cups[key]+' 点',letter:'翻开'+pos[key],flag:'指定关羽喝'+pos[key],seal:'该杯基础醉意减半',fire:pos[key]+'基础醉意翻倍',book:'翻开'+pos[key],guess:pos[key]+' '+s.cups[key]+' 点',pain:s.endless?'关羽上限 −'+s.level.two:''};
     const target=part(key,'.bowl');
     if(op==='guess')tension();
     cut(op==='eat'?'SG003reply':item?.id||op,titles[op]||item?.short,text[op]||'');
     const slam=op==='cover'&&line('rice');
     if(op==='eat')line('food');
     else if(!['cover','edit'].includes(op))line(op);
     if(op==='sword'||op==='seal'){sound('knife')}
     else if(op==='cover'||op==='flag')sound('sweep');else sound('paper');
     if(op==='sword'||op==='seal'){
       const [u,v]=center(target),slash=float(u,v,'','slash');
       await Promise.all([prop(key,op,370),move(slash,[{transform:xy(-21,-16,op==='sword'?-36:75,.04),opacity:0},{transform:xy(0,0,op==='sword'?-36:75,1.1),opacity:1,offset:.37},{transform:xy(21,10,op==='sword'?-36:75,.8),opacity:0}],243,152),shake(target,308)]);
       slash.remove();await burst(u,v,6,op==='seal'?'drop':'spark');
     }else if(op==='eat'||op==='love'){
       await unveil(old,[key]);sound('move');
       await move(target,[{transform:'none'},{transform:xy(0,-22,9,1.12)},{transform:xy(0,74,18,.45),opacity:.15}],352,0,true);
     }else{
       await prop(key,op==='letter'?'scroll':op,350,document.querySelector('#panel .card-header b'),slam);
       if(op==='cover'){
         const lid=target.querySelector('.lidRice');if(!lid)target.insertAdjacentHTML('beforeend',art.prop('cover','lidRice'));
         if(!slam)sound('thud');
         await shake(target,143);
       }
     }
     if(!['eat','love'].includes(op))await unveil(old);
     if(op==='sword'&&old.first!==null){sound('thud');await stamp(3-key-old.first,'+'+s.level.two,0,315)}
     if(op==='flag'||op==='pain')await stamp(key,'锁定',0,270);
     if(op==='guess')await stamp(key,s.hit?'猜中':'猜错',0,335);
     await instant();paint();await wait(119);await finishCut();
   }
   async function choose(){
     brief('decide');
     if(a==='cancel'){sound('tap');paint();return}
     if(old.mode==='readMore'){
       if(a.startsWith('burn')){sound('sweep');cut(c.id,'烧一卷！','弃掉「'+old.hand[+a.slice(4)].short+'」');await burst(...center(el),11);await finishCut()}
       paint();return;
     }
     if(old.mode==='cover'){
       const k=old.chosenIndex,back=key===k;
       cut(back?'SG006take':'SG006keep',back?'收回来！':'扣下！',back?'你喝'+pos[k]:'移除'+pos[k]);
       if(back)line('take');
       sound(back?'move':'thud');
       const target=back?part(k,'.lidRice'):bowl(k);
       await move(target,[{transform:'none'},{transform:xy(9,-22,22),opacity:1,offset:.62},{transform:xy(back?33:52,back?68:-99,back?93:32,.6),opacity:0}],397,0,true);
       await unveil(old,[k]);await wait(105);
     }else if(old.mode==='shoot'){
       brief('archery');
       const target=$('targetLine').closest('.target'),arrow=$('needle').querySelector('svg');
       const arm=target.querySelector('.postArm'),[u,v]=center(target.querySelector('.forkSpot'));
       const r=arrow.getBoundingClientRect();
       // 从玩家落指的位置向远处飞去，脱靶落到相应一侧。判定仅使用引擎接受的这一箭。
       const error=s.shot-50,miss=Math.sign(error)*(23+(Math.abs(error)-15)*target.clientWidth*.0065);
       const dx=u-r.x-r.width/2+(s.hit?error*.28:miss),dy=v-r.y;
       sound('arrow');
       await move(arrow,[{transform:'none'},{transform:xy(dx*.47,dy*.68,dx*.14,.86),offset:.49},{transform:xy(dx,dy,dx*.18,.62)}],284,0,true,'ease-in');
       target.dataset.fired=s.hit?'hit':'miss';
       const verdict=s.hit?'正中戟上小枝！':(error<0?'偏左了！':'偏右了！');
       const effect=s.hit?'关羽本轮多加 '+s.level.three+' 点醉意':'未命中，无效果';
       stage(1,verdict,effect);sound(s.hit?'stamp':'tap');
       if(s.hit)await Promise.all([burst(u,v,13),move(arm,[{transform:'rotate(0)'},{transform:'rotate(6deg)'},{transform:'rotate(-4deg)'},{transform:'rotate(1.8deg)'},{transform:'none'}],384)]);
       else await move(arrow,[{transform:xy(dx,dy,dx*.18,.62),opacity:1},{transform:xy(dx*1.05,dy-29,dx*.17,.23),opacity:0}],290,0,true);
       cut(c.id,verdict,s.hit?'关羽醉意 +'+s.level.three:effect);line('middle');await finishCut();paint();return;
     }else if(old.mode==='edit'){
       const k=old.chosenIndex;cut(c.id,'稍作修改',s.beforeEdit+' 点改为 '+s.cups[k]+' 点');line('edit');sound('paper');await prop(k,'edit');sound('stamp');await instant();
     }else if(a==='order'&&s.order){
       cut('SG036','换大盏！','首杯较低的一方补喝');sound('glass');
       line('big');
       await Promise.all(ids.map(i=>move(bowl(i),[{transform:'none'},{transform:xy(0,-6,0,1.15)},{transform:'none'}],338,i*57)));await wait(130);
     }else if(old.mode==='guess'){
       sound('stamp');
       const text=s.guessed==='淡'?'低于'+s.level.five+'点':s.guessed==='烈'?'至少'+s.level.five+'点':s.guessed+'点';
       cut(c.id,c.short,text);
       if(x==='oath')line('oath');
       await stamp(1,text,0,427);
     }else{sound('tap')}
     paint();await finishCut();
   }
   // 甘露寺先响左厢，再响右厢。兵器剪影与声像来自同一次抽签。
   async function ears(){
     media.stopVoice();
     const m=s.mini;brief('listen');
     const wings=[...document.querySelectorAll('.wing')];
     if(!t.skip){
       stage(1,'听两厢动静','一边是羽箭，一边是拔刀声');
       // 听辨的速度固定，不随对局动画加速，以免短音互相覆盖。
       for(const i of [0,1]){
         if(t.skip)break;
         const node=wings[i],blade=i===m.blade,v=node.querySelector('.veil');
         stage(1,miniTable.sides[i]+'传来声响',i?'第二声':'第一声');
         node.classList.add('sounding');
         v.innerHTML='<span class="outline">'+miniTable.weapon(blade)+'</span>';
         const shape=v.firstElementChild;
         media.sfx(blade?'unsheathe':'arrow',i?1:-1);
         const path=blade?[{transform:xy(-25,29,-16),opacity:0},{transform:xy(0,0,-3),opacity:1,offset:.28},{transform:xy(2,-1,-4),opacity:1,offset:.78},{transform:xy(6,-7,-8),opacity:0}]:
          [{transform:'translateX(-102%)',opacity:.1},{transform:'translateX(-5%)',opacity:1,offset:.25},{transform:'translateX(12%)',opacity:1,offset:.75},{transform:'translateX(103%)',opacity:.1}];
         await move(shape,path,810*speed(),0,false,'linear');
         node.classList.remove('sounding');v.replaceChildren();
         await wait(196*speed());
       }
     }
     paint();
     // 减少动态效果时保留两声和静止剪影。重听、选定或切关会更换原节点。
     if(reduced()&&!t.fast&&!document.hidden&&media.enabled&&media.volume){
       const right=document.querySelector('.wing[data-side="1"]');
       media.sfx(m.blade===0?'unsheathe':'arrow',-1);
       setTimeout(()=>{
         if(right?.isConnected&&s.mini===m&&!document.hidden&&!$('sheet').open)media.sfx(m.blade===1?'unsheathe':'arrow',1);
       },930);
     }
   }
   async function miniAction(){
     if(a==='cancel'){paint();return}
     if(a==='miniStart'||a==='recall'){await ears();return}
     const m=s.mini;
     if(m.op==='table'){
       cut(c.id,c.short,'掀桌换酒');line('table');
       await overturn();await finishCut();return;
     }
     if(m.op==='listen'){
       brief('ambush');const side=miniTable.sides[m.blade];
       const text=m.hit?'识破伏兵 · 本轮 −'+s.level.three:'听错了 · 无效果';
       stage(1,side+'拔刀',text);
       sound(m.hit?'stamp':'thud');
       const wings=[...document.querySelectorAll('.wing')];
       wings.forEach((node,i)=>{
         const blade=m.blade===i;
         node.querySelector('.veil').innerHTML='<span class="outline">'+miniTable.weapon(blade)+'</span>';
         node.classList.add(blade?'chosen':'missed');
         node.insertAdjacentHTML('beforeend','<span class="flank">'+(blade?'十步 · 拔刀':'百米 · 羽箭')+'</span>');
       });
       cut(c.id,m.hit?'听出来了！':'那是箭声！',side+'拔刀，'+(m.hit?'本轮少加 '+s.level.three+' 点':'未识破伏兵'));
       line(m.hit?'listen':'ears');
       if(!m.hit)await shake(wings[m.chosen]);else await burst(...center(wings[m.chosen]),9);
       await wait(730);await finishCut();paint();return;
     }
     if(m.op==='deer'){
       brief('deer');const hot=m.hot,stove=m.carry==='stove',amt=Math.abs(s.changes[0].delta);
       const headline=stove?'连炉子一块端走！':hot?'趁热送到！':'半道上凉了！';
       const label='你的醉意 −'+amt+(s.endless&&hot?'，关羽上限 +'+s.level.two:'');
       stage(1,headline,label);
       if(!t.skip){
         const [x,y]=old.input?.from||center(el),[u,v]=center($('portrait'));
         const dish=float(x,y,miniTable.meal(m.carry),'served'+(hot?'':' wentCold'));
         const dx=u-x+21,dy=v-y+21;
         const tray=document.querySelector('.hotDish');
         tray.dataset.held=m.carry;
         if(!hot)tray.style.setProperty('--heat',0);
         sound('move');
         await move(dish,[{transform:'none'},{transform:xy(dx*.55,dy*.64,-5,.86),offset:.55},{transform:xy(dx,dy,0,.64)}],403,0,true);
         sound('tap');await wait(234);
         await move(dish,[{transform:xy(dx,dy,0,.64),opacity:1},{transform:xy(dx,dy+12,0,.4),opacity:0}],209,0,true);
         dish.remove();
       }
       cut(c.id,headline,label);line(stove?'stove':'deer');
       await instant();await finishCut();paint();return;
     }
   }
   async function player(){
     brief('pick');stage(2,'你选了'+pos[key],'');
     sound('tap');
     const n=bowl(key);await move(n,[{transform:'none'},{transform:xy(0,-13,-6,1.08),offset:.68},{transform:xy(0,-4,0,1.02)}],248,0,true);
     if(s.mode==='reconsider')await unveil(old);
     paint();
   }
   async function opponent(){
     ensure();brief('opponent');stage(3,'关羽正在选杯',s.forced!==null?'已指定'+pos[s.forced]:s.challenge?'优先选择最低点':'');
     if(s.ev==='host'&&s.banned===null){game.opponent();checkpoint();paint('host');return}
     // 有反应牌时把声道留给下一步的换杯动作。
     if(!s.trial&&!s.challenge&&!media.voiceKey&&!s.hand.some(card=>game.replyCard(card.op)))line(media.replyKey(s.say));
     const options=ids.filter(i=>i!==s.mine&&i!==s.banned);
     const hesitation=s.order||s.round>=4||s.me*3>=s.meMax*2||s.guan*3>=s.guanMax*2;
     if(hesitation)tension();
     await wait(137);
     ensure();game.opponent();checkpoint();
     if(s.pouch?.id==='SG106'&&s.pouch.left<old.pouch.left)pouchLine();
     const order=options.filter(k=>s.his!==k&&s.forced===null).concat(s.his);
     for(const i of order){
       const chosen=i===s.his;
       sound('tap');const u=part(i,'.place');
       u.textContent=chosen?'关羽':'…';u.classList.add('looking');
       await move(bowl(i),[{transform:'none'},{transform:xy(0,chosen?-13:-5,chosen?6:-3,chosen?1.07:1.02)},{transform:xy(0,chosen?-3:0)}],chosen?267:168);
       u.classList.remove('looking');if(!chosen)u.textContent=pos[i];
     }
     paint('opponent');
   }
   const sign=n=>n<0?'−'+Math.abs(n):'+'+n;
   const sideHud=side=>document.querySelector(side?'.profile.opponent':'.profile.me');
   async function drink(one,origin,side,dir=1){
     if(t.skip)return;
     const here=center(one),dx=here[0]-origin[0],dy=here[1]-origin[1];
     const end=center(sideHud(side).querySelector('.meter')),ex=end[0]-origin[0],ey=end[1]-origin[1];
     const town=side?'关羽':'你';
     one.dataset.to=side?'opponent':'me';
     const tag=document.createElement('span');tag.className='drinker '+one.dataset.to;tag.textContent=town;one.append(tag);
     const duration=792;
     await move(one,[
       {transform:xy(dx,dy,dir*7,1.04),opacity:1},
       {transform:xy(dx-dir*15,dy+(side?-27:25),-dir*7,1.08),opacity:1,offset:.25},
       {transform:xy(ex,ey+(side?23:-24),dir*9,.9),opacity:1,offset:.72},
       {transform:xy(ex,ey+(side?10:-10),dir*24,.68),opacity:1,offset:.88},
       {transform:xy(ex,ey,dir*41,.26),opacity:0}
     ],duration,0,true,'cubic-bezier(.39,.06,.45,.94)');
     tag.remove();delete one.dataset.to;
   }
   async function clink(m,g){
     if(t.skip)return;
     const me=bowl(m),guan=bowl(g),A=center(me),B=center(guan),mid=center(bowl(1));
     const left=m<g?1:-1;
     async function raise(one,start,dir,delay){
       // 以各自的杯口碰撞。小盏要多抬一些，不能用相同的位移。
       const rim=one.querySelector('.vessel')?.getBoundingClientRect()||one.getBoundingClientRect();
       const dx=mid[0]-start[0]-dir*rim.width*.475;
       const dy=mid[1]-43-(rim.top+rim.height*.35);
       return move(one,[{transform:'none'},{transform:xy(dx*.36,-27,-dir*12,1.09),offset:.38},{transform:xy(dx,dy,dir*12,1.045),offset:.69},{transform:xy(dx-dir*5,dy+2,dir*9,1.03),offset:.83},{transform:xy(dx-dir*9,dy,dir*7,1.04)}],462-delay,delay,true,'cubic-bezier(.4,.13,.34,.94)');
     }
     me.parentElement.style.zIndex='3';guan.parentElement.style.zIndex='4';
     await Promise.all([raise(me,A,left,0),raise(guan,B,-left,73),(async()=>{await wait(328);sound('glass');await burst(mid[0],A[1]-43,10,'drop')})()]);
     brief('drink');stage(4,'双方饮酒','你 '+s.cups[m]+' 点　关羽 '+s.cups[g]+' 点');sound('pour');
     await Promise.all([drink(me,A,0,left),drink(guan,B,1,-left)]);
     me.parentElement.style.zIndex='';guan.parentElement.style.zIndex='';
   }
   async function refill(p){
     if(t.skip)return;
     const n=bowl(p.i);
     if(!p.copy){sound('pour');await drink(n,center(n),p.side,p.side?-1:1);return}
     const [xx,yy]=center(at(p.i));
     const shot=float(xx,yy,vessels.glass(s.cups[p.i],s),'tool mini');
     shot.style.width=n.offsetWidth+'px';shot.style.height=n.offsetHeight+'px';
     await move(shot,[{opacity:0,transform:xy(0,26,0,.52)},{opacity:1,transform:'none'}],208);
     sound('pour');await drink(shot,[xx,yy],p.side,p.side?-1:1);shot.remove();
   }
   async function hit(row,source,start,delay=0){
     if(t.skip)return;
     const {side,from,to,delta:n}=row,max=side?s.guanMax:s.meMax;
     const hud=sideHud(side),meter=hud.querySelector('.meter'),number=hud.querySelector('.score strong'),bar=meter.firstElementChild;
     const end=center(meter),d=side?-1:1;
     const [x0,y0]=start||[end[0],end[1]-d*45];
     const dx=end[0]-x0,dy=end[1]-y0;
     const cls=n<0?'relief':n>0?'harm':'neutral';
     const title=source?.short||'首杯';
     const nudge=float(end[0],end[1]-d*36,'<span>'+esc(title)+'</span><b>'+sign(n)+'</b><small>'+from+' → '+to+'</small>','impact '+cls);
     nudge.dataset.side=side;nudge.dataset.delta=n;nudge.dataset.source=source?.op||'base';
     const trail=float(x0,y0,sign(n),'increment '+cls);
     await Promise.all([move(trail,[{opacity:0,transform:xy(0,0,0,.5)},{opacity:1,transform:xy(dx*.14,dy*.19,0,1.24),offset:.28},{opacity:1,transform:xy(dx*.86,dy*.87,0,.89),offset:.87},{opacity:0,transform:xy(dx,dy,0,.45)}],start?431:265,delay,true),
       move(nudge,[{opacity:0},{opacity:0}],start?405:253,delay,true)]);
     trail.remove();
     if(t.skip){nudge.remove();return}
     sound(n>2?'thud':n<0?'move':'tap');
     const total=Math.min(8,Math.abs(n)),w=Math.min(100,to*100/max)+'%';
     const pop=[{opacity:0,transform:xy(0,d*8,4,.73)},{opacity:1,transform:xy(0,0,-3,1.09),offset:.13},{opacity:1,transform:'none',offset:.26},{opacity:1,transform:'none',offset:.84},{opacity:0,transform:xy(0,d*8,0,.96)}];
     await Promise.all([
       move(nudge,pop,source?1060:892,0,true,'linear'),
       move(number,[{transform:'none'},{transform:xy(0,-2,0,1.4),color:n<0?'#80fcd2':'#ffbd6b'},{transform:'none'}],364),
       move(bar,[{width:bar.style.width,filter:'brightness(2)'},{width:w,filter:'brightness(1)'}],310,0,true),
       n>2?shake(meter,236):wait(40),
       burst(end[0],end[1],n>2?10:5,n<0?'glint':'spark'),
       (async()=>{
         for(let j=1;j<=total&&!t.skip;j++){number.textContent=from+Math.round(n*j/total);await wait(235/total)}
         number.textContent=to;meter.setAttribute('aria-valuenow',Math.min(max,to));bar.style.width=w;
         hud.classList.toggle('danger',to>=max-s.level.three);
       })()
     ]);
     nudge.remove();
   }
   async function instant(){
     if(t.skip||!s.changes.length)return;
     const source=s.changes[0].source;
     const cupChange=s.changes[0].cup!==undefined;
     brief('instant');stage(1,source.short,cupChange?'修改酒杯点数':'立即结算醉意');
     await Promise.all(s.changes.map(async (row,ix)=>{
       if(row.side!==undefined){
         const start=old.mode==='aim'?center(bowl(key)):center($('still'));
         return hit(row,source,start);
       }
       if(row.delta===0)return;
       const i=row.cup,prior=part(i,'.vessel');
       if(prior&&old.info[i].open&&prior.style.width!==(vessels.span(row.to,s.level.spirit))+'%'){
         const width=prior.style.width;
         prior.outerHTML=vessels.glass(row.to,s);
         const resized=part(i,'.vessel');
         await move(resized,[{width},{width:resized.style.width}],270);
       }
       const [x0,y0]=center(bowl(i)),n=float(x0,y0-18,'<small>'+row.from+' → '+row.to+'</small><b>'+sign(row.delta)+'</b>','cupDelta '+(row.delta>0?'harm':'relief'));
       n.dataset.source=source.op;
       await move(n,[{opacity:0,transform:xy(0,5,8,.75)},{opacity:1,transform:xy(0,-10,-4,1.15),offset:.2},{opacity:1,transform:xy(0,-12,0,1),offset:.82},{opacity:0,transform:xy(0,-25,0,.95)}],956,ix*74,false,'linear');n.remove();
     }));
   }
   // 结算只认实际入账的那一笔。空效果、没喝到的杯和零点修正都不报。
   function effectVoice(row){
     const op=row.source?.op;
     if(op==='big'&&row.pour?.some(p=>p.side===1))return 'drink';
     if(!row.rows.some(z=>z.delta))return;
     // 以实际发生的结算步骤为准。没有触发的规则、没有变化的分数都不播。
     if(op==='two')return 'swords';
     if(op==='sour'||op==='bug')return op;
     if(row.source?.type==='E'&&!['big','pioneer','paper','dragon'].includes(op))return op;
   }
   async function score(r){
     if(s.upcoming?.returned)pouchLine();
     if(t.skip&&r.steps.some(step=>step.source?.type==='P'))pouchLine();
     // 试玩即便同一杯分出胜负也先播本条规则，随后由 ending 接上结局。
     if(t.skip&&!t.said&&(!s.over||s.trial)&&!media.voiceKey){
       const first=r.steps.map(effectVoice).find(Boolean);
       if(first)line(first);
     }
     for(let j=0;j<r.steps.length&&!t.skip;j++){
       const row=r.steps[j],x=row.source;
       const title=x?(x.type==='P'?'锦囊 · ':x.type==='E'?'规则 · ':'手牌 · ')+x.short:'首杯醉意';
       brief(row.pour?'refill':x?'effect':'score');stage(5,title,row.caption);
       if(x){
         cut(x.op==='dance'&&art.has('SG007wave')?'SG007wave':x.id,x.short,row.caption,x.type==='P'?'席间锦囊':x.type==='E'?'本轮规则':'特殊牌');
         if(x.type==='P')pouchLine();
         $('still').dataset.source=x.op;
         if(x.type==='E')$('edict').classList.add('trigger');
       }
       const key=effectVoice(row);
       const voiced=key&&line(key),swords=voiced&&key==='swords';
       if(row.pour)await Promise.all(row.pour.map(p=>refill(p)));
       if(t.skip)break;
       const home=x?(x.type==='E'?$('edict'):$('still')):null;
       await Promise.all(row.rows.map(async (z,k)=>{
         // 剑字落在约 1.04 秒和 2.67 秒，数字飞行另需 431 毫秒。
         if(swords)await wait((z.delta<0?1040:2670)*speed()-431);
         if(!t.skip)await hit(z,x,home&&!row.pour?center(home):null,swords?0:k*74);
       }));
       if(x){
         await finishCut();$('edict').classList.remove('trigger');
       }
     }
     paint('resolve');
     if(s.over){brief('finish');sound('thud')}
     else if(!s.challenge&&r.a>=s.level.five&&r.a>r.b&&!media.voiceKey)line('general');
     if(!s.over&&s.upcoming&&!t.skip){
       brief('preview');sound('paper');
       await move(document.querySelector('.preview'),[{opacity:0,transform:xy(0,12,0,.98)},{opacity:1,transform:'none'}],325);
     }
   }

   async function toast(){
     const prev={info:s.info.map(x=>({...x}))};
     const closed=[s.mine,s.his].filter(i=>!prev.info[i].open);
     if(closed.length){
       brief('uncap');stage(4,'揭开双方的酒杯','');
       await Promise.all(closed.map((i,k)=>reveal(i,105*k,true)));
       for(const i of closed)prev.info[i].open=true;
     }
     brief('clink');stage(4,'举杯相碰','你 · '+pos[s.mine]+'　关羽 · '+pos[s.his]);
     await wait(132);await clink(s.mine,s.his);ensure();
     if(!game.resolve())throw Error('未能完成对饮');
     stats();
     const r=s.report;
     brief('reveal');
     if(!t.skip)for(const i of [r.m,r.g]){
       const tag=document.createElement('span');tag.className='downed';tag.textContent=s.cups[i]+' 点';
       tag.style.top=bowl(i).offsetTop+bowl(i).offsetHeight/2+'px';
       at(i).append(tag);
     }
     if(!prev.info[r.r].open)await unveil(prev,[r.r]);
     await score(r);
   }
   if(!['next','renew','resume','guest','miniStart','recall'].includes(a))sound('tap');
   if(a==='hide')await shuffle();
   else if(['next','renew'].includes(a))await deal();
   else if(a==='resume')paint();
   else if(a==='guest'&&old.mode==='offer')await response();
   else if(old.mode==='reply'||old.mode==='reconsider')await react();
   else if(a==='guest')await card();
   else if(old.mode==='mini')await miniAction();
   else if(old.mode==='aim'&&key!==null)await aimed();
   else if(['plan','take'].includes(old.mode)&&key!==null)await player();
   else if(inTarget(old.mode)||['cover','edit'].includes(old.mode)||a==='order')await choose();
   else if(a==='usePouch'){paint();if(s.mode!=='aim')pouchLine()}
   else if(old.mode==='exchange'){
     brief('discard');sound('paper');
     if(el)await move(el.querySelector('.filigree'),[{opacity:.27},{opacity:1,backgroundColor:'#aa391c'}],170);
     paint();
   }else paint();
   ensure();
   if(s.pouch?.id==='SG070'&&(a==='hide'||a==='miniFlip'))pouchLine();
   if(s.pouch?.id==='SG106'&&s.pouch.left<old.pouch.left)pouchLine();
   if(s.pouch?.id==='SG047'&&a!=='cancel'&&a!=='resume'&&!game.canCancel()&&
      (s.played.length>old.played.length||old.pendingShout)){
     const index=(s.pouch.count+s.played.length-1)%4;
     const ms=line(media.replyKey(s.pouch),null,shouts[index]);
     if(!t.skip){
       const target=$('pouch').querySelector('.pouchDetail span');
       if(target)await move(target,[{transform:'scale(1.26)',color:'#fff'},{transform:'none'}],260);
       await wait(Math.max(0,ms*speed()-260));
     }
   }
   if(media.scene){await media.scene;ensure()}
   if(s.mode==='opponent')await opponent();
   ensure();
   if(media.scene){await media.scene;ensure()}
   if(s.mode==='chosen')await toast();
   ensure();
   if(media.scene){await media.scene;ensure()}
   if(!s.trial&&!s.challenge&&!s.over&&!t.said&&!media.voiceKey&&s.say!==old.say&&a!=='next'){
     line(media.replyKey(s.say));
   }
 }

 function ending(s,t){
   if(t.fast||!s.over||document.hidden)return;
   const key=s.over==='tie'?'last':s.over;
   // 减少动态效果时，牌效和胜负可能在同一帧生效。让当前角色先说完。
   if(t.skip&&t.said&&media.voiceKey===t.said)t.verdict=key;
   else say(s,key);
 }
 return {start,lock,unlock,play,skip,hold,stop,opening,ending,cancelled:error=>error===aborted};
}
