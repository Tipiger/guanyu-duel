'use strict';
// 规则在 engine 中执行一次。这个队列只使用已提交的杯位，允许随时跳过或中断。
function makeTimeline({$,art,media,esc,reduced,speed,stage,render,cup,stats,current}){
 const aborted=Symbol('已取消'),ids=[0,1,2];
 const at=i=>document.querySelector('.tray [data-a="cup'+i+'"]');
 const part=(i,cls)=>at(i)?.querySelector(cls);
 const bowl=i=>part(i,'.bowl');
 const center=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
 const xy=(x,y,r=0,k=1)=>'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+k+')';
 const roundSound=new WeakMap();
 let live=null,intros=[];
 function wipe(){
   for(const a of intros)a.cancel();intros=[];
   $('still').hidden=true;$('still').replaceChildren();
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
 function skip(){if(live){jump(live);media.stopTrack(.06)}}
 // 定格仅延长人物卡的停留，已确认的杯位和计分不重新执行。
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
   const pos=game.pos.map(n=>n+'杯'),g=s.guest,c=old.guest,x=c?.op;
   const ensure=()=>{if(t.halt||live!==t)throw aborted};
   const key=a.startsWith('cup')?Number(a.slice(3)):null;
   const brief=label=>{ensure();document.body.dataset.anim=label};
   // 系统“减少动态效果”仍应能听到提示。瞬时结算时避免将十几道拟音叠起来。
   const sound=name=>{
     if(t.fast||document.hidden||t.skip&&t.sounded)return;
     media.sfx(name);t.sounded=true;
   };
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
   function cut(key,label,small){
     ensure();if(t.skip||!key)return;
     const still=$('still'),item=key.startsWith('SG')?window.SGDATA.items.find(v=>v.id===key.slice(0,5)):game.ops[key]||game.ops[x];
     const id=key.startsWith('SG')?key:item?.id,portrait=art.picture(id,'bigPrint');
     const face=portrait||art.prop(item?.op||key);
     const headline=label||item?.short||'',name=item?.short||'';
     const eyebrow=portrait&&name&&!headline.includes(name)&&!name.includes(headline)&&name!==small?'<span>'+esc(name)+'</span>':'';
     still.innerHTML='<div class="silk"></div><div class="rays"></div>'+face+
      '<div class="punch">'+eyebrow+'<b>'+esc(headline)+'</b>'+(small?'<small>'+esc(small)+'</small>':'')+'</div>';
     still.hidden=false;
     // 按实际阅读时间计时。杯子动作可以加速，抠像保留独立的最短展示时间。
     const letters=headline.length+(small||'').length+(eyebrow?name.length:0);
     const base=portrait?(speed()===2?1800:2250):650/speed();
     t.readUntil=performance.now()+base+(portrait?Math.min(1050,Math.max(0,letters-9)*65):0);
     t.paused=false;$('hold').hidden=!portrait;$('hold').textContent='定格';$('hold').setAttribute('aria-pressed','false');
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
   async function prop(i,type,duration=340,source=null){
     if(t.skip)return;
     const dest=bowl(i),to=center(dest),from=source?center(source):[to[0]-20,to[1]-96];
     const n=float(to[0],to[1]-8,art.prop(type),'tool '+type);
     const dx=from[0]-to[0],dy=from[1]-to[1],turn=['sword','seal','edit','letter'].includes(type);
     let frames=[{transform:xy(dx,dy,26,.32),opacity:0},{opacity:1,transform:xy(dx*.35,Math.min(-49,dy*.41-34),-11,1.12),offset:.52},{opacity:1,transform:xy(0,3,0,1),offset:.86},{opacity:1,transform:xy(0,0,0,.96)}];
     if(turn)frames=[{transform:xy(-27,-59,-61,.6),opacity:.15},{transform:xy(0,-29,48,1.28),opacity:1,offset:.45},{transform:xy(11,5,117,1),opacity:.96,offset:.84},{transform:xy(15,13,124,.81),opacity:0}];
     if(type==='fork')frames=[{transform:xy(-12,65,8,.8),opacity:.1},{transform:xy(0,4,5,1.13),opacity:1,offset:.38},{transform:xy(0,-35,3,1.23),opacity:1,offset:.65},{transform:xy(25,-112,26,.93),opacity:0}];
     if(type==='middle')frames=[{transform:xy(-154,44,-15,.8),opacity:.4},{transform:xy(-11,-2,-15,1.1),opacity:1,offset:.7},{transform:xy(10,-3,-15,.99),opacity:.5}];
     await move(n,frames,duration,0,true,'cubic-bezier(.28,.22,.51,.98)');n.remove();
   }
   const shake=(target,ms=230)=>move(target,[{transform:xy(0,0)},{transform:xy(-5,1,-3)},{transform:xy(4,0,2)},{transform:xy(-1,1,-1)},{transform:'none'}],ms);
   async function reveal(i,delay=0,uncover=false){
     ensure();
     const el=at(i);if(!el)return;
     const lid=el.querySelector('.lid'),v=el.querySelector('.value');
     if(delay)await wait(delay);
     if(lid){
       sound('tap');
       await Promise.all([move(lid,[{transform:xy(0,0),opacity:1},{transform:xy(0,-15,3),opacity:1,offset:.54},{transform:xy(8,-42,19),opacity:0}],175,0,true),move(v,[{opacity:1},{opacity:0}],88,0,true)]);
     }
     ensure();
     const fresh=document.createElement('template');const view=uncover?{...s,info:s.info.map((v,j)=>j===i?{...v,open:true}:v)}:s;fresh.innerHTML=cup(view,i);
     const replacement=fresh.content.firstElementChild;
     el.querySelector('.bowl').replaceWith(replacement.querySelector('.bowl'));
     el.querySelector('.foot').textContent=replacement.querySelector('.foot').textContent;
     await move(part(i,'.value'),[{transform:'translateY(-30%) scale(.4)',opacity:.1},{transform:'translateY(-34%) scale(1.21)',opacity:1,offset:.6},{transform:'translateY(-34%) scale(1)',opacity:1}],186);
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
     const dummy={...old,info:ids.map(()=>({open:false,mark:'',delta:0}))};
     sound('move');
     await Promise.all(ids.map(async i=>{
       const tmp=document.createElement('template');tmp.innerHTML=cup(dummy,i);
       const cover=tmp.content.querySelector('.lid');
       bowl(i).querySelector('svg>g').append(cover);
       await Promise.all([move(cover,[{transform:xy(0,-40,-13),opacity:0},{opacity:1,transform:xy(0,3,2),offset:.77},{opacity:1,transform:'none'}],197,i*33),move(part(i,'.value'),[{opacity:1},{opacity:0}],104,i*33,true)]);
       const q=part(i,'.value');q.textContent='?';q.className='value secret';q.getAnimations().forEach(anim=>anim.cancel());
       part(i,'.foot').textContent='未翻开';
     }));
     brief('shuffle');stage(0,'打乱位置','点数　'+s.menu.join(' · '));sound('move');
     await shift(s.permutation);
     ensure();
     ids.forEach(i=>at(i).querySelector('.bowl').getAnimations().forEach(m=>m.cancel()));
     if(s.info.some(b=>b.open)){
       brief('rule');stage(1,s.event?.short||'翻开酒杯','本轮规则');
       if(s.event)cut(s.event.id,s.event.short);
       await unveil(dummy);
       await wait(180);
     }
     await finishCut();paint();
   }
   async function deal(){
     brief('deal');stage(0,a==='next'?'下一轮':'重新发酒','');
     media.stopTrack(.16);sound('move');
     await Promise.all(ids.map(i=>move(bowl(i),[{opacity:1,transform:'none'},{opacity:0,transform:xy(13*(i-1),-42,13*i-16,.67)}],170,i*28,true)));
     paint();await enter();
   }

   async function react(){
     brief('reply');
     const i=old.mode==='reconsider'?old.mine:old.his;
     if(['keep','acceptCup'].includes(a)){sound('tap');paint();return}
     if(x==='fork'){
       const j=s.banned,who=j===old.his?'关羽':'你';
       cut(c.id,'叉出去！',who+'改喝'+pos[3-old.mine-old.his]);sound('sweep');
       await Promise.all([prop(j,'fork',546),move(bowl(j),[{transform:'none',opacity:1},{transform:xy(0,-19,-5),offset:.45,opacity:1},{transform:xy(32,-113,33,.66),opacity:0}],365,175,true)]);
       sound('thud');
     }else if(x==='veto'||x==='deny'){
       const no=x==='deny',second=s.denied.length===2;
       const title=no?(second?'绝对不可能！':'不可能！'):'竟然不许！';
       cut(no&&!second?'SG010laugh':c.id,title,no?'排除'+pos[i]:'改喝'+pos[s.his]);
       sound('stamp');
       await Promise.all([stamp(i,no?'不可能':'驳回'),shake(bowl(i)),burst(...center(bowl(i)))]);
     }else if(x==='joke'){
       cut(c.id,'开玩笑呢！','双方交换酒杯');sound('move');
       const [a0,b0]=[old.mine,old.his].map(i=>center(part(i,'.place')));
       await Promise.all([old.mine,old.his].map((i,n)=>move(part(i,'.place'),[{transform:'none'},{transform:xy((b0[0]-a0[0])*(n?-.45:.45),n?12:-16,6)},{transform:xy((b0[0]-a0[0])*(n?-1:1),0)}],453,0,true)));
     }else if(x==='bird'){
       cut('SG020answer','过禽论',s.tax===2?'关羽醉意 +2':'双方醉意各 +1');
       sound('stamp');await Promise.all([stamp(old.his,'+'+s.tax),s.owed?stamp(old.mine,'+'+s.owed,65):wait(1)]);
     }
     paint();
     if(s.mode==='chosen'){
       const j=x==='fork'&&s.banned===old.mine?s.mine:s.his;
       await move(part(j,'.place'),[{transform:xy(0,-14,0,1.2),opacity:.45},{transform:'none',opacity:1}],240);
     }
     await wait(110);await finishCut();
   }
   async function card(){
     const op=x,title=c.short;
     brief('play');sound('paper');
     if(inTarget(s.mode)){
       if(el)await move(el.querySelector('.card-header b')||el.querySelector('b')||$('task'),[{transform:'none'},{transform:xy(0,-5,0,1.08),color:'#c25226'},{transform:'none'}],190);
       paint();return;
     }
     cut(c.id,title);
     const touched=ids.filter(i=>s.info[i].open&&!old.info[i].open||s.info[i].mark!==old.info[i].mark);
     if(op==='wind'||op==='swap'){
       sound('sweep');await shift(s.permutation,false);paint();await wait(145);
     }else if(op==='table'){
       tension();stage(1,'舍不得这张帅案','重新发酒');
       await wait(374);sound('thud');
       await Promise.all(ids.map(i=>move(bowl(i),[{transform:'none'},{transform:xy((i-1)*53,-80,40*(i-1)),opacity:1,offset:.51},{transform:xy((i-1)*115,140,144*(i-1),.6),opacity:0}],491,0,true)));
       paint();await enter();
     }else{
       const which=touched.length?touched:[1];
       const props=which.map((i,k)=>prop(i,op,315+k*51,el));
       await Promise.all(props);
       sound(op==='fire'?'sweep':'stamp');
       if(touched.length)await unveil(old);
       else await wait(150);
       paint();
       if(s.me!==old.me)await pulseScore('me',s.me-old.me);
       if(s.forced!==null&&old.forced!==s.forced)await stamp(s.forced,'关羽',0,346);
     }
     await finishCut();
   }
   const inTarget=mode=>['aim','guess','shoot','readMore'].includes(mode);
   async function aimed(){
     const op=old.request;
     brief('target');
     const item=old.ev===op?old.event:old.guest;
     const titles={letter:'军师来信',flag:'插标卖首',cover:'曹操盖饭',eat:'吃什么？',sword:old.first===null?'第一剑':'第二剑',guess:s.hit?'吓汝一跳！':'名号报错了',seal:'一万个透明窟窿',love:'我爱死他了！',honey:s.chosenIndex===key?'蜜水！':'蜜水呢？'};
     const text={cover:'扣住'+pos[key],sword:pos[key]+' 醉意 −1',eat:'本轮抵消 '+s.cups[key]+' 点',letter:'翻开'+pos[key],flag:'指定关羽喝'+pos[key],seal:'醉意 −2',book:'烧掉一卷',guess:pos[key]+' '+s.cups[key]+' 点'};
     const target=part(key,'.bowl');
     if(op==='guess')tension();
     if(op==='listen'&&s.first!==null&&s.mode==='aim'){sound('tap');await shake(target);paint();return}
     cut(op==='eat'?'SG003reply':item?.id||op,titles[op]||item?.short,text[op]||'');
     if(op==='sword'||op==='seal'){sound('knife')}
     else if(op==='cover'||op==='flag')sound('sweep');else sound('paper');
     if(op==='sword'||op==='seal'){
       const [u,v]=center(target),slash=float(u,v,'','slash');
       await Promise.all([prop(key,op,370),move(slash,[{transform:xy(-21,-16,op==='sword'?-36:75,.04),opacity:0},{transform:xy(0,0,op==='sword'?-36:75,1.1),opacity:1,offset:.37},{transform:xy(21,10,op==='sword'?-36:75,.8),opacity:0}],243,152),shake(target,308)]);
       slash.remove();await burst(u,v,6,op==='seal'?'drop':'spark');
     }else if(op==='eat'||op==='love'||op==='zhao'){
       await unveil(old,[key]);sound('move');
       await move(target,[{transform:'none'},{transform:xy(0,-22,9,1.12)},{transform:xy(0,74,18,.45),opacity:.15}],352,0,true);
       if(op==='zhao'){sound('tap');await move(target,[{transform:xy(0,74,18,.45),opacity:.15},{transform:'none',opacity:1}],255,0,true)}
     }else{
       await prop(key,op==='letter'?'scroll':op,350,document.querySelector('#panel .card-header b'));
       if(op==='cover'){
         const lid=target.querySelector('.lidRice');if(!lid)target.insertAdjacentHTML('beforeend',art.prop('cover','lidRice'));
         sound('thud');await shake(target,143);
       }
     }
     if(!['eat','love','zhao'].includes(op))await unveil(old);
     if(op==='sword'&&old.first!==null){sound('thud');await stamp(3-key-old.first,'+2',0,315)}
     if(op==='flag'||op==='pain')await stamp(key,'锁定',0,270);
     if(op==='guess')await stamp(key,s.hit?'猜中':'猜错',0,335);
     paint();await wait(119);await finishCut();
   }
   async function choose(){
     brief('decide');
     if(a==='cancel'||a==='stop'||a==='read'){sound('tap');paint();return}
     if(old.mode==='cover'){
       const k=old.chosenIndex,back=a==='undo';
       cut(back?'SG006take':'SG006keep',back?'收回来！':'扣下！',back?'你喝'+pos[k]:'移除'+pos[k]);
       sound(back?'move':'thud');
       const target=back?part(k,'.lidRice'):bowl(k);
       await move(target,[{transform:'none'},{transform:xy(9,-22,22),opacity:1,offset:.62},{transform:xy(back?33:52,back?68:-99,back?93:32,.6),opacity:0}],397,0,true);
       await unveil(old,[k]);await wait(105);
     }else if(old.mode==='shoot'){
       cut(c.id,s.hit?'正中靶心！':'偏了！',s.hit?'你的醉意增量 −2':'翻开中杯');
       sound('sweep');await prop(1,'middle',313);sound(s.hit?'stamp':'tap');
       await Promise.all([unveil(old),s.hit?burst(...center(bowl(1)),11):shake(bowl(1))]);
     }else if(old.mode==='edit'){
       const k=old.chosenIndex;cut(c.id,'稍作修改',s.beforeEdit+' 点改为 '+s.cups[k]+' 点');sound('paper');await prop(k,'edit');sound('stamp');await stamp(k,String(s.cups[k]),0,302);
     }else if(old.mode==='toast'&&a==='yes'){
       cut('SG036','换大盏！','首杯较低的一方补喝');sound('glass');
       await Promise.all(ids.map(i=>move(bowl(i),[{transform:'none'},{transform:xy(0,-6,0,1.15)},{transform:'none'}],338,i*57)));await wait(130);
     }else if(old.mode==='guess'){
       sound('stamp');
       const text=s.guessed==='淡'?'低于5点':s.guessed==='烈'?'至少5点':s.guessed+'点';
       cut(c.id,c.short,text);await stamp(1,text,0,427);
     }else{sound('tap')}
     paint();await finishCut();
   }
   async function player(){
     brief('pick');stage(2,'你选了'+pos[key],'');
     sound('tap');
     const n=bowl(key);await move(n,[{transform:'none'},{transform:xy(0,-13,-6,1.08),offset:.68},{transform:xy(0,-4,0,1.02)}],248,0,true);
     if(s.mode==='reconsider')await unveil(old);
     paint();
   }
   async function opponent(){
     ensure();brief('opponent');stage(3,'关羽正在选杯',s.forced!==null?'已指定'+pos[s.forced]:s.expert||s.challenge?'优先选择最低点':'');
     if(s.ev==='host'){game.opponent();paint('host');return}
     const prev={info:s.info.map(x=>({...x}))},options=ids.filter(i=>i!==s.mine&&i!==s.banned);
     const hesitation=s.order||s.round>=4||s.me>=10||s.guan>=13;
     if(hesitation)tension();
     await move($('heroHead'),[{transform:'none'},{transform:'rotate(4deg)'},{transform:'none'}],188);
     ensure();game.opponent();
     const order=options.filter(k=>s.his!==k&&s.forced===null).concat(s.his);
     for(const i of order){
       const chosen=i===s.his;
       sound('tap');const u=part(i,'.place');
       u.textContent=chosen?'关羽':'…';u.classList.add('looking');
       await move(bowl(i),[{transform:'none'},{transform:xy(0,chosen?-13:-5,chosen?6:-3,chosen?1.07:1.02)},{transform:xy(0,chosen?-3:0)}],chosen?267:168);
       u.classList.remove('looking');if(!chosen)u.textContent=pos[i];
     }
     if(s.mode==='reply'){stage(3,'关羽选了'+pos[s.his],'反应牌可用');await unveil(prev,[s.his,s.mine],91)}
     paint('opponent');
   }
   async function clink(m,g){
     const me=bowl(m),guan=bowl(g),A=center(me),B=center(guan),mid=center(at(1)),w=me.getBoundingClientRect().width;
     const left=m<g?1:-1;
     async function raise(one,start,dir,delay){
       const dx=mid[0]-start[0]-dir*w*.358;
       return move(one,[{transform:'none'},{transform:xy(dx*.36,-27,-dir*12,1.09),offset:.38},{transform:xy(dx,-32,dir*13,1.045),offset:.69},{transform:xy(dx-dir*5,-30,dir*9,1.03),offset:.83},{transform:xy(dx-dir*9,-32,dir*7,1.04)}],462-delay,delay,true,'cubic-bezier(.4,.13,.34,.94)');
     }
     me.parentElement.style.zIndex='3';guan.parentElement.style.zIndex='4';
     await Promise.all([raise(me,A,left,0),raise(guan,B,-left,73),(async()=>{await wait(328);sound('glass');await burst(mid[0],A[1]-43,10,'drop')})()]);
     brief('drink');stage(4,'双方饮酒','你 '+s.cups[m]+' 点　关羽 '+s.cups[g]+' 点');
     sound('pour');
     const sip=(n,dir,side)=>{
       const r=center(n),origin=side?B:A,dx=r[0]-origin[0],dy=r[1]-origin[1];
       return move(n,[{transform:xy(dx,dy,dir*7,1.04)},{transform:xy(dx*.34,side?-67:14,dir*30,side?.81:1.23),offset:.44},{transform:xy(dx*.22,side?-66:15,dir*43,side?.74:1.15),offset:.6},{transform:'none'}],585,0,true,'ease-in-out');
     };
     await Promise.all([sip(me,left,false),sip(guan,-left,true),move($('toastArm'),[{transform:'none'},{transform:'translate(-9px, -1px) rotate(-28deg)',offset:.47},{transform:'translate(-10px, 0px) rotate(-35deg)',offset:.68},{transform:'none'}],568),move($('heroHead'),[{transform:'none'},{transform:'rotate(-10deg)',offset:.49},{transform:'rotate(-7deg)',offset:.66},{transform:'none'}],550)]);
     me.parentElement.style.zIndex='';guan.parentElement.style.zIndex='';
   }
   async function another(i,who,copy=false){
     const target=document.querySelector('.profile.'+who),n=bowl(i),[xx,yy]=center(n),end=center(target);
     let shot;
     if(copy)shot=float(xx,yy,art.prop('bowl'),'tool mini');
     else shot=n;
     await move(shot,[{transform:'none'},{transform:xy((end[0]-xx)*.22,-26,who==='me'?12:-12,1.12),offset:.4},{transform:xy(end[0]-xx,end[1]-yy+14,who==='me'?-24:24,.32),opacity:.22}],516,0,!copy);
     if(copy)shot.remove();
     sound('pour');
     if(!copy)await move(n,[{transform:xy(0,-14,0,.65),opacity:.14},{transform:'none',opacity:1}],168,0,true);
   }
   async function extra(r){
     if(r.supplement){
       brief('refill');
       const me=r.supplement==='boostMe';
       stage(4,(me?'你':'关羽')+'补喝'+pos[r.r],r.c+' 点');
       cut(s.event.id,me?'你补喝':'关羽补喝',pos[r.r]+' · '+r.c+'点');
       await another(r.r,me?'me':'opponent');await finishCut();
     }else if(s.ev==='dance'){
       brief('encore');stage(4,'再饮一次',r.a===r.b?'双方同点':r.a>r.b?'你再喝':'关羽再喝');
       cut('SG007wave','接着奏乐','接着舞！');sound('glass');
       await Promise.all([r.a>=r.b?another(r.m,'me',true):wait(1),r.b>=r.a?another(r.g,'opponent',true):wait(1)]);
       await finishCut();
     }else if(s.ev==='hero'&&r.a!==r.b){
       brief('encore');stage(4,'再饮一次',r.a<r.b?'你再喝':'关羽再喝');
       cut('SG061','酒是老英雄',r.a<r.b?'你再喝':'关羽再喝');
       await another(r.a<r.b?r.m:r.g,r.a<r.b?'me':'opponent',true);await finishCut();
     }else if(r.decisive||s.ev==='poem'||s.ev==='doctor'||s.ev==='host'||s.used&&x==='oath'||s.used&&x==='sour'&&r.gainA<0){
       const use=s.used&&(x==='oath'||x==='sour'&&r.gainA<0)&&!r.decisive;
       cut(use?c.id:s.event.id,use?(x==='oath'?(s.hit?'军令状 · 中':'军令状 · 失'):'咱家不怕酸'):s.event.short,r.decisive?(r.clear?'同点 · 平局':s.over==='win'?'关羽醉倒':'你醉倒'):r.extra.at(-1));
       sound('stamp');await wait(730);await finishCut();
     }
   }

   async function pulseScore(who,n){
     if(!n||t.skip)return;
     const el=document.querySelector('.profile.'+who+' .score strong');
     return move(el,[{transform:'none'},{transform:xy(0,-2,0,1.25),color:n>0?'#ff9d56':'#87e3c7'},{transform:'none'}],315);
   }
   async function score(r){
     brief('score');stage(5,'计算醉意','');
     const sign=n=>n<0?'−'+Math.abs(n):'+'+n;
     async function tick(who,n,i,max,k){
       if(t.skip)return;
       const root=document.querySelector('.profile.'+who);
       const number=root.querySelector('.score strong'),bar=root.querySelector('.meter i');
       const [x0,y0]=center(bowl(i)),end=center(number);
       const v=float(x0,y0,sign(n),'increment '+(n<=0?'good':''));
       await move(v,[{opacity:0,transform:xy(0,0,0,.46)},{opacity:1,transform:xy(0,-20,0,1.27),offset:.27},{opacity:1,transform:xy((end[0]-x0)*.86,end[1]-y0+11,0,.93),offset:.88},{opacity:0,transform:xy(end[0]-x0,end[1]-y0,0,.65)}],393,0,true);
       v.remove();sound('tap');
       const total=Math.min(8,Math.abs(n));
       await Promise.all([move(bar,[{width:bar.style.width},{width:Math.min(100,(r.before[k]+n)*100/max)+'%'}],248,0,true),pulseScore(who,n),(async()=>{
         for(let j=1;j<=total;j++){
           number.textContent=r.before[k]+Math.round(j*n/total);await wait(189/total);
         }
       })()]);
     }
     await Promise.all([tick('me',r.gainA,r.m,15,0),(async()=>{await wait(121);await tick('opponent',r.gainB,r.g,18,1)})()]);
     paint('resolve');
     if(s.over){
       brief('finish');sound('thud');
       await move($('task'),[{opacity:.3,transform:xy(12,0,-8,1.5)},{opacity:1,transform:xy(0,1,-1,.95),offset:.6},{opacity:1,transform:'none'}],321);
     }else if(s.upcoming&&!t.skip){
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
     await wait(132);
     await clink(s.mine,s.his);ensure();
     if(!game.resolve())throw Error('未能完成对饮');
     stats();
     const r=s.report;
     brief('reveal');stage(4,'揭开点数','你 '+r.a+' 点　关羽 '+r.b+' 点');
     await Promise.all([unveil(prev,[r.m,r.g,r.r],104),wait(303)]);
     await extra(r);await score(r);
   }
   if(!['next','box','renew'].includes(a)&&a!=='resume'&&a!=='continue'&&a!=='guest')sound('tap');
   if(a==='hide'||old.mode==='show'&&key!==null)await shuffle();
   else if(['next','renew','box'].includes(a))await deal();
   else if(a==='resume'||a==='continue'){paint()}
   else if(old.mode==='reply'||a==='rethink'||a==='acceptCup')await react();
   else if(a==='guest')await card();
   else if(old.mode==='take'&&key!==null)await player();
   else if(old.mode==='aim'&&key!==null)await aimed();
   else if(inTarget(old.mode)||old.mode==='cover'||old.mode==='toast')await choose();
   else if(a==='prepare'||a==='back'){
     brief('nextStep');paint();
     await move($('task'),[{transform:xy(-9,0),opacity:.2},{transform:'none',opacity:1}],170);
   }else paint();
   ensure();
   if(media.scene){await media.scene;ensure()}
   if(s.mode==='opponent')await opponent();
   ensure();
   if(media.scene){await media.scene;ensure()}
   if(s.mode==='chosen')await toast();
   ensure();
   if(media.scene){await media.scene;ensure()}
 }
 return {start,lock,unlock,play,skip,hold,stop,cancelled:error=>error===aborted};
}

