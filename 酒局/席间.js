'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
 const btn=(a,text,cls='',off=false)=>'<button data-a="'+a+'" class="'+cls+'" '+(off?'disabled':'')+'>'+text+'</button>';
 const items=window.SGDATA.items, media=director(),art=banquetArt();
 const read=(k,init)=>{try{return JSON.parse(localStorage.getItem('duel.v4.'+k))??init}catch{return init}};
 const store=(k,v)=>{try{localStorage.setItem('duel.v4.'+k,JSON.stringify(v))}catch{}};
 const memory=read('seen',{}),free=banquet(items,Math.random,memory);
 const solved=new Set(read('solved',[]));
 const scoresFor=key=>read(key,{win:0,loss:0,tie:0,streak:0,best:0});
 const recordsByMode={score:scoresFor('score'),expert:scoresFor('expert')};
 const scoreKey=()=>game.s.expert?'expert':'score';
 const levelName=expert=>expert?'高手局':'普通局';
 const opponentRule=s=>s.challenge||s.expert?'关羽从剩余酒杯中选择点数最低的一杯。':'关羽从剩余酒杯中随机选择1杯。';
 const results={win:'你赢了',loss:'关羽获胜',tie:'平局'};
 const trialItem=()=>items.find(x=>'#'+x.id===location.hash);
 const challengeIndex=()=>challenges.findIndex((c,i)=>location.hash==='#C'+(i+1));
 const pos=['左杯','中杯','右杯'];
 const aims={letter:'翻开一杯暗酒',flag:'给关羽的酒插标',paper:'选择一杯翻开',seal:'选一杯刺穿',eat:'选一杯做下酒菜',love:'点要移除的酒杯',cover:'点要扣上饭的杯',sword:'选两杯，各斩一剑',pain:'选一杯交给关羽',guess:'翻开一杯验证点数',edit:'点要修改的杯',book:'翻开一杯暗酒',honey:'选一杯换成蜜水或烈酒',create:'点一杯立为主公',duck:'选一杯改变点数',fire:'点燃一杯酒'};
 const sign=n=>n<0?'−'+Math.abs(n):'+'+n;
 const roundTitle=s=>s.challenge?(s.over==='win'?'挑战成功':'挑战未通过'):(results[s.over]||'本轮结算');
 const stepNames=['备酒','出牌','你选杯','关羽选','对饮','结算'];
 const stateStage=s=>['show','exchange'].includes(s.mode)?0:['take','reconsider'].includes(s.mode)||s.mode==='offer'&&s.his===null?2:['opponent','offer','reply','host'].includes(s.mode)?3:s.mode==='chosen'?4:s.mode==='result'?5:1;
 const inPlay=s=>['aim','guess','readMore','cover','edit','shoot','mini'].includes(s.mode);
 const touchMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let speed=read('speed',1)===2?2:1,gauge=null,busy=false;
 const fx=makeTimeline({$,art,media,esc,reduced:()=>touchMotion.matches,speed:()=>speed,stage,render,cup,stats:updateStats,current:()=>game});
 let game,oldLine,oldPhase,confirmAction;
 function syncSound(){
   $('sound').setAttribute('aria-pressed',String(media.enabled));
   $('sound').setAttribute('aria-label','声音设置，当前'+(media.enabled?'已开启':'已关闭'));
   $('speed').textContent=speed+'×';$('speed').setAttribute('aria-label','动画速度 '+speed+' 倍，点按切换');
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
   if(!x||busy||pulse||$('sheet').open||$('verdict').open)return;
   if(auto&&(!['exchange','show'].includes(s.mode)||announced.get(s)===s.round))return;
   const desc=effect(x);
   const ms=auto?Math.min(4650,1820+desc.length*57):0;
   const emphasize=esc(desc).replace(/(再喝\d次原杯|多加\d点|少加\d点|减少\d点|增加\d点|额外增加\d点|补喝剩余杯|免除首杯醉意|转给关羽|锁定|由你选择|你替关羽选杯|换大盏|减半|翻开|双方各喝|同点|点数较[低高]|至少\d点|不超过\d点|\d点)/g,'<em>$1</em>');
   box.innerHTML='<div class="ruleCard"><div class="ruleTrim"></div>'+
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
 function begin(reset=false,expert=free.s?.expert||false){
   if($('sheet').open)$('sheet').close();
   if($('verdict').open)$('verdict').close();
   closeRule(false);putDown();cancelDrag();fx.stop();busy=false;media.stop();media.stopTrack();oldLine=null;oldPhase='';
   const t=trialItem(),c=challengeIndex();
   if(t||c>=0){
     game=banquet(items);game.newGame(t,false,{challenge:challenges[c]});
   }else{
     game=free;
     if(!game.s||reset){
       game.newGame(null,!!game.s?.over&&expert===game.s.expert,{expert});
     }
   }
   render('start');window.scrollTo(0,0);
   if(location.hash==='#sound')soundSettings();
   if(location.hash==='#voices')voiceMenu();
   if(location.hash==='#minis')miniMenu();
   if((game.s.mode==='opponent'||game.s.mode==='chosen')&&!game.s.trial)run('resume');
   else {fx.start(game.s);showRule(true)}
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
 function scores(s){
   const player=(name,v,max,side)=>{
     const small=s.expert&&side==='opponent'?'高手':'醉意';
     return '<div class="profile '+side+(v>=max-3?' danger':'')+'"><div class="playername"><b>'+name+'</b><span>'+small+'</span></div>'+
      '<div class="meter" role="meter" aria-label="'+name+'醉意" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(v,max)+'"><i style="width:'+Math.min(100,v*100/max)+'%"></i></div>'+
      '<span class="score"><strong>'+v+'</strong> / '+max+'</span></div>';
   };
   $('score').innerHTML='<div class="round">第 '+s.round+' 轮</div>'+player('关羽',s.guan,18,'opponent');
   $('player').innerHTML=player('你',s.me,15,'me');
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
   if(mode==='aim')return {fire:'点火',flag:'插标',seal:'刺穿',sword:'斩这杯',cover:'扣碗',create:'立主公',eat:'下酒菜',honey:'换这杯',pain:'给关羽',edit:'改点数'}[s.request]||'选这杯';
   return '喝这杯';
 }
 function cup(s,i){
   const inf=s.info[i],secret=!inf.open,n=s.cups[i],banned=s.banned===i,action=cupAction(s,i),covered=s.mode==='cover'&&s.chosenIndex===i;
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
   const face=secret||covered?vessels.lid(i):vessels.glass(i,n);
   const aria=(title===pos[i]?title:pos[i]+' '+title)+' '+(secret||covered?'点数未知':n+'点')+' '+esc(label)+' '+action;
   return '<button data-a="cup'+i+'" aria-label="'+aria+'" class="cup '+state+(action?' selectable':'')+'" '+(action?'':'disabled')+'><span class="place">'+title+'</span><span class="bowl">'+face+sticker+gear+'</span><span class="foot">'+(s.mode==='result'?i===1?action+' ›':'':action||'')+'</span></button>';
 }
 function formatted(text){return esc(text).replace(/([＋+−]?\d+(?:至\d+)?(?:点|杯|张|次|轮|%)?)/g,'<em>$1</em>')}
 function effect(x){
   const s=game.s;
   if(x.op==='pride')return '上轮'+(s.previousDiff>0?'关羽':'你')+'少喝，本轮'+(s.previousDiff>0?'关羽':'你')+'多加2点，'+(s.previousDiff>0?'你':'关羽')+'少加2点醉意。';
   if(x.op==='back'&&s.lastPlayed)return '取回上轮最后打出的「'+s.lastPlayed.short+'」，可立即使用。';
   if(x.op==='shark'&&s.pair)return '喝到成对的'+s.pair+'点酒，额外增加2点醉意。';
   if(x.op==='ha')return '你本轮每打出1张牌，关羽多加1点醉意。已出'+s.played.length+'张。';
   return x.play;
 }
 function edict(s){
   const x=s.event;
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
   return '<button class="playcard '+cls+'"'+action+' data-card="'+x.op+'" data-index="'+i+'"'+(drag?' data-drag="'+i+'"':'')+' aria-label="'+esc(x.short+'，'+label+'。'+detail)+'">'+
    '<span class="filigree"></span>'+face+'<span class="card-desc"><span class="card-header"><b>'+esc(x.short)+'</b><span class="state">'+esc(label)+'</span></span>'+
    '<span class="rule-text">'+formatted(detail)+'</span></span></button>';
 }
 function cardRack(s){
   const first=s.mode==='show',choosing=s.mode==='exchange',burn=s.mode==='readMore',offer=s.mode==='offer';
   const count=s.hand.length;
   const title=choosing?'手牌已满 · 点牌弃掉':burn?'点一张手牌烧掉':offer?'点亮牌回应':first?'你的手牌':'手牌';
   const debt=s.owedFromLast?'归还子龙 +2':s.debt?'下轮还 2 点':'';
   const right=choosing?'也可点新牌放弃':burn?'点已翻杯停止':offer?'点已选杯保留牌':first?'打乱后出牌':s.played.length?'已出 '+s.played.length+' 张':count?'可留牌，最多 3 张':'';
   const recap=s.mode==='plan'&&s.mini?.phase==='done'&&s.note;
   const caption='<div class="handCap"><b'+(recap?' class="miniRecap"':'')+'>'+esc(recap||title)+'</b><span>'+count+' / 3</span>'+(debt&&!recap?'<em>'+debt+'</em>':'')+(s.played.length&&!choosing&&!first&&!burn&&!offer?btn('played',right+' ›','spentList'):'<small>'+right+'</small>')+'</div>';
   const cards=s.hand.map((x,i)=>{
     const reaction=game.replyCard(x.op),block=game.blocked(x.op);
     const ready=(s.mode==='plan'||offer)&&!block;
     const canUse=ready||burn||choosing;
     const status=choosing?'弃掉':burn?'烧掉':ready?(reaction?'回应':tableGames.games[x.op]&&x.op!=='honey'?(count>1?'小游戏':tableGames.games[x.op]):game.dragPlan(i).enabled.length?(count>1?'选杯':'拖到酒杯'):(count>1?'即用':'点按出牌')):
        first?(reaction?game.actionTiming(x.op):'特殊牌'):offer?'保留':block;
     const a=choosing?'trade'+i:burn?'burn'+i:ready?'hand'+i:'inspect'+i;
     return cardFace(x,i,a,status,(canUse?'ready ':'')+(reaction?'reaction ':'')+(first&&x===s.drawn?'fresh ':'')+(!canUse&&!first?'sleeping':''),ready&&(s.mode==='plan'||offer));
   }).join('');
   const last=s.played.at(-1);
   if(!count&&last)return caption+'<div class="hand" data-count="1">'+cardFace(last,-1,'','已打出','spent',false,last.play)+'</div>';
   if(!count)return caption+'<div class="emptyHand">'+(s.trial?'本次试梗只演示规则或台词':'本轮没有剩余手牌')+'</div>';
   return caption+'<div class="hand" data-count="'+count+'">'+cards+'</div>';
 }
 function focusPanel(s){
   let x=s.request===s.ev?s.event:s.guest;
   if(s.mode==='cover')x={...x,id:'SG006ask'};
   if(s.mode==='guess'&&s.request==='guess')x={...x,id:'SG013name'};
   const cancel=game.canCancel();
   const texts={guess:s.guessed!=null?'已报'+s.guessed+'点。选1杯暗酒，猜中关羽喝，猜错自己喝。':null,
     sword:s.first!=null?'已斩'+pos[s.first]+'。再斩1杯，未斩的酒多加2点醉意。':null,
     book:s.first!=null?'手牌已弃。再翻开1杯暗酒。':null};
   const text=s.mode==='cover'?'被盖的'+pos[s.chosenIndex]+'为'+s.cups[s.chosenIndex]+'点。点盖碗锁给自己，点另外任意杯移除盖碗。':
    s.mode==='reconsider'?'你选了'+s.cups[s.mine]+'点。点原杯确认，或点别的杯重选。'+(s.denied.length?'最后一次重选。':'最多重选2次。'):
    s.mode==='reply'?({veto:'点剩余杯驳回，关羽改喝该杯。点关羽的杯维持原选。',fork:'点你的杯或关羽的杯将其叉出，改喝剩余杯。点剩余杯不移除。',joke:'点关羽的杯与他交换。点自己的杯保留原选。'})[x.op]:
    texts[s.request]||x.play;
   return '<div class="hand" data-count="1">'+cardFace(x,-1,cancel?'cancel':'',cancel?'点牌取消':x.type==='E'?'本轮规则':'已出','selecting',false,text)+'</div>';
 }
 function drinkReport(s){
   const r=s.report,side=(name,add,was,total)=>'<span><b>'+name+' <strong>'+sign(add)+'</strong></b><small>'+was+' → '+total+'</small></span>';
   const body=side('你',r.total[0],s.initial[0],s.me)+side('关羽',r.total[1],s.initial[1],s.guan);
   let html=btn('bill',body+'<i>明细 ›</i>','report');
   if(s.upcoming){
     const up=s.upcoming;
     html+='<div class="preview"><b>第 '+(s.round+1)+' 轮</b><span>规则　'+esc(up.event.short)+'</span><span>摸牌　'+esc(up.guest.short)+'</span><small>'+esc(up.event.play)+'</small></div>';
   }else html+='<p class="closing">'+esc(s.challenge&&s.over!=='win'?s.challenge.tip:(!s.over?'试梗结束，点任意杯再试一次。':s.over==='win'?'关羽醉倒，你赢了！':s.over==='loss'?'你先醉倒，关羽获胜。':'双方同时醉倒，平局。'))+'</p>';
   return html;
 }
 function bill(){
   const s=game.s,r=s.report;if(!r)return;
   const line=z=>'<span>'+(z.side?'关羽':'你')+'　'+z.from+' <em class="'+(z.delta<0?'minus':'')+'">'+sign(z.delta)+'</em> → '+z.to+'</span>';
   const row=(title,caption,rows)=>'<section class="billRow"><b>'+esc(title)+'</b><small>'+esc(caption)+'</small>'+rows.map(line).join('')+'</section>';
   sheet('第 '+s.round+' 轮 · 结算明细',s.cupChanges.map(z=>'<section class="billRow"><b>'+esc(z.source.short)+'</b><small>修改杯内点数</small><span>'+pos[z.cup]+'　'+z.from+' '+sign(z.delta)+' → '+z.to+'</span></section>').join('')+s.immediate.map(z=>row(z.source.short,'出牌时',[z])).join('')+
     r.steps.map(part=>row(part.source?.short||'本轮饮酒',part.caption,part.rows)).join('')+
     '<p class="totals">你 '+s.me+' / 15　关羽 '+s.guan+' / 18</p>');
 }
 function expression(s){
   if(s.over==='win'||s.over==='tie')return 'tipsy';
   if(s.over==='loss')return 'smile';
   if(s.mode==='result')return s.report.gainB>=6||s.report.supplement==='boostG'?'shock':s.guan>=15?'tipsy':s.report.gainA>s.report.gainB?'smile':'raised';
   if(s.mode==='reply'||s.switched||s.denied.length)return 'shock';
   if(inPlay(s)||s.played.length)return 'raised';
   if(s.guan>=16)return 'tipsy';
   if(s.mode==='show'&&s.round>1&&s.me>s.guan||s.mode==='plan'&&s.round===1)return 'smile';
   return 'stern';
 }
 const continueKey=s=>s.challenge?s.over==='win'&&challengeIndex()<challenges.length-1?'nextC':'retry':s.trial?'retry':s.over?'again':'next';
 const continueLabel=s=>({nextC:'下一关',again:'再来一局',retry:s.trial?'再试一次':'再试本关',next:'下一轮'})[continueKey(s)];
 function verdict(s){
   if(!s.over&&!s.challenge||s.mode!=='result'||$('verdict').open)return;
   const d=$('verdict'),win=s.over==='win',tie=s.over==='tie';
   d.className=s.over||'loss';
   const title=!s.over?'关羽还没醉！':tie?'同归于醉':win?'关羽醉倒！':'你醉倒了！';
   const left=s.challenge?win?'挑战成功':'挑战未通过':tie?'平局':win?'你赢了':'关羽获胜';
   d.innerHTML='<div class="victorySheet"><div class="inkHalo"></div><div class="blades"></div><div class="endStamp">'+(tie?'和':win?'胜':'败')+'</div>'+
    '<div class="endRound">第 '+s.round+' 轮　·　'+left+'</div><h2 id="outcome">'+title+'</h2>'+
    '<div class="endNums"><span>你 <b>'+s.me+'</b> / 15</span><span>关羽 <b>'+s.guan+'</b> / 18</span></div>'+
    '<p>「'+esc(s.say.line)+'」</p><div class="endMenu">'+btn('dismiss','看结算')+btn(continueKey(s),continueLabel(s),'primary')+'</div></div>';
   d.showModal();d.querySelector('button')?.blur();
 }

 function render(action){
   const s=game.s,t=s.trial,c=challengeIndex(),e=s.say,phase=stateStage(s);
   const show=s.mode==='show',done=s.mode==='result';
   let title='',sub='',panel='',choices='',utility='';
   const pts='点数　'+s.menu.join(' · ');
   if(s.mode==='mini')document.body.dataset.mini=s.mini.op;
   else delete document.body.dataset.mini;
   document.body.dataset.mode=s.mode;document.body.dataset.round=String(s.round);
   document.body.classList.toggle('special-mode',!!t||!!s.challenge);
   document.body.classList.toggle('puzzle',!!s.challenge);
   document.body.dataset.result=done?s.over:'';
   $('trial').innerHTML=trialNav(t,c);
   if(action!=='frame')scores(s);
   const line=e?.line||'今日，关某奉陪。';
   $('line').dataset.face=expression(s);
   if($('quote').textContent!==line){
     $('quote').textContent=line;$('quote').className=line.length>22?'long':'';
     if(!touchMotion.matches&&!busy&&action!=='start')$('quote').animate([{opacity:.5},{opacity:1}],{duration:200});
   }
   $('edict').innerHTML=edict(s);
   switch(s.mode){
     case 'exchange':
       title='手牌已满，点一张弃掉';sub='新牌也可弃掉';
       choices='<div class="newDraw">'+cardFace(s.pending,3,'tradeNew','新牌 · 点此弃掉','fresh')+'</div>';break;
     case 'show':{
       const pioneer=s.ev==='pioneer';
       title=pioneer?'点杯锁定你的位置':'点任意杯，盖杯打乱';
       sub=pioneer?'先锁定，再打乱':s.challenge?'本轮让关羽先醉':t?'试梗 · 杯位固定':s.round===1?'杯越大，点数越高。先醉者输':s.expert?'关羽优先喝最低点':'罩住后看不见杯子大小';
       if(s.roll&&!s.challenge&&!t)utility=btn('renew','<span aria-hidden="true">↻</span> 换酒 ×1','renew');
       break;
     }
     case 'plan':{
       const active=s.hand.some(x=>!game.blocked(x.op));
       title=active?'点牌出牌，点杯喝酒':s.limit!=null?'点锁定的杯喝酒':s.forced!=null?'点另一杯自己喝':'点杯喝酒';
       sub=pts;
       if(!s.lock&&!s.played.length&&s.hand.some(x=>game.replyCard(x.op)&&!game.fitCard(x.op))&&!active)title='点杯喝酒，选后可回应';
       break;
     }
     case 'aim':
       title=s.first!==null?'再选另一杯':aims[s.request]||'选择酒杯';
       sub=pts;break;
     case 'readMore':title='烧手牌再翻一杯？';sub='点已翻的杯停止';break;
     case 'guess':{
       const oath=s.request==='oath';title=oath?'首杯能到 5 点吗？':'点选你要报的点数';
       sub=pts;
       const options=oath?['淡','烈']:[...new Set(s.menu)];
       choices='<div class="onTable guesses">'+options.map(v=>btn('guess'+v,oath?(v==='淡'?'低于 5 点':'至少 5 点'):v+' 点','token')).join('')+'</div>';break;
     }
     case 'edit':{
       const n=s.cups[s.chosenIndex];title='修改'+pos[s.chosenIndex]+'的点数';sub='当前 '+n+' 点';
       choices='<div class="onTable nib">'+[n-1,n+1].filter(i=>i>=0&&i<=9).map(i=>btn('write'+i,(i>n?'＋1':'−1')+' → '+i+' 点','token')).join('')+'</div>';break;
     }
     case 'mini':{
       const ui=miniTable.board(s.mini,touchMotion.matches);
       title=ui.title;sub=ui.sub;utility=ui.utility;choices=ui.choices;
       break;
     }
     case 'shoot':
       title='箭头进入红区时，点辕门放箭';sub='射中戟上小枝，关羽多加 3 点';
       choices=btn('shoot',miniTable.range,'onTable target');break;
     case 'cover':title='点盖碗自己喝，点别杯移除盖碗';sub='';break;
     case 'take':title='点杯喝酒';sub=pts;break;
     case 'offer':title=s.his===null?'点亮牌重选，点杯确定':'点亮牌回应，点杯碰杯';sub=pts;break;
     case 'reconsider':title='点原杯确认，点别杯重选';sub=pts;break;
     case 'reply':title=({veto:'点剩余杯驳回他的选择',fork:'点要叉出去的杯',joke:'点关羽的杯和他交换'})[s.guest.op];sub=pts;break;
     case 'host':title='点杯指定关羽的酒';sub=pts;break;
     case 'opponent':title=t&&t.op==='pick'?'点自己的杯继续':'关羽正在选杯';sub=pts;break;
     case 'chosen':title='举杯对饮';sub='你喝'+pos[s.mine]+'，关羽喝'+pos[s.his];break;
     case 'result':title=roundTitle(s);sub='点任意杯，'+continueLabel(s);break;
   }
   if(s.challenge&&!done&&!['opponent','chosen'].includes(s.mode))utility=btn('clue','提示','clue');
   if(done)panel=drinkReport(s);
   else if(inPlay(s)&&s.mode!=='readMore'||['reconsider','reply'].includes(s.mode))panel=focusPanel(s);
   else panel=cardRack(s);
   $('table').innerHTML='<div class="table-title"><span><b id="task"></b><small id="detail"></small></span>'+utility+'</div>'+
     '<div class="tray"><div class="desk" aria-hidden="true"><i></i><i></i></div>'+[0,1,2].map(i=>cup(s,i)).join('')+choices+'</div>';
   stage(phase,title,sub);
   $('panel').innerHTML=panel;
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
   document.querySelector('.close').textContent=yes?'取消':'返回';
   if(!$('sheet').open)$('sheet').showModal();
   $('sheetbody').scrollTop=0;
 }
 function menu(){
   const s=game.s;
   const row=(key,label,note)=>btn(key,'<b>'+label+'</b><small>'+note+' ›</small>','listitem');
   sheet('对局菜单','<div class="options">'+(game===free?'':row('free','返回对局','保留原进度'))+
     row('record','战报',game===free?levelName(s.expert):s.trial?'试梗':'残局')+
     row('minis','小游戏试玩',Object.keys(tableGames.games).length+' 张牌')+
     row('voices','名台词原声',voiceCount+' 段')+
     row('challenge','残局挑战',solved.size+' / '+challenges.length)+
     row('catalog','按热度试梗',items.length+' 个')+
     (game===free?row('switchMode','切换到'+levelName(!s.expert),s.expert?'随机选杯':'优先选小杯')+row('reset','重新开始','新对局'):row('retry','重新开始','再试一次'))+'</div>');
 }
 function help(){
   const s=game.s;
   sheet('怎么玩',
    '<p class="example"><b>让关羽先醉</b>　关羽达到 18 点，你赢。你达到 15 点，你输。同轮都达到上限，平局。每轮结算全部完成后判定胜负。</p>'+
    '<p><b>先看酒，再点杯</b>　酒越烈，杯越大。每点酒默认增加 1 点醉意。点任意杯开始打乱。酒罩一样大，揭罩后才看得到杯型和点数。'+(s.challenge?'残局只打一轮。':s.trial?'试梗固定杯位，只打一轮。':'每局备酒时可换酒 1 次，不换规则和牌。')+'</p>'+
    '<p><b>点牌出牌，点杯喝酒</b>　每轮摸 1 张牌，可以不出，也可以连出多张。未出的牌留到下轮，最多存 3 张。手牌已满，点要弃的那张，新牌也能弃。</p>'+
    '<p>亮边的牌可以用。需要目标的牌可拖到酒杯上，或点牌后再点杯。移出酒桌松手取消拖动。反应牌在选杯后亮起，点亮牌使用，直接点选好的杯就保留牌。</p>'+
    '<p><b>双方选杯</b>　你点杯后，'+(s.trial?'关羽按预设顺序选杯。':opponentRule(s))+'锁定的杯必须喝。已移除的杯双方不能选，已排除的杯只有你不能选。</p>'+
    '<p><b>碰杯结算</b>　比较大小看杯内数字，杯外加减只影响醉意。碰杯后，酒杯分别移向双方。先记基础醉意，再逐项加减。点击本轮分数可查看明细。点任意杯开始下一轮。</p>'+
    '<p><b>本轮规则</b>　备酒时自动展开一次，点任意处收起。点规则牌可重看。除「换大盏」可点规则牌开启，其余自动生效或提示选杯。没有固定轮数，越往后越容易抽到烈酒和高风险效果。</p>'+
    '<p class="example"><b>换大盏</b>　你选 5 点，关羽选 3 点，剩余 4 点。若开启，你增加 5 点，关羽补喝后增加 7 点。同点不补喝。</p>'+
    '<p>在「菜单」的「小游戏试玩」里可以单独练习。顶部 1× 或 2× 切换动画速度。出牌或结算时可点「定格」细看，点「跳过动画」直接继续。菜单可切换难度、试梗、挑战残局或查看战报。</p>');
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
 function voiceMenu(){
   media.stopTrack();media.stopVoice();
   const muted=!media.enabled?'声音已关闭':!media.volume?'总音量为零':!media.voiceLevel?'台词音量为零':'';
   const tabs=['全部','对饮','出牌','结算'].map((title,i)=>'<button data-group="'+title+'" aria-pressed="'+!i+'">'+title+'</button>').join('');
   const rows=Object.entries(media.voices).map(([key,v])=>{
     const hear='<button class="voicePlay" data-a="hear-'+key+'" aria-pressed="false" style="--length:'+v.ms+'ms">'+
       '<span class="playMark" aria-hidden="true"></span><span class="voiceText"><span class="voiceActor">'+esc(v.actor)+'</span> '+
       '<b>'+esc(v.title)+'</b><small>'+esc(v.when)+'</small></span></button>';
     const trial=v.trial?'<button class="voiceTry" data-a="try-'+key+'" aria-label="试玩'+esc(v.title)+'">试玩 ›</button>':'';
     return '<div class="voiceRow" data-kind="'+v.group+'">'+hear+trial+'</div>';
   }).join('');
   sheet('名台词原声','<div class="voiceBar">'+btn('sound','声音设置 ›')+'</div>'+
     '<div id="voiceTabs" role="group" aria-label="按触发时机筛选">'+tabs+'</div>'+
     '<p id="voiceNote" role="status" '+(muted?'':'hidden')+'>'+muted+(muted?'，可在声音设置里调整。':'')+'</p>'+
     '<div id="voiceRows">'+rows+'</div>');
   $('voiceTabs').onclick=e=>{
     const pick=e.target.closest('button');if(!pick)return;
     media.stopVoice();
     for(const tab of $('voiceTabs').children)tab.setAttribute('aria-pressed',String(pick===tab));
     for(const row of $('voiceRows').children)row.hidden=pick.dataset.group!=='全部'&&pick.dataset.group!==row.dataset.kind;
     $('sheetbody').scrollTop=0;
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
   const started=media.playVoice(key,()=>button.setAttribute('aria-pressed','false'));
   if(started)button.setAttribute('aria-pressed','true');
   else{
     const note=$('voiceNote');note.textContent='当前无法播放，请稍后再试。';note.hidden=false;
     $('sheetbody').scrollTop=0;
   }
 }
 function soundSettings(message='',highlight=''){
   const scroll=$('soundMessage')?$('sheetbody').scrollTop:0;
   const range=(key,label,value,max)=>'<div class="inpoint">'+label+' <input type="range" min="0" max="'+max+'" step="0.01" value="'+value+'" data-range="'+key+'" aria-label="'+label+'位置">'+
      '<input type="number" min="0" max="'+max+'" step="0.01" value="'+value+'" inputmode="decimal" data-seconds="'+key+'" aria-label="'+label+'秒数"> 秒</div>';
   const block=key=>{
     const file=media.clips.get(key),theme=key==='theme';
     const point=file?.max?range(key,'起点',+file.offset.toFixed(2),file.max)+range(theme?'end':'slideEnd','终点',+file.end.toFixed(2),+file.duration.toFixed(2)):'';
     const label=theme?'常驻背景音乐 · 跨轮循环':'掀桌、否决或猜点等操作前，每轮最多 1 次';
     const filled=file||window.SGAUDIO[key];
     const name=file?.name||(theme?'赵季平 · 原曲 · 1 分 20 秒':filled?'《刺杀董卓》原声片段':'未导入原声，当前不播放。可选取最长 12 秒。');
     const choose='<label>'+(theme?'本机替换':filled?'换文件':'导入原声')+'<input type="file" data-track="'+key+'" accept="audio/*,video/*,.m4a,.mp4,.mov,.webm,.ogg" aria-label="选择'+media.clipNames[key]+'文件"></label>';
     const buttons=theme?btn('pauseBgm',media.paused?'继续':'暂停')+btn('preview-theme',file?'从起点播':'从头播放'):filled?btn('preview-slide','试听选段'):'';
     return '<section class="audioBox"><b>'+esc(media.clipNames[key])+'</b><span>'+label+'</span><small>'+esc(name)+'</small>'+
      point+'<div>'+buttons+choose+(file?btn('clear-'+key,theme||window.SGAUDIO.slide?'恢复原曲':'移除'):'')+'</div></section>';
   };
   sheet('声音设置','<div class="audioToggle">'+btn('mute',media.enabled?'关闭声音':'开启声音','option')+
    '<div><label>总音量 <input type="range" min="0" max="100" value="'+Math.round(media.volume*100)+'" id="loudness"></label>'+
    '<label>背景乐 <input type="range" min="0" max="100" value="'+Math.round(media.level*100)+'" id="musicLevel"></label>'+
    '<label>台词 <input type="range" min="0" max="100" value="'+Math.round(media.voiceLevel*100)+'" id="voiceLevel"></label></div></div>'+
    btn('voices','<b>名台词原声</b><small>试听 '+voiceCount+' 段 ›</small>','listitem')+
    block('theme')+block('slide')+
    '<p class="soundHint" role="status" id="soundMessage">'+esc(message||'本机替换仅对当前浏览器生效。视频只播放声音，文件不上传。超过 32 MB 的文件仅本次有效。')+'</p>');
   $('loudness').oninput=ev=>media.setVolume(+ev.target.value/100);
   $('musicLevel').oninput=ev=>media.setLevel(+ev.target.value/100);
   $('voiceLevel').oninput=ev=>media.setVoiceLevel(+ev.target.value/100);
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
     if($('soundMessage')&&$('sheet').open)soundSettings((saved?'已保存在本机浏览器。':'仅本次打开时有效。')+(key==='theme'?(media.enabled?'可设置循环起点和终点。':'请开启声音。'):'设定原声起止时间后可试听，最长 12 秒。'),key);
   }catch(err){if($('soundMessage')&&$('sheet').open){input.value='';$('soundMessage').textContent=err.message;$('soundMessage').scrollIntoView({block:'nearest'})}}
 });

 function records(){
   const rows=game.s.history.filter(h=>!h.spoken);
   const list=rows.map((h,i)=>((i===0||rows[i-1].round!==h.round)?'<h3>第 '+h.round+' 轮</h3>':'')+'<div class="log"><span>'+esc(h.title)+'</span><span>'+esc(h.line)+'</span></div>').join('');
   const stats=recordsByMode[scoreKey()];
   sheet('对局战报',(game===free?'<p class="totals">'+levelName(game.s.expert)+'　'+stats.win+' 胜　'+stats.loss+' 负　'+stats.tie+' 平<br>当前连胜 '+stats.streak+'　最高连胜 '+stats.best+'</p>':'')+list);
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
     $('list').innerHTML=items.filter(x=>(!type||type===x.type)&&[x.name,x.short,x.line].join(' ').toLowerCase().includes(term)).map(x=>btn(x.type==='A'?'sound':'go'+x.rank,'<span>'+x.rank+'　'+esc(x.type==='T'?x.name:x.short)+'</span><small>'+({E:'本轮规则',T:'台词',A:'音效',C:'特殊牌'})[x.type]+' ›</small>','listitem')).join('')+((type==='A'||!type)&&('关羽之歌'.includes(term))?btn('sound','<span>关羽之歌</span><small>声音设置 ›</small>','listitem'):'')||'<p>没有匹配的内容。</p>';
   };
   $('q').oninput=filter;
   $('filters').onclick=ev=>{const b=ev.target.closest('[data-type]');if(!b)return;type=b.dataset.type;for(const other of $('filters').children)other.setAttribute('aria-pressed',String(other===b));filter()};
   filter();
 }
 const counted=new WeakSet();
 function updateStats(){
   const s=game.s,key=s.over;
   if(counted.has(s.report))return;
   counted.add(s.report);
   if(s.challenge&&key==='win'){solved.add(challengeIndex());store('solved',[...solved])}
   if(game!==free||!key)return;
   const stats=recordsByMode[scoreKey()];
   stats[key]++;stats.streak=key==='win'?stats.streak+1:0;stats.best=Math.max(stats.best,stats.streak);store(scoreKey(),stats);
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
     case 'played':return played();
     case 'bill':return bill();
     case 'dismiss':return $('verdict').close();
     case 'challenge':return challengeMenu();
     case 'clue':return sheet(s.challenge.title+' · 提示','<p>'+esc(s.challenge.tip)+'</p>');
     case 'switchMode':{
       const expert=!s.expert;
       return sheet('开始'+levelName(expert)+'？','<p>'+opponentRule({expert})+'本轮规则和特殊牌仍可改变关羽的选择。'+(s.over?'':'切换后将重新开始对局。')+'</p>',()=>begin(true,expert));
     }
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
     case 'speed':speed=speed===2?1:2;syncSound();store('speed',speed);media.sfx('tap');return;
     case 'sound':media.stopTrack();media.stopVoice();return soundSettings();
     case 'pauseBgm':media.pauseTheme(!media.paused);soundSettings();return;
     case 'mute':media.toggle();syncSound();soundSettings();if(media.enabled)media.sfx('glass');return;
     case 'free':return go('');
     case 'nextT':return go(items[s.trial.rank].id);
     case 'prev':return go(items[s.trial.rank-2].id);
     case 'nextC':return go('C'+(challengeIndex()+2));
     case 'retry':case 'again':return begin(true);
     case 'reset':
       if(game!==free)return go('');
       if(s.over)return begin(true);
       return sheet('重新开始？','<p>当前对局进度将被清空。</p>',()=>begin(true));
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
       if(a.startsWith('hear-'))return audition(a.slice(5));
       if(a.startsWith('try-')){
         const id=media.voices[a.slice(4)]?.trial;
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
         $('soundMessage').textContent=a==='preview-theme'?'正在从起点循环播放。关闭面板后音乐继续。':'正在试听提示音。';
         media.playTrack(a.slice(8),true).then(ok=>{if(!ok&&$('soundMessage')&&$('sheet').open)$('soundMessage').textContent='试听未开始，请重试或更换音频。'});return;
       }
       if(a.startsWith('clear-')){media.attach(a.slice(6),null).then(()=>{if($('soundMessage'))soundSettings(a==='clear-theme'?'已恢复《关羽之歌》原曲。':window.SGAUDIO.slide?'已恢复原声。':'已移除，提示音不再播放。')});return}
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
   const before={...s,hand:s.hand.slice(),played:s.played.slice(),info:s.info.map(x=>({...x,mods:x.mods.slice()})),cups:s.cups.slice(),denied:s.denied.slice()};
   if(a.startsWith('hand'))before.guest=s.hand[+a.slice(4)];
   s.changes=[];
   if(dispatch(a,input)!==true)return;
   if(input?.gesture&&a.startsWith('hand')&&s.mode==='mini'&&s.mini.op==='table')game.decide('flip');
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
       if(game.s.mode==='result'&&(game.s.over||game.s.challenge)){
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
     const detail=carry==='stove'?'连炉端走，鹿肉保温':heat?'只端了锅，趁热送到':'半道上凉了，送到减 1 点';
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
 window.addEventListener('hashchange',()=>begin());
 document.addEventListener('click',event=>{
   if(event.target.matches('input[data-track]'))media.unlock();
   const el=event.target.closest('[data-a]');if(!el||el.disabled)return;
   media.unlock();run(el.dataset.a,el);
 });
 $('verdict').addEventListener('click',ev=>{if(ev.target===$('verdict'))$('verdict').close()});
 $('sheet').addEventListener('close',()=>{
   if($('voiceRows')&&!$('sheet').open)media.stopVoice();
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
 });
 window.addEventListener('resize',fit);
 syncSound();begin();
})();
