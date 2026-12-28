'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
 const btn=(a,text,cls='',off=false)=>'<button data-a="'+a+'" class="'+cls+'" '+(off?'disabled':'')+'>'+text+'</button>';
 const items=window.SGDATA.items, media=director(),art=banquetArt(),kits=duelPouches;
 const net=window.SGNetwork;
 const byId=new Map(items.map(x=>[x.id,x]));
 const read=(k,init)=>{try{return JSON.parse(localStorage.getItem('duel.v4.'+k))??init}catch{return init}};
 const store=(k,v)=>{try{localStorage.setItem('duel.v4.'+k,JSON.stringify(v))}catch{}};
 const archive=duelArchive(items,null,read('score',{}));
 const memory=read('seen',{}),free=banquet(items,Math.random,memory,archive.unlocked);
 const resumed=free.restore(archive.progress);
 const countNew=key=>free.pools.full[key].length-free.pools.normal[key].length;
 const extraCards='无尽模式多 '+countNew('cards')+' 张手牌和 '+countNew('events')+' 条规则';
 const solved=new Set(read('solved',[]));
 const levelName=s=>s.tutorial?'新手教学':s.endless?'无尽 · 第 '+(s.stage-2)+' 局':'普通 · 第 '+s.stage+' 局';
 const opponentRule=s=>s.challenge?'关羽从剩余酒杯中选择点数最低的一杯。':s.pouch?.id==='SG106'&&s.pouch.left?'关羽会在剩余杯中挑最烈的一杯，尚余 '+s.pouch.left+' 次。':'关羽从剩余酒杯中随机选择1杯。';
 const results={win:'你赢了',loss:'关羽获胜',tie:'平局'};
 const trialItem=()=>items.find(x=>'#'+x.id===location.hash);
 const challengeIndex=()=>challenges.findIndex((c,i)=>location.hash==='#C'+(i+1));
 const pos=['左杯','中杯','右杯'];
 const aims={letter:'翻开一杯暗酒',flag:'给关羽的酒插标',paper:'选择一杯翻开',seal:'选一杯刺穿',eat:'选一杯做下酒菜',love:'点要移除的酒杯',cover:'点要扣上饭的杯',sword:'选两杯，各斩一剑',pain:'选一杯交给关羽',guess:'翻开一杯验证点数',edit:'点要修改的杯',book:'翻开一杯暗酒',honey:'选一杯换成蜜水或烈酒',create:'点一杯立为主公',duck:'选一杯改变点数',fire:'点燃一杯酒'};
 const sign=n=>n<0?'−'+Math.abs(n):'+'+n;
 const roundTitle=s=>s.challenge?(s.over==='win'?'挑战成功':'挑战未通过'):s.endless&&s.over?(s.over==='win'?'关羽喝吐了！':'无尽结束'):(results[s.over]||'本轮结算');
 const stepNames=['备酒','出牌','你选杯','关羽选','对饮','结算'];
 const stateStage=s=>['show','exchange'].includes(s.mode)?0:['take','reconsider'].includes(s.mode)||s.mode==='offer'&&s.his===null?2:['opponent','offer','reply','host'].includes(s.mode)?3:s.mode==='chosen'?4:s.mode==='result'?5:1;
 const inPlay=s=>['aim','guess','readMore','cover','edit','shoot','mini'].includes(s.mode);
 const touchMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const intro=banquetIntro({$,media,reduced:()=>touchMotion.matches});
 let speed=read('speed',1)===2?2:1,gauge=null,busy=false;
 const fx=makeTimeline({$,art,media,esc,pouchIcon,reduced:()=>touchMotion.matches,speed:()=>speed/2,stage,render,cup,stats:updateStats,checkpoint,current:()=>game});
 let game,oldLine,oldPhase,confirmAction;
 function syncSound(){
   $('sound').setAttribute('aria-pressed',String(media.enabled));
   $('sound').toggleAttribute('data-loading',!!window.SGLOADING);
   $('sound').setAttribute('aria-label','声音设置，当前'+(media.enabled?'已开启':'已关闭')+(window.SGLOADING?'，音乐和台词加载中':''));
   net?.music();
 }
 // 每次新一轮只自动展开一次。原位规则可再点开，换酒和从试梗返回时不重复弹。
 const announced=new WeakMap();
 let pulse=null;
 function closeRule(flash=true){
   const box=$('briefing'),n=pulse;
   if(!n)return;
   clearTimeout(n.timer);pulse=null;
   const from=box.getBoundingClientRect();
   box.close();box.replaceChildren();
   if(flash&&n.auto)fx.opening(game.s);
   if(!flash||touchMotion.matches)return;
   const card=$('edict').querySelector('.entry');if(!card)return;
   const to=card.getBoundingClientRect(),dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
   // 金框收回规则位。人物原帧只在卡面静置展示。
   const ring=document.createElement('i');ring.className='returnRule';
   ring.style.cssText='left:'+to.left+'px;top:'+to.top+'px;width:'+to.width+'px;height:'+to.height+'px';
   $('moving').append(ring);
   const fly=ring.animate([{opacity:.9,transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{opacity:.88,transform:'none',offset:.66},{opacity:0,transform:'none'}],{duration:385,easing:'ease-out'});
   fly.finished.catch(()=>{}).finally(()=>ring.remove());
   card.animate([{boxShadow:'0 0 15px #ffbd50ba,inset 0 0 0 2px #ffce7c'},{boxShadow:'0 0 0 transparent'}],{delay:169,duration:538});
 }
 function showRule(auto=false){
   const s=game.s,x=s.event,box=$('briefing');
   if(s.vetoed||auto&&s.tutorial)return;
   if(!x||busy||pulse||$('sheet').open||$('verdict').open||$('intro').open||$('assetDialog')?.open)return;
   if(auto&&(!['exchange','show'].includes(s.mode)||announced.get(s)===s.round))return;
   const desc=effect(x);
   const ms=auto?Math.min(4650,1820+desc.length*57):0;
   const emphasize=esc(desc).replace(/(再喝\d+次原杯|多加\d+点|少加\d+点|减少\d+点|增加\d+点|额外增加\d+点|补喝剩余杯|免除首杯醉意|转给关羽|锁定|由你选择|你替关羽选杯|换大盏|减半|翻开|双方各喝|同点|点数较[低高]|至少\d+点|不超过\d+点|\d+点)/g,'<em>$1</em>');
   box.innerHTML='<div class="ruleCard"><div class="ruleTrim"></div>'+
     (auto&&s.endless&&s.round===1?nightCrest(s.stage-2):'')+
     '<div class="ruleHero">'+art.print(x)+'<div><span>第 '+s.round+' 轮　·　本轮规则</span><h2 id="ruleName">'+esc(x.short)+'</h2></div></div>'+
     '<p id="ruleDesc">'+emphasize+'</p>'+
     '<small>'+(auto?'点任意处收起':'点任意处返回')+'</small>'+(auto?'<div class="ruleTimer" style="--read:'+ms+'ms"></div>':'')+'</div>';
   announced.set(s,s.round);
   box.showModal();
   const current=pulse={auto};
   if(ms)current.timer=setTimeout(()=>{if(pulse===current)closeRule()},ms);
 }
 $('briefing').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();media.unlock();closeRule()});
 $('briefing').addEventListener('cancel',e=>{e.preventDefault();closeRule()});
 $('briefing').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();closeRule()}});
 function begin(reset=false,endless=false,fromHash=false){
   const firstVisit=!game;
   net?.dismiss();
   intro.finish(false);
   if($('sheet').open)$('sheet').close();
   if($('verdict').open)$('verdict').close();
   closeRule(false);putDown();cancelDrag();fx.stop();busy=false;media.stop();media.stopTrack();oldLine=null;oldPhase='';
   const t=trialItem(),c=challengeIndex();
   if(t||c>=0){
     game=banquet(items);game.newGame(t,false,{challenge:challenges[c]});
   }else{
     game=free;
     if(!game.s||reset){
       const tutorial=!reset&&!archive.progress&&!archive.unlocked&&!archive.board.length&&
         !Object.keys(memory).length&&!Object.values(archive.records).some(Boolean);
       game.newGame(null,!!game.s?.over,{endless,tutorial});
     }
   }
   media.selectTheme(game===free&&game.s.endless);
   checkpoint();render('start');window.scrollTo(0,0);
   // 自动开场只播给新档。恢复到选杯动画中途时，继续处理尚未完成的动作。
   function resume(){
     if(['opponent','chosen'].includes(game.s.mode)&&!game.s.trial)run('resume');
     else if(game===free&&game.s.over&&!$('sheet').open)verdict(game.s);
     else{fx.start(game.s);showRule(true)}
   }
   function start(){
     if(firstVisit&&((!resumed&&!location.hash&&!touchMotion.matches)||location.hash==='#intro')){
       return intro.start(resume);
     }
     if(firstVisit||fromHash){
       if(location.hash==='#sound')soundSettings();
       if(location.hash==='#voices')voiceMenu();
       if(location.hash==='#minis')miniMenu();
     }
     resume();
     if(t?.type==='T'&&media.unlocked)media.playVoice(media.replyKey(t));
   }
   // 仅正式模式入席时提示。快捷链接、试玩和残局保持直达，换局不重复打断。
   if(net&&game===free&&!game.s.over&&(!location.hash||!firstVisit&&!fromHash))
     net.enter(game.s.endless?'endless':'normal',start);
   else start();
 }
 function go(hash){
   if($('sheet').open)$('sheet').close();
   if($('verdict').open)$('verdict').close();
   if(location.hash.slice(1)===hash){begin(true);return}
   location.hash=hash;
 }
 function trialNav(t,c){
   if(c>=0)return '<div class="trialnav">'+btn('challenge','‹ 选关')+'<b>残局 '+(c+1)+' / '+challenges.length+'　'+esc(challenges[c].title)+'</b>'+btn('free','返回对局')+'</div>';
   if(!t)return '';
   if(t.type==='C'&&tableGames.games[t.op])return '<div class="trialnav">'+btn('minis','‹ 小游戏')+'<b>'+esc(t.short)+'</b>'+btn('free','返回对局')+'</div>';
   return '<div class="trialnav">'+btn('prev','‹ 上一个','',t.rank===1)+'<span><small>试梗 '+t.rank+' / '+items.length+'</small><b>'+esc(t.type==='T'?t.name:t.short)+'</b></span>'+btn('nextT','下一个 ›','',t.rank===items.length)+'</div>';
 }
 // 同一枚铜边徽章，胜负分别用金杯和骷髅区分。
 const finishMarks={
   opponent:'<path d="M8 7H3q0 9 8 9m13-9h5q0 9-8 9" stroke="currentColor" stroke-width="2.2" fill="none"/>'+
     '<path d="M7 5h18c-.6 8-2.6 13-7.5 14v3l3.5 2H11l3.5-2v-3C10 18 7.6 13 7 5M9 25h14v2H9Z"/>'+
     '<path d="m16 7 1.4 3 3.4.4-2.5 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.5-2.3 3.4-.4Z" fill="#8d481b"/>',
   me:'<path fill-rule="evenodd" d="M16 4C8 4 4 9 4 15c0 3 1 4 2 5v2l5 1v4h2v-4h2v4h2v-4h2v4h2v-4l5-1v-2c1-1 2-2 2-5C28 9 24 4 16 4M8 13q-2 7 4 6 3-1 2-4Zm16 0-6 2q-1 3 2 4 6 1 4-6m-8 4-2 4h4Z"/>'
 };
 function scores(s){
   const player=(name,v,max,side)=>{
     const mark=side==='opponent'?'关羽先醉，你赢':'你先醉，落败';
     return '<div class="profile '+side+(v>=max-s.level.three?' danger':'')+'">'+
      '<div class="meter" role="meter" aria-label="'+name+'醉意" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(v,max)+'" style="--unit:'+100/Math.min(30,max)+'%"><i style="width:'+Math.min(100,v*100/max)+'%"></i>'+
      '<span class="score"><small>醉意</small><strong>'+v+'</strong><em>/</em>'+max+'</span></div>'+
      '<svg class="finishMark" role="img" aria-label="'+mark+'" viewBox="0 0 40 40"><title>'+mark+'</title>'+
      '<circle cx="20" cy="20" r="18.5" fill="var(--seal)" stroke="#643b1e" stroke-width="2"/>'+
      '<circle cx="20" cy="20" r="18" fill="none" stroke="#f8d591" stroke-width="1.4"/>'+
      '<path d="M5 20a15 15 0 0 1 30 0M6 26q4 9 14 9t14-9" fill="none" stroke="#c88a44" stroke-width=".9"/>'+
      '<g transform="translate(4 4)" fill="currentColor">'+finishMarks[side]+'</g></svg></div>';
   };
   const badge=s.tutorial?'教学 '+s.round+'/2':s.endless?'无尽 '+(s.stage-2):'普通 '+s.stage+'/2';
   $('score').innerHTML='<div class="round">'+(game===free?'<small>'+badge+'</small>':'')+'第 '+s.round+' 轮</div>'+player(s.stage>1?'白发关羽':'关羽',s.guan,s.guanMax,'opponent');
   $('player').innerHTML='<b class="selfLabel">你</b>'+player('你',s.me,s.meMax,'me');
 }

 function stage(index,title,small){
   if($('steps').dataset.index!==String(index)){
     $('steps').dataset.index=index;
     $('steps').innerHTML=stepNames.map((name,i)=>'<span class="'+(index===i?'current':i<index?'past':'')+'" '+(i===index?'aria-current="step"':'')+'><i>'+(i<index?'✓':i+1)+'</i>'+name+'</span>').join('');
   }
   if(title!=null&&$('task')){
     $('task').textContent=title;
     $('detail').textContent=small||'';
     const msg='第'+game.s.round+'轮，'+stepNames[index]+'。'+title+'。'+(small||'');
     if($('announce').textContent!==msg)$('announce').textContent=msg;
   }
 }
 function cupAction(s,i){
   const mode=s.mode;
   if(mode==='result')return continueLabel(s);
   if(mode==='opponent'&&s.trial?.op==='pick')return i===s.mine?'继续':'';
   if(s.banned===i)return '';
   if(mode==='show')return s.ev==='pioneer'?'锁定':'盖杯';
   if(mode==='offer')return i===s.mine||i===s.his?(s.his===null?'保留牌':'碰杯'):'';
   if(mode==='cover')return i===s.chosenIndex?'收回自己喝':'移除盖碗';
   if(mode==='reconsider')return i===s.mine?'就喝这杯':!s.denied.includes(i)&&i!==s.forced?'改喝这杯':'';
   if(mode==='reply'){
     if(s.guest.op==='veto')return i===s.his?'准许':i!==s.mine?'改喝这杯':'';
     if(s.guest.op==='joke')return i===s.mine?'不换':i===s.his?'交换':'';
     if(s.guest.op==='fork')return game.can(i)?'叉出去':i!==s.mine&&i!==s.his?'不移除':'';
   }
   if(mode==='readMore')return i===s.first?'停止翻杯':'';
   if(!game.can(i))return '';
   if(mode==='host')return '给关羽';
   if(mode==='aim'&&s.request==='jade')return '用玺指定';
   if(mode==='aim')return {fire:'点火',flag:'插标',seal:'刺穿',sword:'斩这杯',cover:'扣碗',create:'立主公',eat:'下酒菜',honey:'换这杯',pain:'给关羽',edit:'改点数'}[s.request]||'选这杯';
   return '喝这杯';
 }
 function cup(s,i,showNext){
   const inf=s.info[i],secret=!inf.open,n=s.cups[i],banned=s.banned===i,action=showNext?'':cupAction(s,i),covered=s.mode==='cover'&&s.chosenIndex===i;
   let title=pos[i],state='',gear='';
   const r=s.report;
   if(!['show','exchange'].includes(s.mode)){
     if(banned){title='已移除';state='out'}
     else if(s.mine===i){title='你';state='mine'}
     else if(s.his===i){title='关羽';state='theirs'}
     else if(s.mode==='result')title=r.supplement?(r.supplement==='boostG'?'关羽补喝':'你补喝'):'剩余';
     else if(covered){title='已盖住';state='covered'}
     else if(s.denied.includes(i)){title='已排除';state='excluded'}
     else if(s.limit===i){title='你 · 锁定';state='mine'}
     else if(s.forced===i){title='关羽 · 锁定';state='theirs'}
     else if(s.first===i&&s.mode==='aim'){title='已选择';state='first'}
   }
   if(covered)gear=art.prop('cover','lidRice');
   else if(s.forced===i&&s.played.some(c=>c.op==='flag'))gear=art.prop('flag','planted');
   const delta=inf.delta?sign(inf.delta):'';
   const mods=(inf.mods||[]).map(x=>x.op),marks=[...new Set([inf.mark,mods.includes('fire')?'火 ×2':'',mods.includes('seal')?'漏半':''].filter(Boolean))];
   const tag=marks.filter(x=>!['插标','火 ×2','漏半'].includes(x)).slice(0,1).join('')+delta;
   const label=tag+(tag&&mods.some(k=>['fire','seal'].includes(k))?' ':'')+(mods.includes('fire')?'火×2':'')+(mods.includes('seal')?'漏半':'');
   const sticker=label?'<span class="sticker '+(inf.delta<0?'green':'')+'">'+esc(label)+'</span>':'';
   const face=secret||covered?vessels.lid(i):vessels.glass(n,s);
   const points=secret||covered?'点数未知':n+'点'+(vessels.strong(n,s)?' 金色兽耳盏':'');
   const p=s.pouch;
   const signet=p?.id==='SG045'?kits.names[i]+(p.mask&(1<<i)?'✓':''):
     p?.id==='SG075'&&p.prev===i?'伏':p?.id==='SG027'&&p.prev!=null&&Math.abs(p.prev-i)===2?'渡':'';
   const aria=(title===pos[i]?title:pos[i]+' '+title)+' '+points+' '+esc(label)+' '+signet+' '+action;
   const seal=signet?'<i class="seatSeal">'+signet+'</i>':'';
   return '<button data-a="cup'+i+'" aria-label="'+aria+'" class="cup '+state+(action?' selectable':'')+'" '+(action?'':'disabled')+'><span class="place">'+seal+title+'</span><span class="bowl">'+face+sticker+gear+'</span><span class="foot">'+(s.mode==='result'?i===1&&action?action+' ›':'':action||'')+'</span></button>';
 }
 function formatted(text){return esc(text).replace(/([＋+−]?\d+(?:至\d+)?(?:点|杯|张|次|轮|%)?)/g,'<em>$1</em>')}
 function effect(x){
   const s=game.s;
   if(x.op==='zhao'&&s.pouch?.id==='SG050')return '本轮和下轮各少加'+s.level.three+'点醉意，无需还酒。';
   if(x.op==='pride')return '上轮'+(s.previousDiff>0?'关羽':'你')+'少喝，本轮'+(s.previousDiff>0?'关羽':'你')+'多加'+s.level.two+'点，'+(s.previousDiff>0?'你':'关羽')+'少加'+s.level.two+'点醉意。';
   if(x.op==='back'&&s.lastPlayed)return '取回上轮最后打出的「'+s.lastPlayed.short+'」，可立即使用。';
   if(x.op==='shark'&&s.pair)return '喝到成对的'+s.pair+'点酒，额外增加'+s.level.two+'点醉意。';
   if(x.op==='ha')return '你本轮每打出1张牌，关羽多加'+s.level.one+'点醉意。已出'+s.played.length+'张。';
   return duelLevels.text(s,x);
 }
 function edict(s){
   const x=s.event;
   if(s.vetoed)return '<div class="plainRule deniedRule"><s>'+esc(x.short)+'</s>　已否认 · 本轮无规则</div>';
   if(!x)return '<div class="plainRule">试梗 · 本轮没有额外规则</div>';
   const big=x.op==='big',able=big&&s.mode==='plan';
   const title=big?(s.order?'已开启':able?'点此开启':s.mode==='show'?'可选':'未开启'):'';
   const tag='button';
   const detail=big&&s.order?'首杯点数较低者补喝剩余杯，同点不补喝。':effect(x);
   return '<'+tag+(able?' data-a="order" aria-pressed="'+s.order+'"':' data-a="expandRule" aria-haspopup="dialog"')+' class="entry rule'+(big?' bigRule':'')+(s.order?' raised':'')+'">'+art.print(x)+
    '<span class="card-desc"><span class="card-header"><span class="kind">本轮规则</span><b>'+esc(x.short)+'</b>'+(title?'<span class="state">'+title+'</span>':'')+'</span><span class="rule-text">'+formatted(detail)+'</span></span>'+
    (big?art.prop('bowl','bigChoice'):'')+'</'+tag+'>';
 }
 function cardFace(x,i,a,label,cls='',drag=false,detail=effect(x)){
   const face=art.print(x);
   const action=a?' data-a="'+a+'"':' disabled';
   const special=game.s.endless&&duelLevels.capacity.has(x.op);
   return '<button class="playcard '+cls+(special?' changesMax':'')+'"'+action+' data-card="'+x.op+'" data-index="'+i+'"'+(drag?' data-drag="'+i+'"':'')+' aria-label="'+esc(x.short+'，'+label+'。'+detail)+'">'+
    '<span class="filigree"></span>'+face+'<span class="card-desc"><span class="card-header"><b>'+esc(x.short)+'</b><span class="state">'+esc(label)+'</span></span>'+
    '<span class="rule-text">'+formatted(detail)+'</span></span></button>';
 }
 function cardRack(s){
   const first=s.mode==='show',choosing=s.mode==='exchange',burn=s.mode==='readMore',offer=s.mode==='offer';
   const count=s.hand.length,cap=kits.limit(s);
   const title=choosing?'手牌已满 · 点牌弃掉':burn?'点一张手牌烧掉':offer?'点亮牌回应':first?'你的手牌':'手牌';
   const debt=s.owedFromLast?'归还子龙 +'+s.owedFromLast:s.debt?'下轮还 '+s.debt+' 点':'';
   const right=s.trimming?'第四张也可弃':choosing?'也可点新牌放弃':burn?'点已翻杯停止':offer?'点已选杯保留牌':first?'打乱后出牌':s.played.length?'已出 '+s.played.length+' 张':count?'可留牌，最多 '+cap+' 张':'';
   const recap=s.mode==='plan'&&s.mini?.phase==='done'&&s.note;
   const caption='<div class="handCap"><b'+(recap?' class="miniRecap"':'')+'>'+esc(recap||title)+'</b><span>'+count+' / '+cap+'</span>'+(debt&&!recap?'<em>'+debt+'</em>':'')+(s.played.length&&!choosing&&!first&&!burn&&!offer?btn('played',right+' ›','spentList'):'<small>'+right+'</small>')+'</div>';
   const cards=s.hand.map((x,i)=>{
     const reaction=game.replyCard(x.op),block=game.blocked(x.op);
     const ready=(s.mode==='plan'||offer)&&!block;
     const canUse=ready||burn||choosing;
     const status=s.tutorial&&ready?(s.round===1?'下轮再用':i?'稍后出牌':'点按出牌'):choosing?'弃掉':burn?'烧掉':ready?(reaction?'回应':tableGames.games[x.op]&&x.op!=='honey'?(count>1?'小游戏':tableGames.games[x.op]):game.dragPlan(i).enabled.length?(count>1?'选杯':'拖到酒杯'):(count>1?'即用':'点按出牌')):
        first?(reaction?game.actionTiming(x.op):s.endless&&duelLevels.capacity.has(x.op)?'改酒量':'特殊牌'):offer?'保留':block;
     const a=choosing?'trade'+i:burn?'burn'+i:ready?'hand'+i:'inspect'+i;
     return cardFace(x,i,a,status,(canUse?'ready ':'')+(reaction?'reaction ':'')+(first&&x===s.drawn?'fresh ':'')+(!canUse&&!first?'sleeping':''),ready&&(s.mode==='plan'||offer));
   }).join('');
   const last=s.played.at(-1);
   if(!count&&last)return caption+'<div class="hand" data-count="1">'+cardFace(last,-1,'','已打出','spent')+'</div>';
   if(!count)return caption+'<div class="emptyHand">'+(s.trial?'本次试梗只演示规则或台词':'本轮没有剩余手牌')+'</div>';
   return caption+'<div class="hand" data-count="'+count+'">'+cards+'</div>';
 }
 function focusPanel(s){
   if(s.request==='jade')return btn('cancel',pouchIcon(kits.byId.SG092)+'<span><b>传玉玺</b>点一杯指定给关羽，或点这里收回玉玺。</span>','jadeChoice');
   let x=s.request===s.ev?s.event:s.guest;
   if(s.mode==='cover')x={...x,id:'SG006ask'};
   if(s.mode==='guess'&&s.request==='guess')x={...x,id:'SG013name'};
   const cancel=game.canCancel();
   const texts={guess:s.guessed!=null?'已报'+s.guessed+'点。选1杯暗酒，猜中关羽喝，猜错自己喝。':null,
     sword:s.first!=null?'已斩'+pos[s.first]+'。再斩1杯，未斩的酒多加'+s.level.two+'点醉意。':null,
     book:s.first!=null?'手牌已弃。再翻开1杯暗酒。':null};
   const text=s.mode==='cover'?'被盖的'+pos[s.chosenIndex]+'为'+s.cups[s.chosenIndex]+'点。点盖碗锁给自己，点另外任意杯移除盖碗。':
    s.mode==='reconsider'?'你选了'+s.cups[s.mine]+'点。点原杯确认，或点别的杯重选。'+(s.denied.length?'最后一次重选。':'最多重选2次。'):
    s.mode==='reply'?({veto:'点剩余杯驳回，关羽改喝该杯。点关羽的杯维持原选。',fork:'点你的杯或关羽的杯将其叉出，改喝剩余杯。点剩余杯不移除。',joke:'点关羽的杯与他交换。点自己的杯保留原选。'})[x.op]:
    texts[s.request]||effect(x);
   return '<div class="hand" data-count="1">'+cardFace(x,-1,cancel?'cancel':'',cancel?'点牌取消':x.type==='E'?'本轮规则':'已出','selecting',false,text)+'</div>';
 }
 function drinkReport(s){
   const r=s.report,side=(name,add,was,total)=>'<span><b>'+name+' <strong>'+sign(add)+'</strong></b><small>'+was+' → '+total+'</small></span>';
   const body=side('你',r.total[0],s.initial[0],s.me)+side('关羽',r.total[1],s.initial[1],s.guan);
   let html=btn('bill',body+'<i>明细 ›</i>','report');
   if(s.tutorial&&s.over)return html+'<p class="closing">打乱后，可出牌或直接选杯。</p>';
   if(s.upcoming){
     const up=s.upcoming;
     html+='<div class="preview"><b>第 '+(s.round+1)+' 轮</b><span>规则　'+esc(up.event.short)+'</span><span>摸牌　'+esc(up.guest.short)+'</span><small>'+esc(duelLevels.text(s,up.event))+'</small></div>';
   }else if(game===free){
     const tip=s.endless?s.over==='win'?'得分 +'+r.reward+'　下局你 +'+duelLevels.meGrowth+'　关羽 +'+duelLevels.guanGrowth:'共击倒 '+s.knockouts+' 次　最终得分 '+s.score:
      s.over==='win'?s.stage===1?'下一局，白发关羽的醉意上限升至 27。':'普通通关！'+extraCards+'。':s.over==='tie'?'同归于醉，本局重来。':'你先醉倒了，明日再战。';
     html+='<div class="closing">'+esc(tip)+btn('verdict','查看结果 ›')+'</div>';
   }else html+='<p class="closing">'+esc(s.challenge&&s.over!=='win'?s.challenge.tip:(!s.over?'试梗结束，点任意杯再试一次。':s.over==='win'?'关羽醉倒，你赢了！':s.over==='loss'?'你先醉倒，关羽获胜。':'双方同时醉倒，平局。'))+'</p>';
   return html;
 }
 function bill(){
   const s=game.s,r=s.report;if(!r)return;
   const line=z=>'<span>'+(z.side?'关羽':'你')+'　'+z.from+' <em class="'+(z.delta<0?'minus':'')+'">'+sign(z.delta)+'</em> → '+z.to+'</span>';
   const row=(title,caption,rows)=>'<section class="billRow"><b>'+esc(title)+'</b><small>'+esc(caption)+'</small>'+rows.map(line).join('')+'</section>';
   sheet('第 '+s.round+' 轮 · 结算明细',s.cupChanges.map(z=>'<section class="billRow"><b>'+esc(z.source.short)+'</b><small>修改杯内点数</small><span>'+pos[z.cup]+'　'+z.from+' '+sign(z.delta)+' → '+z.to+'</span></section>').join('')+s.immediate.map(z=>row(z.source.short,'出牌时',[z])).join('')+
     s.capChanges.map(z=>row(z.source.short,'醉意上限 · 本次无尽有效',[z])).join('')+
     r.steps.map(part=>row(part.source?.short||'本轮饮酒',part.caption,part.rows)).join('')+
     '<p class="totals">你 '+s.me+' / '+s.meMax+'　关羽 '+s.guan+' / '+s.guanMax+'</p>'+
     (r.reward?'<p>本次得分 +'+r.reward+'，其中击倒 1000 分，险胜 +'+(r.reward-1000)+' 分。</p>':''));
 }
 function expression(s){
   if(s.over==='win'||s.over==='tie')return 'tipsy';
   if(s.over==='loss')return 'smile';
   if(s.mode==='result')return s.report.gainB>=s.level.six||s.report.supplement==='boostG'?'shock':s.guan>=s.guanMax-s.level.three?'tipsy':s.report.gainA>s.report.gainB?'smile':'raised';
   if(s.mode==='reply'||s.switched||s.denied.length)return 'shock';
   if(inPlay(s)||s.played.length)return 'raised';
   if(s.guan>=s.guanMax-s.level.two)return 'tipsy';
   if(s.mode==='show'&&s.round>1&&s.me>s.guan||s.mode==='plan'&&s.round===1)return 'smile';
   return 'stern';
 }
 const continueKey=s=>s.tutorial&&s.over?'finishLesson':s.challenge?s.over==='win'&&challengeIndex()<challenges.length-1?'nextC':'retry':s.trial?'retry':!s.over?'next':s.endless&&s.over==='win'?'verdict':s.over!=='loss'?'advance':s.endless?'endless':'again';
 const continueLabel=s=>({finishLesson:'正式开局',nextC:'下一关',again:'从头开始',endless:'再战无尽',verdict:'选锦囊',advance:s.over==='tie'?'重打本局':s.stage===1?'迎战白发关羽':'进入无尽',retry:s.trial?'再试一次':'再试本关',next:'下一轮'})[continueKey(s)];
 // 三种绣色对应三类锦囊，选择页和酒桌沿用同一枚字印。
 function pouchIcon(x){
   return '<svg class="pouchIcon kind'+x.group+'" viewBox="0 0 64 68" aria-hidden="true">'+
     '<path d="M22 18 15 6 24 8 32 3 40 8 49 6 42 18C54 24 60 42 55 52Q50 63 32 63T9 52C4 42 10 24 22 18Z" fill="currentColor" stroke="#f5ce85" stroke-width="1.8"/>'+
     '<path d="M19 22C3 58 34 63 54 48Q51 63 31 62 2 61 10 36ZM27 17 22 8 31 17ZM41 18 45 8 36 17Z" fill="#170c24" opacity=".35"/>'+
     '<g fill="none" stroke="#ffcf7e" stroke-linecap="round"><path stroke-width="2.6" d="M21 17H43M21 20H43"/><path d="M30 18Q14 5 12 15 11 21 30 18M34 18Q50 5 52 15 53 21 34 18M32 19Q63 22 58 39m-3 0h6m-5 2-1 8m3-8v9m2-9 1 8" stroke-width="1.6"/>'+
     '<path d="M32 24 49 41 32 58 15 41Z" fill="#30151d" fill-opacity=".44"/><path d="M12 42Q12 57 28 59M36 59Q50 57 52 42" opacity=".7"/></g>'+
     '<text x="32" y="47" text-anchor="middle" fill="#fff1c7" font-size="17" font-weight="800">'+x.seal+'</text></svg>';
 }
 function pouchBar(s){
   const bar=$('pouch'),p=s.pouch;
   bar.hidden=!p;bar.replaceChildren();
   if(!p){delete document.body.dataset.pouch;return}
   document.body.dataset.pouch=p.id;
   const x=kits.byId[p.id],act={SG092:'用玉玺',SG055:'换新牌',SG105:'否认规则'}[p.id];
   const status=p.id==='SG133'&&s.upcoming?.returned?'还「'+s.upcoming.returned.short+'」':kits.status(s);
   bar.innerHTML=btn('pouchInfo',pouchIcon(x)+'<b>'+esc(x.short)+'</b><span>'+esc(status)+'</span><i>›</i>','pouchDetail')+
     (act&&game.canPouch()?btn('usePouch',act,'pouchAction'):'');
 }
 function pouchInfo(){
   const s=game.s,x=kits.byId[s.pouch?.id];if(!x)return;
   sheet(x.short,'<div class="pouchIntro">'+pouchIcon(x)+'<p>席间锦囊 · 仅本局有效<br><b>'+esc(kits.status(s))+'</b></p></div>'+
     '<p>'+formatted(x.play)+'</p>'+btn('pouchList','查看全部 '+kits.list.length+' 个锦囊 ›','listitem'));
 }
 function pouchList(){
   sheet('席间锦囊','<p>无尽模式每次击倒关羽，各类随机抽一个，三选一。只在下一局生效，不能叠加。</p>'+
     kits.groups.map((name,i)=>'<h3>'+name+'</h3>'+kits.list.filter(x=>x.group===i).map(x=>
       '<div class="pouchIntro">'+pouchIcon(x)+'<p><b>'+esc(x.short)+'</b> <small>'+x.id+'</small><br>'+formatted(x.play)+'</p></div>').join('')).join(''));
 }
 function carryInfo(){
   const s=game.s,view={endless:true,level:duelLevels.level(s.stage+1)};
   sheet('带入下一局的手牌','<p>以下按下一局的酒力显示。'+(s.hand.length>3?'手牌上限回到 3 张，先自选弃掉一张。':'')+'入席时照常摸一张。</p>'+
     s.hand.map(x=>'<div class="cardInfo">'+art.print(x)+'<p><b>'+esc(x.short)+'</b><br>'+formatted(x.op==='zhao'&&s.report.choice==='SG050'?'本轮和下轮各少加'+view.level.three+'点醉意，无需还酒。':duelLevels.text(view,x))+'</p></div>').join(''));
 }
 function growth(s){
   const base=duelLevels.permanentMe(s),next=duelLevels.nextMe(s);
   const extra=s.report.choice==='SG152'?kits.bonus(next):0;
   const old=s.pouch?.bonus;
   const row=(who,from,to,bonus=0)=>'<div><span>'+who+'上限 <em>+'+(to-from)+'</em></span><b>'+from+' <i>→</i> '+(to+bonus)+'</b></div>';
   return '<div class="nextCaps">'+row('你的',base,next,extra)+row('关羽',s.guanMax,duelLevels.nextMax(s))+'</div>'+
     (extra?'<small>祖茂另加 '+extra+' 点，下局共 '+(next+extra)+' 点</small>':old?'<small>本局临时加成 +'+old+' 到期，按 '+base+' 点成长</small>':'');
 }
 function selectPouch(id){
   if(!$('verdict').open||!game.choosePouch(id))return;
   checkpoint();
   for(const b of $('verdict').querySelectorAll('[data-kit]'))b.setAttribute('aria-pressed',String(b.dataset.kit===id));
   $('nextGrowth').innerHTML=growth(game.s);
   const next=$('verdict').querySelector('[data-a=advance]');
   next.disabled=false;next.textContent='继续对饮';
   media.sfx('paper');
 }
 function victoryPouches(s){
   const r=s.report,level=duelLevels.level(s.stage+1);
   const hand=s.hand.map(c=>c.short).join('、');
   const picks=r.options.map(id=>{
     const x=kits.byId[id];
     const text=id==='SG152'?'酒量上限额外提高 25%，下局多 '+kits.bonus(duelLevels.nextMe(s))+' 点。':x.play;
     return '<button class="pouchPick" data-kit="'+id+'" data-a="pick-'+id+'" aria-pressed="'+(r.choice===id)+'">'+pouchIcon(x)+
       '<span><b>'+esc(x.short)+'</b><small>'+esc(text)+'</small></span><i aria-hidden="true"></i></button>';
   }).join('');
   return '<div class="victorySheet draft">'+
     '<div class="victoryTop"><div class="endStamp">胜</div><div><h2 id="outcome">关羽喝吐了！</h2><span>击倒 '+s.knockouts+' 次 · 累计 '+s.score+' 分</span></div>'+
     '<div class="earned"><b>+'+r.reward+'</b><small>险胜 +'+(r.reward-1000)+'</small></div></div>'+
     '<div class="nextSeat"><b>下一局 · 无尽 '+(s.stage-1)+'</b><span>醉意清零 · 酒力 1–'+level.top+' 点</span></div>'+
     '<div id="nextGrowth" aria-live="polite">'+growth(s)+'</div>'+
     (hand?btn('carryInfo','<b>留牌 '+s.hand.length+'</b><span>'+esc(hand)+'</span><i>›</i>','carryInfo'):'<div class="noCarry">没有留牌 · 下局照常摸一张</div>')+
     '<div class="pickTitle"><b>席间锦囊</b><span>三选一 · 仅下一局生效</span></div>'+
     '<div class="pouchPicks" role="group" aria-label="选择一个锦囊">'+picks+'</div>'+
     '<div class="endMenu">'+btn('dismiss','看结算')+btn('advance',r.choice?'继续对饮':'请先选锦囊','primary',!r.choice)+'</div></div>';
 }
 function outcome(s){
   if(s.endless){
     const r=s.report;
     const line=s.guan>=s.guanMax?'同轮喝吐，未计本次击倒':'你先喝吐了，本次无尽结束';
     const hint=r.rank?'本机第 '+r.rank+' 名':'未进入本机前 10 名';
     return '<div class="endScore"><span>'+line+'</span><strong>'+s.score+' <small>分</small></strong><b>共击倒 '+s.knockouts+' 次</b></div><p class="endHint">'+hint+'</p>';
   }
   if(s.over==='win'&&s.stage===1)return '<p class="endHint">「周仓，去取关某珍藏的那一坛！」<br>第二局　关羽上限 <b>18 → 27</b></p>';
   if(s.over==='win'&&s.stage===2)return '<div class="rewards"><b>'+extraCards+'</b><span>「苦肉计」能削关羽的酒量，「一壶伤心酒」能醒酒，也会伤自己的酒量。</span></div>'+
     '<p class="endHint">带 2 张牌入席，你的上限为 '+duelLevels.endlessMe+'，关羽为 '+duelLevels.guanBase(3)+'。每击倒一次，可挑一个席间锦囊。</p>';
   return '<p>「'+esc(s.say.line)+'」</p>'+(s.over==='tie'?'<div class="endHint">平局，重打当前局。</div>':'');
 }
 function verdict(s){
   if(s.tutorial||!s.over&&!s.challenge||s.mode!=='result'||$('verdict').open)return;
   const d=$('verdict'),win=s.over==='win',tie=s.over==='tie';
   const official=game===free,cleared=official&&win&&s.stage===2;
   d.className=(s.over||'loss')+(official?' campaign':'')+(cleared?' cleared':'');
   if(s.endless&&win){
     d.classList.add('pouchWin');d.innerHTML=victoryPouches(s);
     d.showModal();d.scrollTop=0;d.querySelector('button:focus')?.blur();return;
   }
   const title=cleared?'普通模式通关':s.endless?(win?'关羽喝吐了！':'无尽终局'):!s.over?'关羽还没醉！':tie?'同归于醉':win?'关羽醉倒！':'你醉倒了！';
   const left=official?levelName(s):s.challenge?win?'挑战成功':'挑战未通过':tie?'平局':win?'你赢了':'关羽获胜';
   const lost=official&&s.over==='loss';
   const primary=btn(continueKey(s),continueLabel(s),'primary');
   const actions=lost?btn('again','普通模式')+btn('endless',s.endless?'再战无尽':'挑战无尽','primary'):btn('dismiss','看结算')+primary;
   const links=lost?'<div class="endLinks">'+btn('dismiss','看结算')+btn('rank','本地排行榜 ›')+'</div>':'';
   d.innerHTML='<div class="victorySheet"><div class="inkHalo"></div><div class="blades"></div><div class="endStamp">'+(tie?'和':win?'胜':'败')+'</div>'+
    '<div class="endRound">'+left+'　·　第 '+s.round+' 轮</div><h2 id="outcome">'+title+'</h2>'+
    '<div class="endNums"><span>你 <b>'+s.me+'</b> / '+s.meMax+'</span><span>关羽 <b>'+s.guan+'</b> / '+s.guanMax+'</span></div>'+
    (official?outcome(s):'<p>「'+esc(s.say.line)+'」</p>')+'<div class="endMenu">'+actions+'</div>'+links+'</div>';
   d.showModal();d.querySelector('button')?.blur();
 }

 // 直接从当前牌局推导提示，撤销或续档时无需另存步骤。
 function lesson(s){
   const first=s.round===1;
   switch(s.mode){
     case 'show':return ['cup1','点中杯打乱'];
     case 'plan':
       if(first)return ['cup0','点左杯，留牌'];
       if(s.forced!==null)return ['cup2','点右杯喝酒'];
       if(!s.played.length)return ['hand0','点「火烧茅庐」'];
       return ['hand0','点「插标卖首」'];
     case 'aim':return s.request==='fire'?['cup0','点燃左杯']:['cup0','左杯给关羽'];
     case 'result':return first?['next','点「下一轮」继续']:['cup1','你赢了！点中杯开局'];
   }
 }
 function render(action){
   const s=game.s,t=s.trial,c=challengeIndex(),e=s.say,phase=stateStage(s);
   const show=s.mode==='show',done=s.mode==='result';
   const showNext=done&&continueKey(s)==='next';
   let title='',sub='',panel='',choices='',utility='';
   const pts='点数　'+s.menu.join(' · ');
   if(s.mode==='mini')document.body.dataset.mini=s.mini.op;
   else delete document.body.dataset.mini;
   document.body.dataset.mode=s.mode;document.body.dataset.round=String(s.round);
   document.body.dataset.campaign=game!==free?'practice':s.endless?'endless':'normal';
   document.body.dataset.stage=String(s.stage);
   $('portrait').classList.toggle('silver',s.stage>=2);
   $('portrait').setAttribute('aria-label',(s.stage>=2?'白发':'')+'关羽端着酒杯，长髯垂胸');
   document.body.classList.toggle('special-mode',!!t||!!s.challenge);
   document.body.classList.toggle('puzzle',!!s.challenge);
   document.body.dataset.result=done?s.over:'';
   $('trial').innerHTML=trialNav(t,c);
   if(action!=='frame')scores(s);
   const line=e?.line||'今日，关某奉陪。';
   $('line').dataset.face=expression(s);
   // 关羽的桌边接话和原剧短句分开。直接打开试玩也能在浏览器解锁声音后手动听。
   const replay=$('quoteVoice'),key=media.replyKey(t?.type==='T'?t:e);
   replay.hidden=!key||s.mode==='mini';
   if(key){
     const clip=media.voices[key];
     replay.disabled=!clip.audio&&!net;
     if(replay.dataset.key!==key)replay.removeAttribute('aria-busy');
     replay.dataset.key=key;
     replay.setAttribute('aria-pressed',String(media.voiceKey===key));
     replay.setAttribute('aria-label','听'+clip.actor+'原声，'+clip.title);
     replay.title=clip.actor+' · '+clip.title;
   }
   if($('quoteText').textContent!==line){
     $('quoteText').textContent=line;$('quote').className=line.length>22?'long':'';
     if(!touchMotion.matches&&!busy&&action!=='start')$('quote').animate([{opacity:.5},{opacity:1}],{duration:200});
   }
   $('edict').innerHTML=edict(s);
   pouchBar(s);
   switch(s.mode){
     case 'exchange':
       title=s.trimming?'上限回到 3 张，弃一张':'弃一张牌';
       sub=s.trimming?'选好留牌后再摸牌':s.drawQueue?.length?'还有 '+s.drawQueue.length+' 张待摸':'';
       choices='<div class="newDraw">'+cardFace(s.pending,s.hand.length,'tradeNew',s.trimming?'第四张 · 点此弃掉':'新牌 · 点此弃掉','fresh')+'</div>';break;
     case 'show':{
       const pioneer=s.ev==='pioneer';
       title=pioneer?'点杯锁定':'点杯打乱';
       if(s.roll&&!s.challenge&&!t)utility=btn('renew','<span aria-hidden="true">↻</span> 换酒 ×1','renew');
       break;
     }
     case 'plan':{
       const active=s.hand.some(x=>!game.blocked(x.op));
       title=active?'出牌或选杯':s.limit!=null?'点锁定的杯喝酒':s.forced!=null?'点另一杯自己喝':'点杯喝酒';
       sub=pts;
       if(!s.lock&&!s.played.length&&s.hand.some(x=>game.replyCard(x.op)&&!game.fitCard(x.op))&&!active)title='点杯喝酒，选后可回应';
       break;
     }
     case 'aim':
       title=s.request==='jade'?'用玉玺指定关羽的酒':s.first!==null?'再选另一杯':aims[s.request]||'选择酒杯';
       sub=pts;break;
     case 'readMore':title='烧手牌再翻一杯？';sub='点已翻的杯停止';break;
     case 'guess':{
       const oath=s.request==='oath';title=oath?'首杯能到 '+s.level.five+' 点吗？':'点选你要报的点数';
       sub=pts;
       const options=oath?['淡','烈']:[...new Set(s.menu)];
       choices='<div class="onTable guesses">'+options.map(v=>btn('guess'+v,oath?(v==='淡'?'低于 ':'至少 ')+s.level.five+' 点':v+' 点','token')).join('')+'</div>';break;
     }
     case 'edit':{
       const n=s.cups[s.chosenIndex];title='修改'+pos[s.chosenIndex]+'的点数';sub='当前 '+n+' 点';
       choices='<div class="onTable nib">'+duelLevels.edits(s,n).map(i=>btn('write'+i,sign(i-n)+' → '+i+' 点','token')).join('')+'</div>';break;
     }
     case 'mini':{
       const ui=miniTable.board(s.mini,touchMotion.matches);
       title=ui.title;sub=ui.sub;utility=ui.utility;choices=ui.choices;
       if(s.endless&&s.mini.op==='deer'){title='趁热送，还是等肉凉？';sub='热送也会提高关羽上限'}
       break;
     }
     case 'shoot':
       title='箭头进入红区时，点辕门放箭';sub='射中戟上小枝，关羽多加 '+s.level.three+' 点';
       choices=btn('shoot',miniTable.range,'onTable target');break;
     case 'cover':title='点盖碗自己喝，点别杯移除盖碗';sub='';break;
     case 'take':title='点杯喝酒';sub=pts;break;
     case 'offer':title=s.his===null?'点亮牌重选，点杯确定':'点亮牌回应，点杯碰杯';sub=pts;break;
     case 'reconsider':title='点原杯确认，点别杯重选';sub=pts;break;
     case 'reply':title=({veto:'点剩余杯驳回他的选择',fork:'点要叉出去的杯',joke:'点关羽的杯和他交换'})[s.guest.op];sub=pts;break;
     case 'host':title='点杯指定关羽的酒';sub=pts;break;
     case 'opponent':title=t&&t.op==='pick'?'点自己的杯继续':'关羽正在选杯';sub=pts;break;
     case 'chosen':title='举杯对饮';sub='你喝'+pos[s.mine]+'，关羽喝'+pos[s.his];break;
     case 'result':title=roundTitle(s);sub=showNext?'点击酒杯区继续':'点任意杯，'+continueLabel(s);break;
   }
   if(s.challenge&&!done&&!['opponent','chosen'].includes(s.mode))utility=btn('clue','提示','clue');
   const guide=s.tutorial&&lesson(s);
   if(guide){
     title=guide[1];sub='';
     utility=s.over?'':btn('finishLesson','跳过教学','clue');
   }
   if(done)panel=drinkReport(s);
   else if(inPlay(s)&&s.mode!=='readMore'||['reconsider','reply'].includes(s.mode))panel=focusPanel(s);
   else panel=cardRack(s);
   $('table').innerHTML='<div class="table-title"><span><b id="task"></b><small id="detail"></small></span>'+utility+'</div>'+
     '<div class="tray"><div class="desk" aria-hidden="true"><i></i><i></i></div>'+[0,1,2].map(i=>cup(s,i,showNext)).join('')+choices+
     (showNext?btn('next','<span>下一轮</span>','nextRound'):'')+'</div>';
   stage(phase,title,sub);
   $('panel').innerHTML=panel;
   if(guide){
     for(const b of document.querySelectorAll('.cup, .nextRound, #panel [data-drag]')){
       b.removeAttribute('data-drag');
       if(b.dataset.a===guide[0]){
         b.classList.add('lessonTarget');
         b.setAttribute('aria-describedby','task detail');
       }
       else{
         b.disabled=true;
         b.classList.remove('selectable','ready');
         const foot=b.querySelector('.foot');
         if(foot)foot.textContent='';
       }
     }
   }
   if(gauge)gauge.cancel();gauge=null;
   if(s.mode==='shoot'&&!touchMotion.matches)gauge=$('needle').animate([{left:'0%'},{left:'100%'}],{duration:1150,direction:'alternate',iterations:Infinity,easing:'ease-in-out'});
   if(action!=='start'&&oldLine!==e)media.run(e,s.over||s.mode);
   else if(action!=='start'&&oldPhase!==s.mode&&cues[s.mode])media.run(null,s.mode);
   oldPhase=s.mode;oldLine=e;
   if(!t&&!s.challenge)store('seen',memory);
   fit(action==='start'||action==='next');
 }

 function fit(reset=true){
   const root=$('game');
   if(reset)delete root.dataset.tight;
   for(const size of [15,14,13,12]){
     const quote=$('quote'),limit=$('line').clientHeight;
     if(size===15)quote.style.fontSize='';
     if(quote.offsetHeight<=limit+2)break;
     if(parseFloat(getComputedStyle(quote).fontSize)>size)quote.style.fontSize=size+'px';
   }
   if(root.getBoundingClientRect().height>innerHeight+1){
     root.dataset.tight='1';
     if(root.getBoundingClientRect().height>innerHeight+1)root.dataset.tight='2';
   }
   const quote=$('quote');
   for(let size=13;size>=12&&quote.offsetHeight>$('line').clientHeight+2;size--)quote.style.fontSize=size+'px';
 }

 function sheet(title,body,yes=null){
   if($('voiceRows'))media.stopVoice();
   confirmAction=yes;$('sheetbody').innerHTML='<h2 id="dialogTitle">'+esc(title)+'</h2>'+body+(yes?btn('confirm','确认','confirm'):'');
   const close=$('sheet').querySelector('.close');
   close.hidden=false;close.textContent=yes?'取消':'返回';
   if(!$('sheet').open)$('sheet').showModal();
   $('sheetbody').scrollTop=0;
 }
 function menu(){
   const s=game.s,current=free.s;
   const row=(key,label,note)=>btn(key,'<b>'+label+'</b><small>'+note+' ›</small>','listitem');
   const modes='<div class="modeChoices">'+
     btn('reset','<b>普通模式</b><small>从第一局开始</small>')+
     btn('endless','<b>无尽模式</b><small>'+(current?.endless&&current.over!=='loss'?'重新挑战':'全卡池 · 冲榜')+'</small>')+'</div>'+
     '<p class="saveStatus">'+(!archive.available?'浏览器未能存档，进度仅本次有效':current?'已自动存档 · '+levelName(current)+' · 第 '+current.round+' 轮':'任选一种模式开始对饮')+'</p>';
   const controls='<div class="menuTools">'+
     btn('help','<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>玩法<span aria-hidden="true">›</span>')+
     '<div class="speedChoice" role="group" aria-label="动画倍速">倍速'+[1,2].map(n=>
       '<button data-a="speed'+n+'" aria-pressed="'+(n===speed)+'" aria-label="'+n+' 倍速">'+n+'×</button>').join('')+'</div></div>';
   sheet('对局菜单','<div class="gameMenu">'+modes+controls+(net?.menu()||'')+'<div class="options">'+(game===free?'':row('free','返回对局','保留原进度'))+
     row('rank','无尽排行榜',archive.board.length?'最高 '+archive.board[0].score+' 分':'本地前 10 名')+
     row('record','战报',game===free?levelName(s):s.trial?'试梗':'残局')+
     row('collection','无尽新牌',countNew('cards')+' 手牌 · '+countNew('events')+' 规则')+
     row('pouchList','席间锦囊','无尽 · '+kits.list.length+' 计')+
     row('minis','小游戏试玩',Object.keys(tableGames.games).length+' 张牌')+
     row('voices','名台词原声',voiceCount+' 段')+
     row('replayIntro','重看开场','换大盏')+
     row('challenge','残局挑战',solved.size+' / '+challenges.length)+
     row('catalog','按热度试梗',items.length+' 个')+
     (game===free?'':row('retry','重新开始','再试一次'))+'</div></div>');
   $('sheet').querySelector('.close').textContent='继续游戏';
 }
 function startMode(endless){
   if(game===free)return begin(true,endless);
   // 试梗和残局由地址片段控制。先备好正式对局，再交给现有的返回流程入席。
   free.newGame(null,!!free.s?.over,{endless});
   go('');
 }
 function chooseMode(endless){
   const current=free.s;
   const restarting=current?.endless&&current.over!=='loss';
   // 通关记录只控制难度提醒。无尽终局的「再战」沿用一键重开。
   if(endless&&!free.unlocked&&($('sheet').open||!current?.endless)){
     const note=restarting?'重新挑战会替换进度，本局不入榜。':
       current&&!current.over?'将替换当前进度，保留战绩和榜单。':'首局你的酒量是 '+duelLevels.endlessMe+' 点，关羽是 '+duelLevels.guanBase(3)+' 点。';
     sheet('无尽挑战','<div class="endlessConfirm"><span class="noticeMark" aria-hidden="true">酒</span>'+
       '<div id="difficulty" role="alert"><h3>无尽模式难度较高</h3><p>你确定不先玩玩普通模式吗？</p><small>'+note+'</small></div>'+
       '<div class="confirmActions">'+btn('cancelEndless',$('verdict').open?'返回结算':'返回菜单')+
       btn('confirmEndless',restarting?'重新挑战':'挑战无尽','primary')+'</div></div>');
     $('sheet').querySelector('.close').hidden=true;
     $('sheetbody').querySelector('[data-a=cancelEndless]').focus({preventScroll:true});
     return;
   }
   if(!current||current.over==='loss'||endless&&!restarting)return startMode(endless);
   sheet(endless?'从无尽第一局开始？':'从普通第一局开始？','<p>将替换当前进度，保留通关记录和本地榜单。'+(restarting?'中途离开不计入排行榜。':'')+'</p>',()=>startMode(endless));
 }
 function cancelEndless(){
   if($('verdict').open)return $('sheet').close();
   menu();
   $('sheetbody').querySelector('[data-a=endless]').focus({preventScroll:true});
 }
 function collection(){
   const view=free.s?.endless?free.s:{endless:true,level:duelLevels.level(3)};
   const group=type=>items.filter(x=>x.type===type&&free.pools.exclusive.has(x.op));
   const special=x=>duelLevels.capacity.has(x.op);
   const cards=group('C');
   const block=(title,list)=>'<h3>'+title+' · '+list.length+'</h3>'+list.map(x=>'<div class="cardInfo">'+art.print(x)+'<p><b>'+esc(x.short)+'</b><br>'+formatted(duelLevels.text(view,x))+'</p></div>').join('');
   sheet('无尽新牌','<p>以下是无尽第 '+(view.stage?view.stage-2:1)+' 局的牌效。上限变化保持到本次无尽结束。</p>'+
     block('改变酒量',cards.filter(special))+block('其他手牌',cards.filter(x=>!special(x)))+block('本轮规则',group('E')));
   net?.collection();
 }
 function ranking(){
   const s=free.s,board=archive.board;
   const current=s?.endless?'<div class="myScore"><b>'+(s.over==='loss'?'本次结算':'本次无尽')+'</b><strong>'+s.score+' 分</strong><small>击倒 '+s.knockouts+' 次　累计醉意 '+s.drunkSum+'</small></div>':'';
   const rows=board.map((r,i)=>{
     const d=new Date(r.at),pad=n=>String(n).padStart(2,'0');
     const date=(d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes());
     return '<tr'+(s?.report?.finishedAt===r.at?' class="latest"':'')+'><th scope="row">'+(i+1)+'</th><td>'+r.score+'</td><td>'+r.knockouts+'</td><td>'+r.drunkSum+'</td><td>'+date+'</td></tr>';
   }).join('');
   const list=rows?'<table class="ranking"><thead><tr><th>名次</th><th>得分</th><th>击倒</th><th>醉意</th><th>日期</th></tr></thead><tbody>'+rows+'</tbody></table>':
     '<p class="emptyRanks">还没有成绩。从菜单选择「无尽模式」，来开榜吧！</p>';
   sheet('无尽排行榜',current+list+'<p class="rankNote">每击倒关羽一次得 <b>1000 分</b>。每次击倒时，记下你的当前醉意，累计越高，险胜加分越多，总加分不超过 999 分。</p>'+
     '<p class="rankNote">险胜分 = 1000 × 累计醉意 ÷（累计醉意 + 40），向下取整。自己喝吐时入榜，仅保留本机前 10 名。</p>'+
     (!archive.available?'<p>浏览器未能写入存档，榜单仅本次有效。</p>':''));
 }
 function help(){
   const s=game.s;
   sheet('怎么玩',
    '<p class="example"><b>关羽先醉你赢，你先醉就输。</b>　醉意条满了就会醉倒。尽量自己喝淡酒，把烈酒留给关羽。你的醉意上限是 '+s.meMax+' 点，关羽是 '+s.guanMax+' 点。整轮算完才判胜负。'+(s.endless?'你达到上限就结束，同轮都喝吐也不计击倒。':'同轮都达到上限算平局。')+'</p>'+
    (game===free?'<p><b>普通模式</b>　连赢两局即可通关。首局关羽上限 18，第二局白发关羽上限 27。平局重打当前局，落败从第一局开始。</p>'+
      '<p><b>无尽模式</b>　可从菜单直接挑战。'+extraCards+'。起手 2 张，你的上限 '+duelLevels.endlessMe+'，关羽上限 '+duelLevels.guanBase(3)+'。每击倒一次，双方醉意归零，保留手牌与永久上限变化。下局你的上限 +'+duelLevels.meGrowth+'，关羽 +'+duelLevels.guanGrowth+'，酒的最高点 +1。'+vessels.strongAt+' 点及以上用金色兽耳盏。你喝吐时结束，同时喝吐也算输。</p>'+
      '<p><b>席间锦囊</b>　每次击倒关羽，在三计中选一个，点「继续对饮」确认。仅下一局生效。点锦囊看详情，有主动效果时点右侧按钮。菜单可查看全部 '+kits.list.length+' 计。</p>'+
      '<p><b>每次击倒 1000 分</b>　击倒时你的醉意越高，险胜加分越多，累计最多再加 999 分。菜单里可以查本地榜。进度自动保存在这个浏览器，清除网站数据会清空存档。</p>':'')+
    '<p><b>先看酒，再点杯</b>　酒越烈，杯越大。每点酒默认增加 1 点醉意。点任意杯开始打乱。酒罩一样大，揭罩后才看得到杯型和点数。'+(s.challenge?'残局只打一轮。':s.trial?'试梗固定杯位，只打一轮。':'每局备酒时可换酒 1 次，不换规则和牌。')+'</p>'+
    '<p><b>出牌或选杯</b>　每轮摸 1 张牌，可以不出，也可以连出多张。未出的牌留到下轮，本局最多存 '+kits.limit(s)+' 张。手牌已满，点要弃的那张，新牌也能弃。</p>'+
    '<p>亮边的牌可以用。需要目标的牌可拖到酒杯上，或点牌后再点杯。移出酒桌松手取消拖动。反应牌在选杯后亮起，点亮牌使用，直接点选好的杯就保留牌。</p>'+
    '<p><b>双方选杯</b>　你点杯后，'+(s.trial?'关羽按预设顺序选杯。':opponentRule(s))+'锁定的杯必须喝。已移除的杯双方不能选，已排除的杯只有你不能选。</p>'+
    '<p><b>碰杯结算</b>　比较大小看杯内数字，杯外加减只影响醉意。碰杯后，酒杯分别移向双方。先记基础醉意，再逐项加减。点击本轮分数可查看明细。点击酒杯区的「下一轮」继续。</p>'+
    '<p><b>本轮规则</b>　备酒时自动展开一次，点任意处收起。点规则牌可重看。除「换大盏」可点规则牌开启，其余自动生效或提示选杯。没有固定轮数，越往后越容易抽到烈酒和高风险效果。</p>'+
    '<p class="example"><b>换大盏</b>　你选 5 点，关羽选 3 点，剩余 4 点。若开启，你增加 5 点，关羽补喝后增加 7 点。同点不补喝。</p>'+
    '<p>菜单可试梗、挑战残局或查看战报。试玩和残局使用基础牌效，不影响正式进度。在菜单中可切换动画倍速。出牌或结算时可点「定格」细看，点「跳过动画」直接继续。</p>');
 }
 function describe(i){
   const s=game.s,x=s.hand[i];if(!x)return;
   const why=game.blocked(x.op);
   const when=game.replyCard(x.op)?game.actionTiming(x.op)+'可以回应':'盖杯打乱后，选杯前使用';
   const status=s.mode==='show'?when:why;
   sheet(x.short,'<div class="cardInfo">'+art.print(x)+'<p>'+formatted(effect(x))+'</p></div><p class="example">'+esc(status)+'</p>');
 }
 function played(){
   const s=game.s;
   sheet('本轮已出 '+s.played.length+' 张',s.played.map(x=>'<div class="cardInfo">'+art.print(x)+'<p><b>'+esc(x.short)+'</b><br>'+formatted(effect(x))+'</p></div>').join(''));
 }

 const voiceCount=Object.keys(media.voices).length;
 const searchText=s=>s.toLowerCase().replace(/[\s，。！、？,.!?「」·…]/g,'');
 const voiceIndex=Object.entries(media.voices).map(([key,v])=>{
   const x=byId.get(v.sg);
   return {key,v,find:searchText([v.sg,x?.name,x?.short,v.actor,v.title,v.when].join('|'))};
 });
 function voiceMenu(){
   media.stopTrack();media.stopVoice();
   const muted=!media.enabled?'声音已关闭':!media.volume?'总音量为零':!media.voiceLevel?'台词音量为零':'';
   const tabs=['全部','对饮','出牌','结算','接话'].map((title,i)=>'<button data-group="'+title+'" aria-pressed="'+!i+'">'+title+'</button>').join('');
   const rows=voiceIndex.map(({key,v})=>{
     const hear='<button class="voicePlay" data-a="hear-'+key+'" '+(v.audio||net?'':'disabled title="原声加载中"')+' aria-pressed="false" style="--length:'+v.ms+'ms">'+
       '<span class="playMark" aria-hidden="true"></span><span class="voiceText"><span class="voiceActor">'+esc(v.actor)+'</span> '+
       '<b>'+esc(v.title)+'</b><small>'+esc(v.when)+'</small></span></button>';
     const label=v.trial==='intro'?'开场':'试玩';
     const trial=v.trial?'<button class="voiceTry" data-a="try-'+key+'" aria-label="'+label+esc(v.title)+'">'+label+' ›</button>':'';
     return '<div class="voiceRow" data-kind="'+v.group+'">'+hear+trial+'</div>';
   }).join('');
   sheet('名台词原声','<div class="voiceBar">'+btn('sound','声音设置 ›')+'</div>'+
     '<div class="voiceFilters"><div class="voiceFind"><input type="search" id="voiceFind" placeholder="搜人物、梗名或台词" aria-label="搜索人物、梗名或台词"><small id="voiceCount" role="status">'+voiceCount+' 段</small></div>'+
     '<div id="voiceTabs" role="group" aria-label="按触发时机筛选">'+tabs+'</div></div>'+
     loadNote()+'<p id="voiceNote" role="status" '+(muted?'':'hidden')+'>'+muted+(muted?'，可在声音设置里调整。':'')+'</p>'+
     '<div id="voiceRows">'+rows+'</div><p id="noVoices" hidden>没有匹配的原声，换个词或切到“全部”试试。</p>');
   const allRows=Array.from($('voiceRows').children);
   function filter(){
     const group=$('voiceTabs').querySelector('[aria-pressed=true]').dataset.group;
     const terms=$('voiceFind').value.trim().split(/\s+/).map(searchText);
     let count=0;
     allRows.forEach((row,i)=>{
       row.hidden=(group!=='全部'&&row.dataset.kind!==group)||!terms.every(term=>voiceIndex[i].find.includes(term));
       if(!row.hidden)count++;
       else if(media.voiceKey===voiceIndex[i].key)media.stopVoice();
     });
     $('voiceCount').textContent=count+' 段';
     $('noVoices').hidden=count>0;
     $('sheetbody').scrollTop=0;
   }
   $('voiceFind').oninput=filter;
   $('voiceTabs').onclick=e=>{
     const pick=e.target.closest('button');if(!pick)return;
     media.stopVoice();
     for(const tab of $('voiceTabs').children)tab.setAttribute('aria-pressed',String(pick===tab));
     filter();
   };
 }
 function audition(key){
   const button=$('voiceRows')?.querySelector('[data-a="hear-'+key+'"]');
   if(!button)return;
   if(media.voiceKey===key){media.stopVoice();return}
   if(!media.enabled||!media.volume||!media.voiceLevel){
     $('sheetbody').scrollTop=0;
     $('voiceNote').hidden=false;return;
   }
   const started=media.playVoice(key,()=>button.setAttribute('aria-pressed','false'),true);
   if(started)button.setAttribute('aria-pressed','true');
   else{
     const note=$('voiceNote');note.textContent='当前无法播放，请稍后再试。';note.hidden=false;
     $('sheetbody').scrollTop=0;
   }
 }
 function loadNote(){
   return window.SGLOADING?'<p id="loadingNote" class="soundHint">'+loadText()+'</p>':'';
 }
 function loadText(){
   const key=media.themeKey;
   if(!media.clips.has(key)&&!window.SGAUDIO[key])return media.clipNames[key]+'加载中，可先选杯出牌。';
   return '原声已加载 '+voiceIndex.filter(row=>row.v.audio).length+' / '+voiceCount+' 段，可先试听亮起的台词。';
 }
 function soundSettings(message='',highlight=''){
   const scroll=$('soundMessage')?$('sheetbody').scrollTop:0;
   const range=(key,label,value,max)=>'<div class="inpoint">'+label+' <input type="range" min="0" max="'+max+'" step="0.01" value="'+value+'" data-range="'+key+'" aria-label="'+label+'位置">'+
      '<input type="number" min="0" max="'+max+'" step="0.01" value="'+value+'" inputmode="decimal" data-seconds="'+key+'" aria-label="'+label+'秒数"> 秒</div>';
   const block=key=>{
     const file=media.clips.get(key),theme=key===media.themeKey,remix=key==='remix';
     const point=file?.max?range(key,file.intro?'循环起点':'起点',+file.offset.toFixed(2),file.max)+range(theme?'end':'slideEnd',file.intro?'循环终点':'终点',+file.end.toFixed(2),+file.duration.toFixed(2)):'';
     const label=file?.intro?'首遍从头播放，之后只循环选段':remix&&!file?'无尽模式 · 前奏只播一次':theme?(remix?'无尽模式':'普通与试玩')+' · 跨轮循环':'掀桌、否决或猜点等操作前，每轮最多 1 次';
     const filled=file||window.SGAUDIO[key];
     const name=file?.name||(remix?'《关羽之歌》无说唱版 · 1 分 54 秒':theme?'赵季平 · 原曲 · 1 分 20 秒':filled?'《刺杀董卓》原声片段':'未导入原声，当前不播放。可选取最长 12 秒。');
     const choose='<label>'+(theme?'本机替换':filled?'换文件':'导入原声')+'<input type="file" data-track="'+key+'" accept="audio/*,video/*,.m4a,.mp4,.mov,.webm,.ogg" aria-label="选择'+media.clipNames[key]+'文件"></label>';
     const buttons=theme?btn('pauseBgm',media.paused?'继续':'暂停')+btn('preview-theme',file&&!file.intro?'从起点播':'从头播放','',!filled):filled?btn('preview-slide','试听选段'):'';
     return '<section class="audioBox"><b>'+esc(media.clipNames[key])+'</b><span>'+label+'</span><small>'+esc(name)+'</small>'+
      point+'<div>'+buttons+choose+(file?btn('clear-'+key,remix?'恢复内置':theme||window.SGAUDIO.slide?'恢复原曲':'移除'):'')+'</div></section>';
   };
   sheet('声音设置','<div class="audioToggle">'+btn('mute',media.enabled?'关闭声音':'开启声音','option')+
    '<div><label>总音量 <input type="range" min="0" max="100" value="'+Math.round(media.volume*100)+'" id="loudness"></label>'+
    '<label>背景乐 <input type="range" min="0" max="100" value="'+Math.round(media.level*100)+'" id="musicLevel"></label>'+
    '<label>台词 <input type="range" min="0" max="100" value="'+Math.round(media.voiceLevel*100)+'" id="voiceLevel"></label></div></div>'+
    btn('voices','<b>名台词原声</b><small>试听 '+voiceCount+' 段 ›</small>','listitem')+
    loadNote()+(net?.panel()||'')+block(media.themeKey)+block('slide')+
    '<p class="soundHint" role="status" id="soundMessage">'+esc(message||'普通与无尽的背景乐可分别替换，仅在当前浏览器生效。视频只播放声音，文件不上传。超过 32 MB 的文件仅本次有效。')+'</p>');
   net?.plan();
   $('loudness').oninput=ev=>{media.setVolume(+ev.target.value/100);net?.plan()};
   $('musicLevel').oninput=ev=>{media.setLevel(+ev.target.value/100);net?.music()};
   $('voiceLevel').oninput=ev=>{media.setVoiceLevel(+ev.target.value/100);net?.plan()};
   for(const r of $('sheetbody').querySelectorAll('[data-range]')){
     const key=r.dataset.range,n=r.nextElementSibling;
     const set=value=>{
       const result=key==='end'?media.setEnd(value):key==='slideEnd'?media.setEnd(value,true,'slide'):media.setOffset(key,value);
       if(key==='slide'){
         const end=$('sheetbody').querySelector('[data-range="slideEnd"]');
         end.value=end.nextElementSibling.value=+media.clips.get(key).end.toFixed(2);
       }
       return +result.toFixed(2);
     };
     r.oninput=()=>{n.value=set(r.value)};
     r.onchange=()=>{r.value=n.value=set(r.value)};
     n.oninput=()=>{if(n.value!=='')r.value=set(n.value)};
     n.onchange=()=>{n.value=r.value=set(n.value)};
   }
   $('sheetbody').scrollTop=scroll;
   if(highlight){
     const section=$('sheetbody').querySelector('[data-track="'+highlight+'"]')?.closest('section');
     if(section)section.scrollIntoView({block:'nearest'});
     if(highlight==='slide')$('soundMessage').scrollIntoView({block:'nearest'});
   }
 }

 media.ready.then(()=>{if($('sheet').open&&$('soundMessage'))soundSettings()});
 document.addEventListener('change',async ev=>{
   const input=ev.target,key=input.dataset?.track,file=input.files?.[0];if(!key||!file)return;
   try{
     media.unlock();
     if($('soundMessage'))$('soundMessage').textContent='正在读取本机音轨…';
     const saved=await media.attach(key,file);
     net?.music();
     const hint=media.clips.get(key)?.intro?'已读取循环点，前奏只播一次。':'可设置循环起点和终点。';
     if($('soundMessage')&&$('sheet').open&&(key==='slide'||key===media.themeKey))soundSettings((saved?'已保存在本机浏览器。':'仅本次打开时有效。')+(key!=='slide'?(media.enabled?hint:'请开启声音。'):'设定原声起止时间后可试听，最长 12 秒。'),key);
   }catch(err){if($('soundMessage')&&$('sheet').open){input.value='';$('soundMessage').textContent=err.message;$('soundMessage').scrollIntoView({block:'nearest'})}}
 });

 function records(){
   const rows=game.s.history.filter(h=>!h.spoken);
   const list=rows.map((h,i)=>((i===0||rows[i-1].round!==h.round)?'<h3>第 '+h.round+' 轮</h3>':'')+'<div class="log"><span>'+esc(h.title)+'</span><span>'+esc(h.line)+'</span></div>').join('');
   const stats=archive.records,s=game.s;
   const summary=s.endless?'击倒 '+s.knockouts+' 次　'+s.score+' 分<br>击倒时累计醉意 '+s.drunkSum:
     stats.win+' 胜　'+stats.loss+' 负　'+stats.tie+' 平<br>当前连胜 '+stats.streak+'　最高连胜 '+stats.best;
   sheet('对局战报',(game===free?'<p class="totals">'+levelName(s)+'　'+summary+'</p>':'')+list);
   $('sheetbody').scrollTop=$('sheetbody').scrollHeight;
 }
 function miniMenu(){
   const rows=Object.entries(tableGames.games).map(([op,verb])=>{
     const x=game.ops[op];
     return btn('go'+x.rank,'<span>'+art.prop(op)+'<b>'+esc(x.short)+'</b></span><small>'+verb+' ›</small>','listitem');
   });
   sheet('小游戏试玩','<div class="options miniMenu">'+rows.join('')+'</div>');
 }
 function challengeMenu(){
   sheet('残局挑战','<p>在1轮内获胜。关羽默认选剩余酒杯中点数最低的一杯。本轮规则和特殊牌可以改变他的选择。</p><div class="options">'+challenges.map((c,i)=>btn('stage'+i,'<b>第 '+(i+1)+' 关　'+esc(c.title)+'</b><small>'+(solved.has(i)?'已通过 ✓':'挑战 ›')+'</small>','listitem')).join('')+'</div>');
 }
 function catalog(){
   sheet('试梗','<input id="q" type="search" aria-label="搜索梗或牌名" placeholder="搜索梗或牌名"><div id="filters">'+[['','全部'],['E','本轮规则'],['C','特殊牌'],['T','台词'],['A','声音']].map(([v,k],i)=>'<button data-type="'+v+'" aria-pressed="'+(i===0)+'">'+k+'</button>').join('')+'</div><div id="list"></div>');
   let type='';
   const filter=()=>{
     const term=$('q').value.trim().toLowerCase();
     $('list').innerHTML=items.filter(x=>(!type||type===x.type)&&[x.name,x.short,x.line].join(' ').toLowerCase().includes(term)).map(x=>btn(x.type==='A'?'sound':'go'+x.rank,'<span>'+x.rank+'　'+esc(x.type==='T'?x.name:x.short)+'</span><small>'+(['E','C'].includes(x.type)&&free.pools.exclusive.has(x.op)?'无尽 · ':'')+({E:'本轮规则',T:'台词',A:'音效',C:'特殊牌'})[x.type]+' ›</small>','listitem')).join('')+((type==='A'||!type)&&('关羽之歌'.includes(term))?btn('sound','<span>关羽之歌</span><small>声音设置 ›</small>','listitem'):'')||'<p>没有匹配的内容。</p>';
   };
   $('q').oninput=filter;
   $('filters').onclick=ev=>{const b=ev.target.closest('[data-type]');if(!b)return;type=b.dataset.type;for(const other of $('filters').children)other.setAttribute('aria-pressed',String(other===b));filter()};
   filter();
 }
 function checkpoint(){
   net?.plan(game.s);
   if(game!==free)return;
   archive.save(free);
   document.body.classList.toggle('storageOff',!archive.available);
 }
 function updateStats(){
   if(game.s.challenge&&game.s.over==='win'){solved.add(challengeIndex());store('solved',[...solved])}
   checkpoint();
 }
 function useCup(s,i){
   if(!cupAction(s,i))return false;
   switch(s.mode){
     case 'show':return game.hide(i);
     case 'offer':return game.pass();
     case 'opponent':return s.trial?.op==='pick';
     case 'cover':return game.decide(i===s.chosenIndex?'undo':'ban');
     case 'readMore':return game.decide('stop');
     case 'reconsider':return s.mine===i?game.reconsider(false):game.reconsider(true)&&game.aim(i);
     case 'reply':{
       const pick=s.guest.op==='fork'?i===s.mine?'mine':i===s.his?'his':'keep':
                  s.guest.op==='veto'?i===s.his?'keep':'reject':i===s.his?'swap':'keep';
       return game.reply(pick);
     }
     case 'result':return dispatch(continueKey(s));
     default:return game.aim(i);
   }
 }

 function dispatch(a,input){
   const s=game.s;
   switch(a){
     case 'expandRule':return showRule();
     case 'menu':return menu();
     case 'assets':return net?.downloads();
     case 'replayIntro':
       $('sheet').close();media.stopVoice();media.stopTrack();
       intro.start();return;
     case 'quoteVoice':{
       const key=$('quoteVoice').dataset.key;
       if(media.voiceKey===key)media.stopVoice();
       else if(!media.enabled||!media.volume||!media.voiceLevel)soundSettings('请先开启声音并调高台词音量。');
       else media.playVoice(key,null,true);
       return;
     }
     case 'played':return played();
     case 'bill':return bill();
     case 'verdict':return verdict(s);
     case 'rank':return ranking();
     case 'collection':return collection();
     case 'pouchInfo':return pouchInfo();
     case 'pouchList':return pouchList();
     case 'carryInfo':return carryInfo();
     case 'usePouch':return game.usePouch();
     case 'dismiss':return $('verdict').close();
     case 'challenge':return challengeMenu();
     case 'clue':return sheet(s.challenge.title+' · 提示','<p>'+esc(s.challenge.tip)+'</p>');
     case 'catalog':return catalog();
     case 'minis':return miniMenu();
     case 'voices':return voiceMenu();
     case 'miniFlip':return s.mode==='mini'&&game.decide('flip');
     case 'serve':return s.mode==='mini'&&game.decide(input?.value);
     case 'miniStart':return s.mode==='mini'&&game.decide('start');
     case 'recall':return s.mode==='mini'&&game.decide('again');
     case 'help':return help();
     case 'skip':return media.stop();
     case 'record':return records();
     case 'close':return $('sheet').close();
     case 'confirm':$('sheet').close();confirmAction?.();return;
     case 'speed1':case 'speed2':
       speed=Number(a.at(-1));store('speed',speed);
       for(const button of document.querySelectorAll('.speedChoice button'))button.setAttribute('aria-pressed',String(button.dataset.a===a));
       media.sfx('tap');return;
     case 'sound':media.stopTrack();media.stopVoice();return soundSettings();
     case 'pauseBgm':media.pauseTheme(!media.paused);soundSettings();return;
     case 'music128':case 'music96':net?.quality(+a.slice(5));return;
     case 'retryMedia':net?.retry();return;
     case 'cacheAll':case 'cacheClear':net?.cache(a);return;
     case 'mute':media.toggle();syncSound();soundSettings();if(media.enabled)media.sfx('glass');return;
     case 'free':return go('');
     case 'nextT':return go(items[s.trial.rank].id);
     case 'prev':return go(items[s.trial.rank-2].id);
     case 'nextC':return go('C'+(challengeIndex()+2));
     case 'retry':case 'again':return begin(true);
     case 'advance':
       if(game===free&&game.advance())begin();
       return;
     case 'finishLesson':return begin(true);
     case 'reset':case 'endless':return chooseMode(a==='endless');
     case 'cancelEndless':return cancelEndless();
     case 'confirmEndless':return startMode(true);
     case 'next':return game.next();
     case 'cancel':return game.cancel();
     case 'renew':return game.renew();
     case 'order':return game.order(!s.order);
     case 'resume':return true;
     case 'shoot':{
       const before=$('targetLine').getBoundingClientRect(),arrow=$('needle').getBoundingClientRect();
       const pct=Math.min(100,Math.max(0,(arrow.x+arrow.width/2-before.x)*100/before.width));
       if(gauge)gauge.cancel();gauge=null;
       $('needle').style.left=pct+'%';
       return game.decide(pct);
     }
     default:
       if(a.startsWith('pick-'))return selectPouch(a.slice(5));
       if(a.startsWith('hear-'))return audition(a.slice(5));
       if(a.startsWith('try-')){
         const id=media.voices[a.slice(4)]?.trial;
         if(id==='intro')return dispatch('replayIntro');
         if(id)go(id);
         return;
       }
       if(/^mini\d+$/.test(a))return s.mode==='mini'&&game.decide(+a.slice(4));
       if(a.startsWith('stage'))return go('C'+(Number(a.slice(5))+1));
       if(a.startsWith('go'))return go(items[+a.slice(2)-1].id);
       if(a.startsWith('guess'))return game.guess(a.slice(5));
       if(a.startsWith('cup'))return useCup(s,+a.slice(3));
       if(a.startsWith('hand'))return game.use(+a.slice(4));
       if(a.startsWith('trade'))return game.exchange(a==='tradeNew'?-1:+a.slice(5));
       if(a.startsWith('burn'))return game.decide(+a.slice(4));
       if(a.startsWith('inspect'))return describe(+a.slice(7));
       if(a.startsWith('write'))return game.decide(+a.slice(5));
       if(a.startsWith('preview-')){
         if(!media.enabled){media.toggle();syncSound();soundSettings()}
         if(!media.volume||a==='preview-theme'&&!media.level){$('soundMessage').textContent='当前音量为零，请先调高音量。';return}
         if(a==='preview-theme'&&media.paused){media.pauseTheme(false);soundSettings()}
         const file=media.clips.get(media.themeKey);
         const hint=(file?file.intro:media.themeKey==='remix')?'正在从头播放，前奏只播一次。':'正在从起点循环播放。关闭面板后音乐继续。';
         $('soundMessage').textContent=a==='preview-theme'?hint:'正在试听提示音。';
         media.playTrack(a.slice(8),true).then(ok=>{if(!ok&&$('soundMessage')&&$('sheet').open)$('soundMessage').textContent='试听未开始，请重试或更换音频。'});return;
       }
       if(a.startsWith('clear-')){media.attach(a.slice(6),null).then(()=>{net?.music();if($('soundMessage')&&$('sheet').open)soundSettings(a==='clear-remix'?'已恢复《换大盏 Remix》。':a==='clear-theme'?'已恢复《关羽之歌》原曲。':window.SGAUDIO.slide?'已恢复原声。':'已移除，提示音不再播放。')});return}
   }
 }
 async function run(a,el,input){
   if(pulse){closeRule();return}
   if(a==='hold'){fx.hold();return}
   if(a==='fast'){fx.skip();return}
   if(a==='skip'){media.stop();return}
   if(busy)return;
   if(a==='deliver'){arrived();return}
   if(a==='liftPot'||a==='liftStove'){
     const putBack=meal?.src===el;putDown();
     if(!putBack)liftMeal(el.dataset.carry,el);
     return;
   }
   if(meal||grip)putDown();
   const s=game.s;
   if(a.startsWith('cup')&&s.mode==='result')a=continueKey(s);
   const before={...s,pouch:s.pouch&&{...s.pouch},hand:s.hand.slice(),played:s.played.slice(),info:s.info.map(x=>({...x,mods:x.mods.slice()})),cups:s.cups.slice(),denied:s.denied.slice()};
   before.pendingShout=game.canCancel();
   if(a.startsWith('hand'))before.guest=s.hand[+a.slice(4)];
   s.changes=[];
   if(dispatch(a,input)!==true)return;
   if(input?.gesture&&a.startsWith('hand')&&s.mode==='mini'&&s.mini.op==='table')game.decide('flip');
   checkpoint();
   before.input=input;
   if(a.startsWith('hand'))a='guest';
   if(before.mode==='show'&&a.startsWith('cup'))a='hide';
   busy=true;
   const turn=fx.lock();
   try{
     await fx.play(turn,a,before,el);
   }catch(error){
     if(!fx.cancelled(error)){
       console.error(error);
       if(s.mode==='opponent')game.opponent();
       if(s.mode==='chosen')game.resolve();
       if(s.mode==='result')updateStats();
       render('repair');
     }
   }finally{
     if(fx.unlock(turn)){
       busy=false;
       if(!game.s.tutorial&&game.s.mode==='result'&&(game.s.over||game.s.challenge)){
         verdict(game.s);fx.ending(game.s,turn);
       }
       if(a==='next')showRule(true);
     }
   }
 }

 // 按下预览，抬手时才真正使用特殊牌。拖动的只有道具，原始剧照留在原位。
 let drag=null,suppressClick=false;
 function cancelDrag(){
   if(!drag)return;
   const d=drag;drag=null;
   if(d.src.hasPointerCapture?.(d.id))d.src.releasePointerCapture(d.id);
   if(d.ghost){
     d.ghost.remove();d.arrow.remove();document.body.classList.remove('dragging');
     d.src.classList.remove('dragFrom');
     for(const node of [...d.cups,d.tray])node.classList.remove('dropOk','dropOn');
     if($('task')){$('task').textContent=d.title;$('detail').textContent=d.note}
   }
 }
 function placeDrag(e){
   const d=drag;
   if(!d||d.id!==e.pointerId)return;
   if(!d.ghost){
     if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<9)return;
     suppressClick=true;
     d.src.setPointerCapture?.(d.id);media.unlock();media.sfx('paper');
     const arrow=d.arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
     arrow.classList.add('aimLine');
     arrow.innerHTML='<path class="edge"/><path class="trail"/><path class="marks"/><g><path class="tip" d="M0 -5 L-11 18 L0 13 L11 18 Z"/></g>';
     $('moving').append(arrow);
     const point=d.src.getBoundingClientRect();d.base=[point.x+point.width/2,point.y+point.height*.44];
     const pic=d.ghost=document.createElement('div');pic.className='carry';
     pic.innerHTML=art.prop(d.op)+'<span></span>';$('moving').append(pic);
     d.src.classList.add('dragFrom');
     document.body.classList.add('dragging');
     d.enabled.forEach(i=>d.cups[i].classList.add('dropOk'));
     if(!d.enabled.length)d.tray.classList.add('dropOk');
     $('task').textContent=d.response?'拖到选好的杯上回应':d.enabled.length?aims[d.op]||'选择目标':'拖到酒桌上出牌';
   }
   e.preventDefault();
   const x=e.clientX,y=e.clientY;
   const r=d.tray.getBoundingClientRect();
   const inside=!d.enabled.length?(x>=r.left&&x<=r.right&&y>=r.top-8&&y<=r.bottom+8?-1:undefined):d.enabled.find(i=>{const r=d.cups[i].getBoundingClientRect();return x>=r.left-3&&x<=r.right+3&&y>=r.top-5&&y<=r.bottom+10});
   if(inside!==d.hover){
     d.cups.forEach((el,i)=>el.classList.toggle('dropOn',i===inside));d.hover=inside;d.tray.classList.toggle('dropOn',inside===-1);
     if(inside!==undefined)media.sfx('tap');
   }
   const [sx,sy]=d.base,dest=inside>=0?d.cups[inside].querySelector('.bowl').getBoundingClientRect():null;
   const tx=dest?dest.x+dest.width/2:x,ty=dest?dest.y+dest.height*.74:y;
   const cx=sx+(tx-sx)*.22,cy=sy+(ty-sy)*.63;
   const path='M'+sx+' '+sy+' Q'+cx+' '+cy+' '+tx+' '+ty;
   for(const part of d.arrow.children)if(part.tagName==='path')part.setAttribute('d',path);
   const angle=Math.atan2(ty-cy,tx-cx)*180/Math.PI+90;
   d.arrow.lastElementChild.setAttribute('transform','translate('+tx+' '+ty+') rotate('+angle+')');
   d.arrow.classList.toggle('snapped',inside!==undefined);
   const text=inside===-1?(d.op==='table'?'松手掀桌':'松手出牌'):inside!==undefined?d.response?'松手回应':'松开放到'+pos[inside]:d.enabled.length?'拖到酒杯上':'拖到酒桌上';
   $('detail').textContent=inside!==undefined?text:'移出酒桌可取消';
   const root=$('game').getBoundingClientRect();
   d.ghost.style.left=Math.min(root.right-48,Math.max(root.left+48,tx))+'px';
   d.ghost.style.top=Math.max(45,ty-(dest?87:54))+'px';
   d.ghost.querySelector('span').textContent=text;
 }
 document.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   suppressClick=false;
   if(busy)return;
   cancelDrag();
   // 射戟按触屏落指时的准星判定，避开浏览器合成 click 的延迟。键盘仍走 click。
   const shot=e.target.closest('button[data-a="shoot"]');
   if(shot&&game.s.mode==='shoot'){
     suppressClick=true;media.unlock();run('shoot',shot);return;
   }
   const el=e.target.closest('button[data-drag]');if(!el||el.disabled||!['plan','offer'].includes(game.s.mode))return;
   const index=+el.dataset.drag,{op,enabled}=game.dragPlan(index);
   if(game.blocked(op))return;
   const response=game.s.mode==='offer';
   if(response)enabled.push(...[0,1,2].filter(i=>i===game.s.mine||i===game.s.his));
   drag={id:e.pointerId,index,response,tray:document.querySelector('.tray'),src:el,op,enabled,x:e.clientX,y:e.clientY,cups:[...document.querySelectorAll('.tray .cup')],title:$('task').textContent,note:$('detail').textContent};
 });
 document.addEventListener('pointermove',placeDrag,{passive:false});
 document.addEventListener('pointerup',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   if(drag.ghost)placeDrag(e);
   const d=drag;cancelDrag();
   if(!d.ghost||d.hover===undefined||busy||game.s.mode!==(d.response?'offer':'plan'))return;
   if(d.hover===-1||d.response){run('hand'+d.index,d.src,{gesture:true});return}
   if(game.use(d.index)){
     if(!game.can(d.hover)){game.cancel();render('cancel');return}
     render('drag');run('cup'+d.hover);
   }
 },{passive:false});
 document.addEventListener('pointercancel',cancelDrag);
 document.addEventListener('lostpointercapture',ev=>{if(drag?.id===ev.pointerId)cancelDrag()});
 window.addEventListener('blur',cancelDrag);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag)cancelDrag()});
 // 主动拖动与两次点按共用同一份送达判定。计时在拿起锅时开始，移出目标可放回。
 let grip=null,meal=null;
 function releaseGrip(){
   const d=grip;grip=null;
   if(!d)return;
   if(d.src.hasPointerCapture?.(d.id))d.src.releasePointerCapture(d.id);
   d.tray.style.cssText='';
 }
 function putDown(){
   releaseGrip();
   if(!meal)return;
   const d=meal;meal=null;cancelAnimationFrame(d.frame);d.ghost.remove();
   delete d.dish.dataset.held;d.dish.style.removeProperty('--heat');
   const line=$('line');line.classList.remove('serving','receiving');
   for(const attr of ['role','tabindex','aria-label','data-a'])line.removeAttribute(attr);
   if(d.dish.isConnected){$('task').textContent=d.title;$('detail').textContent=d.detail}
 }
 function liftMeal(carry,src,start=performance.now()){
   if(game.s.mode!=='mini'||game.s.mini.op!=='deer'||!src.isConnected)return;
   const dish=src.closest('.hotDish');if(!dish)return;
   const ghost=document.createElement('div');ghost.className='served';
   ghost.innerHTML=miniTable.meal(carry);$('moving').append(ghost);
   const d=meal={carry,start,src,ghost,dish,title:$('task').textContent,detail:$('detail').textContent};
   dish.dataset.held=carry;
   const line=$('line');
   line.classList.add('serving');line.dataset.a='deliver';line.tabIndex=0;
   line.setAttribute('role','button');line.setAttribute('aria-label','关羽，点此送达鹿肉');
   const r=dish.getBoundingClientRect();
   ghost.style.left=r.x+r.width*.465+'px';ghost.style.top=r.y+r.height*.47-10+'px';
   $('task').textContent='点关羽或拖到他面前';
   function check(){
     const heat=carry==='stove'?1:Math.max(0,1-(performance.now()-start)/tableGames.coolMs);
     dish.style.setProperty('--heat',heat);
     ghost.classList.toggle('wentCold',!heat);
     const detail=carry==='stove'?'连炉端走，鹿肉保温':heat?'只端了锅，趁热送到':'半道上凉了，送到减 '+game.s.level.one+' 点';
     if($('detail').textContent!==detail)$('detail').textContent=detail;
     if(heat&&carry==='pot')d.frame=requestAnimationFrame(check);
   }
   check();
 }
 function arrived(){
   if(!meal)return;
   const d=meal,r=d.ghost.getBoundingClientRect(),value={carry:d.carry,ms:Math.max(0,performance.now()-d.start)};
   putDown();
   run('serve',d.src,{value,from:[r.x+r.width/2,r.y+r.height/2]});
 }
 function gripMove(e){
   const d=grip;if(!d||d.id!==e.pointerId)return;
   const x=e.clientX,y=e.clientY,dy=d.y-y;
   if(!d.moved&&Math.hypot(d.x-x,dy)<7)return;
   d.moved=true;
   if(d.heave){
     const p=Math.min(1,Math.max(0,dy/52));
     d.tray.style.setProperty('--tilt',(-p*38)+'deg');
     d.tray.style.setProperty('--rise',(-p*18)+'px');
     d.tray.style.setProperty('--lean',(-p*6)+'deg');
     d.commit=dy>30&&dy>Math.abs(x-d.x)*.5;
     return;
   }
   if(!meal)liftMeal(d.src.dataset.carry,d.src,d.start);
   if(!meal)return;
   const line=$('line').getBoundingClientRect(),top=$('score').getBoundingClientRect().top;
   d.commit=x>=line.left-10&&x<=line.right+10&&y>=top-8&&y<=line.bottom+24;
   $('line').classList.toggle('receiving',d.commit);
   meal.ghost.style.left=x+'px';meal.ghost.style.top=(y-28)+'px';
   $('task').textContent=d.commit?'松手送给关羽':'拖到关羽面前';
 }
 document.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||busy||game.s.mode!=='mini')return;
   const src=e.target.closest('.heave,[data-carry]');if(!src)return;
   if(meal&&meal.src!==src)putDown();
   releaseGrip();
   grip={src,heave:src.classList.contains('heave'),x:e.clientX,y:e.clientY,start:performance.now(),id:e.pointerId,tray:src.closest('.tray')};
   src.setPointerCapture?.(e.pointerId);
 });
 document.addEventListener('pointermove',gripMove);
 document.addEventListener('pointerup',e=>{
   const d=grip;if(!d||d.id!==e.pointerId)return;
   gripMove(e);releaseGrip();
   if(!d.moved)return;
   suppressClick=true;
   if(!d.commit||busy){putDown();return}
   if(d.heave)run('miniFlip',d.src,{gesture:true});
   else arrived();
 });
 document.addEventListener('pointercancel',putDown);
 document.addEventListener('lostpointercapture',e=>{if(grip?.id===e.pointerId)putDown()});
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')putDown();
   if(meal&&e.target===$('line')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();arrived()}
 });
 window.addEventListener('blur',putDown);
 document.addEventListener('click',e=>{
   if(suppressClick&&e.detail){suppressClick=false;e.preventDefault();e.stopImmediatePropagation()}
 },true);

 // 首次触摸或键盘操作解锁移动浏览器的音频通道。无需先打开声音设置。
 document.addEventListener('pointerup',media.unlock,{capture:true,once:true});
 document.addEventListener('keydown',media.unlock,{capture:true,once:true});
 window.addEventListener('hashchange',()=>begin(false,false,true));
 document.addEventListener('click',event=>{
   if(event.target.matches('input[data-track]'))media.unlock();
   const el=event.target.closest('[data-a]');if(!el||el.disabled)return;
   media.unlock();run(el.dataset.a,el);
 });
 $('verdict').addEventListener('click',ev=>{if(ev.target===$('verdict'))$('verdict').close()});
 $('sheet').addEventListener('close',()=>{
   // close 在下一帧才到。试玩、重播开场可能已经启动，不能误停刚开始的新台词。
   if(!$('sheet').open&&$('voiceRows')?.querySelector('.voicePlay[aria-pressed=true]'))media.stopVoice();
   media.stopTrack();
   // 从快捷入口回到尚未开始的第一轮，补上首次规则提示。
   if(game===free&&['#sound','#minis','#voices'].includes(location.hash))showRule(true);
 });
 $('sheet').addEventListener('click',ev=>{
   if(ev.target!==$('sheet'))return;
   const r=$('sheet').getBoundingClientRect();
   if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)$('sheet').close();
 });
 document.addEventListener('keydown',ev=>{
   if(busy&&['Escape','Enter',' '].includes(ev.key)){ev.preventDefault();fx.skip()}
 });
 document.addEventListener('visibilitychange',()=>{
   media.visibility();
   if(document.hidden){putDown();cancelDrag();media.stopTrack();media.stop();fx.skip()}
   else if($('intro').open)intro.finish();
 });
 window.addEventListener('resize',fit);
 // 单页边下载边玩。素材到齐时只更新对应的图、试听键和当前曲目，绝不重开已进行的酒局。
 if(window.SGLOADING||net)window.SGReceive=({songs,voices,photos,complete})=>{
   if(songs){
     const replacing=!!window.SGAUDIO[media.themeKey];
     Object.assign(window.SGAUDIO,songs);
     if(songs[media.themeKey]){
       media.trackReady(replacing);
       const preview=$('sheetbody').querySelector('[data-a="preview-theme"]');
       if(preview)preview.disabled=false;
     }
   }
   if(voices){
     for(const [key,audio] of Object.entries(voices))media.voices[key].audio=audio;
     const replay=$('quoteVoice');
     if(voices[replay.dataset.key])replay.disabled=false;
     for(const b of document.querySelectorAll('.voicePlay:disabled')){
       if(voices[b.dataset.a.slice(5)]){b.disabled=false;b.removeAttribute('title')}
     }
   }
   if(photos){
     Object.assign(window.SGSTILLS,photos);
     for(const plate of document.querySelectorAll('[data-await-picture]')){
       const id=plate.dataset.awaitPicture;
       if(photos[id]){plate.innerHTML=art.picture(id);delete plate.dataset.awaitPicture}
     }
   }
   if(complete){
     window.SGLOADING=false;delete window.SGReceive;
     $('loadingNote')?.remove();syncSound();
   }else if($('loadingNote'))$('loadingNote').textContent=loadText();
 };
 net?.bind(media);
 banquetNight({$,motion:touchMotion});
 syncSound();begin();
 window.SGPour?.ready();
})();
