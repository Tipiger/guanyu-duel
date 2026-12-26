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
 const verb={梅:'解酒',简:'看杯',旗:'指定'};
 const results={win:'你赢了',loss:'关羽获胜',tie:'平局'};
 const trialItem=()=>items.find(x=>'#'+x.id===location.hash);
 const challengeIndex=()=>challenges.findIndex((c,i)=>location.hash==='#C'+(i+1));
 const pos=['左杯','中杯','右杯'];
 const aims={look:'翻开一杯暗酒',flag:'指定关羽喝哪杯',paper:'查看一杯的牌型',seal:'选一杯刺穿',shark:'选择要比对的杯',eat:'选一杯做下酒菜',love:'移除一杯并拿牌',cover:'把饭扣在哪一杯？',sword:'选两杯，各斩一剑',pain:'选一杯交给关羽',wine:'翻杯并查右邻牌型',zhao:'借一杯，拿牌后归还',listen:'选择两杯比点数',bug:'选择一杯标记同类',guess:'翻开一杯验证点数',edit:'翻开一杯修改点数',book:'翻开一杯暗酒',honey:'找出1点或2点的酒'};
 const longName={梅:'青梅解酲',简:'军师来信',旗:'插标卖首'},handArt={旗:'flag',简:'letter',梅:'梅'};
 const sign=n=>n<0?'−'+Math.abs(n):'+'+n;
 const hint=t=>t?'<p class="hint">'+esc(t)+'</p>':'';
 const callout=t=>t?'<p class="callout">'+esc(t)+'</p>':'';
 const roundTitle=s=>s.challenge?(s.over==='win'?'挑战成功':'挑战未通过'):(results[s.over]||'本轮结算');
 const cardLabel=k=>k+' · '+verb[k];
 const stepNames=['备酒','出牌','你选杯','关羽选','对饮','结算'];
 const stateStage=s=>s.mode==='show'?0:['take','reconsider'].includes(s.mode)?2:['opponent','reply','host'].includes(s.mode)?3:s.mode==='chosen'?4:s.mode==='result'?5:1;
 const inPlay=s=>['aim','guess','craft','cover','edit','shoot','pickHand'].includes(s.mode);
 const firstFree=()=>game===free&&!game.s.expert&&game.s.round===1;
 const touchMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let speed=read('speed',1)===2?2:1,gauge=null,busy=false;
 const fx=makeTimeline({$,art,media,esc,reduced:()=>touchMotion.matches,speed:()=>speed,stage,render,cup,stats:updateStats,current:()=>game});
 let game,oldLine,oldPhase,confirmAction,previousScores;
 function syncSound(){
   $('sound').setAttribute('aria-pressed',String(media.enabled));
   $('sound').setAttribute('aria-label','声音设置，当前'+(media.enabled?'已开启':'已关闭'));
   $('speed').textContent=speed+'×';$('speed').setAttribute('aria-label','动画速度 '+speed+' 倍，点按切换');
 }
 function begin(reset=false,expert=free.s?.expert||false){
   if($('sheet').open)$('sheet').close();
   cancelDrag();fx.stop();busy=false;media.stop();media.stopTrack();oldLine=null;oldPhase='';previousScores=null;
   const t=trialItem(),c=challengeIndex();
   if(t||c>=0){
     game=banquet(items);game.newGame(t,false,{challenge:challenges[c]});
   }else{
     game=free;
     if(!game.s||reset){
       game.newGame(null,!!game.s?.over&&expert===game.s.expert,{intro:!read('introduced',false),expert});
     }
   }
   render('start');window.scrollTo(0,0);
   if(location.hash==='#sound')soundSettings();
   if((game.s.mode==='opponent'||game.s.mode==='chosen')&&!game.s.trial)run('resume');
   else fx.start(game.s);
 }
 function go(hash){
   if($('sheet').open)$('sheet').close();
   if(location.hash.slice(1)===hash){begin(true);return}
   location.hash=hash;
 }
 function trialNav(t,c){
   if(c>=0)return '<div class="trialnav">'+btn('challenge','‹ 选关')+'<b>残局 '+(c+1)+' / '+challenges.length+'　'+esc(challenges[c].title)+'</b>'+btn('free','返回对局')+'</div>';
   if(!t)return '';
   return '<div class="trialnav">'+btn('prev','‹ 上一个','',t.rank===1)+'<span><small>试梗 '+t.rank+' / '+items.length+'</small><b>'+esc(t.name)+'</b></span>'+btn('nextT','下一个 ›','',t.rank===items.length)+'</div>';
 }
 function scores(s){
   const player=(name,v,max,side,before)=>{
     const change=before==null?0:v-before;
     const float=change?'<span aria-hidden="true" class="change '+(change<0?'reduced':'')+'">'+(change>0?'+':'')+change+'</span>':'';
     return '<div class="profile '+side+(v>=max-3?' danger':'')+'"><div class="playername"><b>'+name+'</b><span>醉意</span><span class="score">'+float+'<strong>'+v+'</strong> / '+max+'</span></div><div class="meter" role="meter" aria-label="'+name+'醉意" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+Math.min(v,max)+'"><i style="width:'+Math.min(100,v*100/max)+'%"></i></div></div>';
   };
   const html=player('你',s.me,15,'me',previousScores?.[0])+'<div class="round">'+(s.expert?'<small>高手局</small>':'')+'第 '+s.round+' 轮</div>'+player('关羽',s.guan,18,'opponent',previousScores?.[1]);
   previousScores=[s.me,s.guan];return html;
 }
 function drawCup(i,secret){
   const gold='brass'+i,wood='glaze'+i;
   return '<svg viewBox="0 0 132 101" aria-hidden="true"><defs>'+
   '<linearGradient id="'+gold+'"><stop stop-color="#966439"/><stop offset=".25" stop-color="#f9ddb1"/><stop offset=".58" stop-color="#daa563"/><stop offset=".87" stop-color="#f3cb90"/><stop offset="1" stop-color="#87512d"/></linearGradient>'+
   '<linearGradient id="'+wood+'" x1="0" x2=".85" y1="0" y2="1"><stop stop-color="#4f9981"/><stop offset=".6" stop-color="#1d5246"/><stop offset="1" stop-color="#0a322e"/></linearGradient></defs>'+
   '<ellipse cx="66" cy="87" rx="40" ry="7" fill="#051c1b" opacity=".65"/>'+
   '<g stroke="#a37246" stroke-width="1.4"><path d="M53 73L49 84Q66 91 83 84L79 73Z" fill="url(#'+gold+')"/>'+
   '<path d="M11 36Q16 75 52 78Q66 82 80 78Q115 75 121 36" fill="url(#'+gold+')"/>'+
   '<path d="M15 51Q67 83 117 51L111 61Q66 88 21 61Z" fill="#70432c"/>'+
   '<path d="M37 66L46 68M86 68L95 66M60 71L66 75L72 71" fill="none" stroke="#edc682"/>'+
   '<ellipse cx="66" cy="35" rx="55" ry="25" fill="#fff0cb"/><ellipse cx="66" cy="35" rx="49" ry="20.5" fill="#cd782d"/>'+
   '<ellipse cx="66" cy="38" rx="47" ry="17.5" fill="#f7c578" stroke="none"/><path d="M27 34Q30 28 45 26M88 49L95 46" fill="none" stroke="#fff4ce" stroke-width="2.6" stroke-linecap="round"/>'+
   (secret?'<g class="lid"><path d="M9 38Q15 6 66 5Q117 6 123 38Q71 90 9 38Z" fill="url(#'+wood+')" stroke="#bd9557"/><ellipse cx="66" cy="35" rx="50" ry="23" fill="#1d483f" stroke="#d2a767"/><path d="M15 44Q66 83 117 44" fill="none" stroke="#d3ac66" stroke-width="2"/><ellipse cx="66" cy="33" rx="42" ry="17" stroke="#b38d54" fill="none" stroke-opacity=".58"/><path d="M23 34L30 29L36 34L30 39Z M96 34L102 29L108 34L102 39Z" fill="#cda86d" stroke="none"/></g>':'')+'</g></svg>';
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
 function cup(s,i){
   const inf=s.info[i],secret=!inf.open,n=s.cups[i],banned=s.banned===i,can=game.can(i),covered=s.mode==='cover'&&s.chosenIndex===i;
   let title=pos[i],state='',gear='';
   const r=s.report;
   if(s.mode!=='show'){
     if(banned){title='已移除';state='out'}
     else if(s.mine===i){title='你';state='mine'}
     else if(s.his===i){title='关羽';state='theirs'}
     else if(s.mode==='result')title=r.supplement?(r.supplement==='boostG'?'关羽补喝':'你补喝'):s.ev==='split'&&r.a!==r.b?'平分':'剩余';
     else if(covered){title='已盖住';state='covered'}
     else if(s.denied.includes(i)){title='已排除';state='excluded'}
     else if(s.limit===i){title='你 · 锁定';state='mine'}
     else if(s.forced===i){title='关羽 · 锁定';state='theirs'}
     else if(s.first===i&&s.mode==='aim'){title='已选择';state='first'}
   }
   if(covered)gear=art.prop('cover','lidRice');
   else if(s.forced===i&&s.played.includes('旗'))gear=art.prop('flag','planted');
   const delta=inf.delta?sign(inf.delta):'';
   const sticker=inf.mark||delta?'<span class="sticker '+(inf.delta<0?'green':'')+'">'+esc(inf.mark)+(inf.mark&&delta?' ':'')+delta+'</span>':'';
   const seal=game.seal(n);
   const foot=banned?'—':can&&s.mode==='aim'?'选择'+['左','中','右'][i]+'杯':can&&s.mode==='reply'?'叉出去':secret?(can?(s.mode==='host'?'指定':'选这杯'):'未翻开'):seal+' · '+verb[seal];
   const face=(secret||covered)?'?':n;
   const label=(title===pos[i]?title:pos[i]+' '+title)+' '+(secret?'点数未知':n+'点 '+verb[seal])+' '+esc(inf.mark)+delta;
   return '<button data-a="cup'+i+'" aria-label="'+label+'" class="cup '+state+(can?' selectable':'')+'" '+(can?'':'disabled')+'><span class="place">'+title+'</span><span class="bowl">'+drawCup(i,secret)+'<span class="value '+(secret?'secret':'')+'">'+face+'</span>'+sticker+gear+'</span><span class="foot">'+foot+'</span></button>';
 }
 function hand(s,drop=false){
   if(!s.hand.length)return '';
   return '<div class="hand" aria-label="手牌">'+s.hand.map((k,i)=>{
     const off=drop?'':game.blocked(k);
     const result={梅:'醉意 −'+(s.ev==='doctor'?3:2),简:'翻开'+Math.min(s.me>=10||s.super?2:1,s.info.filter(c=>!c.open).length)+'杯',旗:'指定关羽喝'}[k];
     return btn((drop?'drop':'use')+i,'<span><b>'+k+'</b>'+verb[k]+'</span><small>'+(drop?'弃掉':esc(off||result))+'</small>',drop?'discard':'',!!off);
   }).join('')+'</div>';
 }
 function formatted(text){
   return esc(text).replace(/([＋+−]?\d+(?:至\d+)?(?:点|杯|张|次|轮)?)/g,'<em>$1</em>');
 }
 function entry(x,opt={}){
   if(!x)return '';
   const s=game.s,g=x.type==='C',ordinary=x.type==='B',rule=x.type==='E',reply=g&&game.replyCard(x.op);
   const usable=g&&s.mode==='plan'&&!s.used&&!reply&&!s.lock,block=usable?game.blocked(x.op):'';
   const ready=usable&&!block;
   const used=g&&s.used&&!inPlay(s)&&!opt.focus,active=opt.focus||false;
   const kind=rule?'本轮规则':ordinary?'手牌':reply?'反应牌':'特殊牌';
   let state=rule?(x.op==='big'||x.op==='son'?s.mode==='take'?(s.order?'已开启':'未开启'):'选杯前决定':['pioneer','paper','shark','host'].includes(x.op)?'需选择':x.op==='box'?'可替换':'自动生效'):ordinary?'':used?'已使用':reply?game.actionTiming(x.op):s.mode==='show'?'打乱后可用':s.mode==='plan'?(block||'出牌 ›'):'';
   let detail=x.play;
   if(x.op==='pride')detail='上轮'+(s.prev>0?'关羽':'你')+'的醉意增加得更少，本轮'+(s.prev>0?'关羽':'你')+'额外增加1点醉意。';
   if(x.op==='son'&&s.mode!=='toast')detail='换大盏时，首杯点数较低者补喝剩余杯。关羽补喝少加2点醉意。';
   if(x.op==='letter'&&s.super)detail='本轮无醉意要求。可翻开2杯暗酒。';
   if(['big','son'].includes(x.op)&&['take','reply','opponent','chosen'].includes(s.mode)&&!s.order)detail='双方各喝1杯，不补喝。';
   if(used)detail=s.guestNote||(s.limit!==null?'你已锁定'+pos[s.limit]+'。':s.forced!==null?'关羽已锁定'+pos[s.forced]+'。':s.banned!==null?pos[s.banned]+'已移除。':'');
   if(opt.text!==undefined)detail=opt.text;
   if(active)state='';if(opt.state!=null)state=opt.state;
   const portrait=art.print(opt.alt?{...x,id:opt.alt}:x);
   const body=portrait+'<span class="card-desc"><span class="card-header"><span class="kind">'+(opt.kind||kind)+'</span><b>'+esc(opt.name||x.short)+'</b>'+(state?'<span class="state">'+esc(state)+'</span>':'')+'</span>'+(detail?'<span class="rule-text">'+formatted(detail)+'</span>':'')+'</span>';
   const cls='entry '+(rule?'rule':ordinary?'basic':'guest')+(reply?' react':'')+(ready?' ready':'')+(active?' focused':'')+(used?' spent':'')+(opt.compact?' compact':'');
   return ready?btn('guest',body,cls):'<div class="'+cls+'">'+body+'</div>';
 }
 function selectPanel(s){
   const x=s.guest;
   if(s.mode==='reply'||s.mode==='reconsider'){
     let title='',text='',alt='',actions='';
     const keep=btn('keep','不使用');
     switch(x.op){
       case 'deny':
        title=s.denied.length?'绝对不可能！':'不可能！';
        text='你选中'+pos[s.mine]+'（'+s.cups[s.mine]+'点）。可排除这杯并重选。还能排除'+(2-s.denied.length)+'次，关羽仍可选被排除的酒。';
        actions=btn('acceptCup','就喝这杯')+btn('rethink',s.denied.length?'绝对不可能':'不可能','primary wide');break;
       case 'veto':
        title='竟然不许';text='关羽选中'+pos[s.his]+'（'+s.cups[s.his]+'点）。驳回后，他改喝'+pos[3-s.mine-s.his]+'。';
        actions=btn('keep','准许')+btn('reject','竟然不许！','primary wide');break;
       case 'fork':
        title='叉出去';text='移除你的酒杯或关羽的酒杯，被移除的一方改喝'+pos[3-s.mine-s.his]+'。';
        actions=keep+btn('mine','叉我的')+btn('his','叉关羽的','primary');break;
       case 'joke':
        title='开玩笑呢';text='交换后，你喝'+pos[s.his]+'（'+s.cups[s.his]+'点），关羽喝'+pos[s.mine]+'（'+s.cups[s.mine]+'点）。';
        actions=keep+btn('swap','交换酒杯','primary wide');break;
       case 'bird':
        title='过禽论';text=s.cups[s.his]>s.cups[s.mine]?'关羽的点数更高。使用后，关羽额外增加2点醉意。':'使用后，双方各额外增加1点醉意。';
        actions=keep+btn('answer','使用过禽论','primary wide');break;
     }
     return [entry(x,{focus:true,text,name:title,alt,kind:'反应牌'}),actions];
   }
   if(s.mode==='cover'){
     const k=s.chosenIndex,others=s.cups.filter((_,i)=>i!==k);
     const known=s.menu.reduce((x,y)=>x+y,0)-others[0]-others[1];
     return [entry(x,{focus:true,alt:'SG006ask',kind:'已扣碗',text:'另外两杯为'+others.join('、')+'点。移除'+pos[k]+'，或收回盖碗并锁定'+pos[k]+'给自己。'})+callout('被盖的'+pos[k]+'为 '+known+' 点'),btn('ban','扣下 · 移除')+btn('undo','收回 · 自己喝','primary wide')];
   }
   if(s.mode==='aim'){
     const r=s.request,first=s.first!==null;
     const basic=r==='look'||r==='flag';
     const active=basic?game.ops[handArt[r==='look'?'简':'旗']]:r===s.ev?s.event:x;
     const instr=r==='guess'?'已报 '+s.guessed+' 点。翻开一杯暗酒，猜中关羽喝，猜错你喝。':r==='look'?'请翻开'+s.left+'杯暗酒。':first&&r==='sword'?pos[s.first]+'的醉意增量已减少1点。再斩1杯，未选中的酒杯增加2点醉意。':null;
     return [entry(active,{focus:true,text:instr??active?.play})+callout(first?'已选'+pos[s.first]+'，再选另一杯。':'点按上方亮起的酒杯'),game.canCancel()?btn('cancel','取消出牌'):''];
   }
   if(s.mode==='guess'){
     const oath=s.request==='oath';
     return [entry(x,{focus:true,alt:oath?null:'SG013name'})+'<div class="choice">'+(oath?btn('guess淡','低于5点')+btn('guess烈','至少5点'):[...new Set(s.menu)].map(n=>btn('guess'+n,n+' 点')).join(''))+'</div>',btn('cancel','取消出牌')];
   }
   if(s.mode==='edit'){
     const was=s.cups[s.chosenIndex];
     return [entry(x,{focus:true,text:pos[s.chosenIndex]+'现为'+was+'点。修改后按新点数比较、结算及发牌。'}),[was-1,was+1].filter(n=>n>=1&&n<=7).map(n=>btn('write'+n,'改为 '+n+' 点','primary')).join('')];
   }
   if(s.mode==='craft')return [entry(x,{focus:true})+'<div class="choice">'+['梅','简','旗'].map(k=>btn('want'+k,longName[k])).join('')+'</div>',btn('cancel','取消出牌')];
   if(s.mode==='pickHand'){
     const burn=x.op==='book',con={梅:'简',简:'旗',旗:'梅'};
     return [entry(x,{focus:true})+'<div class="choice">'+s.hand.map((h,i)=>btn('pick'+i,burn?'烧掉'+h:h+' → '+con[h])).join('')+'</div>',s.receipt.length?btn('stop','停止烧牌','primary'):btn('cancel','取消出牌')];
   }
   if(s.mode==='shoot'){
     return [entry(x,{focus:true,text:'指针进入中间金色区域时放箭。翻开中杯，命中则本轮你的醉意增量减少2点。'})+
      '<div class="track" id="targetLine" aria-label="移动靶"><i></i><b id="needle"></b></div>',btn('cancel','收弓')+btn('shoot','放箭','primary wide')];
   }
   if(s.mode==='toast'){
     return [entry(game.ops.big,{focus:true,kind:'第3轮'})+(s.ev==='son'?hint('关羽补喝时，醉意增量减少2点。'):hint('例如你选5点，关羽选3点，剩4点。开启后关羽需喝3＋4点。')),
      (!s.lock?btn('back','返回'):'')+btn('no','各喝一杯')+btn('yes','换大盏','primary wide')];
   }
   return ['',''];
 }
 function report(s){
   const r=s.report;
   const side=(name,first,add,total)=>{
     const change=total-first-add;
     const detail=r.clear?'醉意达到上限':first+' 点'+(change?' '+sign(change):'')+(add?' ＋ '+(s.ev==='dance'?'再饮':s.ev==='split'?'分得':'补喝')+' '+add:'');
     return '<span><b>'+name+' <strong>'+sign(total)+'</strong></b><small>'+detail+'</small></span>';
   };
   const effects=r.extra.length?'<p class="hint">'+r.extra.map(esc).join('<br>')+'</p>':'';
   return '<div class="report">'+side('你',r.a,r.bonusA,r.gainA)+side('关羽',r.b,r.bonusB,r.gainB)+'</div>'+effects;
 }
 function expression(s){
   if(s.over==='win'||s.over==='tie')return 'tipsy';
   if(s.over==='loss')return 'smile';
   if(s.mode==='result')return s.report.gainB>=6||s.report.supplement==='boostG'?'shock':s.guan>=15?'tipsy':s.report.gainA>s.report.gainB?'smile':'raised';
   if(s.mode==='reply'||s.switched||s.denied.length)return 'shock';
   if(inPlay(s)||s.mode==='toast'||s.used)return 'raised';
   if(s.guan>=16)return 'tipsy';
   if(s.mode==='show'&&s.round>1&&s.me>s.guan||s.mode==='plan'&&s.round===1)return 'smile';
   return 'stern';
 }
 function render(action){
   const s=game.s,t=s.trial,c=challengeIndex(),e=s.say,phase=stateStage(s);
   const show=s.mode==='show',plan=s.mode==='plan',done=s.mode==='result',lesson=s.intro&&s.round===1;
   let title='',sub='',panel='',actions='',msg=s.note;
   const pts='点数　'+s.menu.join(' · '),g=s.guest,react=game.replyCard(g?.op);
   document.body.dataset.mode=s.mode;
   document.body.classList.toggle('special-mode',!!t||!!s.challenge);
   document.body.classList.toggle('puzzle',!!s.challenge);
   document.body.dataset.result=done?(s.challenge?s.over==='win'?'win':'loss':s.over):'';
   $('trial').innerHTML=trialNav(t,c);
   if(action!=='frame')$('score').innerHTML=scores(s);
   const line=e?.line||'今日，关某奉陪。';
   $('line').dataset.face=expression(s);
   if($('quote').textContent!==line){
     $('quote').textContent=line;$('quote').className=line.length>24?'long':'';
     if(!touchMotion.matches&&!busy&&action!=='start')$('quote').animate([{opacity:.5},{opacity:1}],{duration:200});
   }
   if(show){
     const pioneer=s.ev==='pioneer';
     title=pioneer?'先锁定你的杯位':'查看三杯点数';
     sub=pioneer?'选定后立即打乱':s.challenge||s.expert?'关羽优先选最低点':'每点酒增加 1 点醉意';
     panel=entry(s.event)+entry(g);
     if(s.box)panel+=btn('box','选用另一组　'+s.box.join('、')+' 点','option');
     if(!pioneer){
       if((s.roll+s.extra)>0&&(!t||s.ev==='lastbreath'||s.ev==='box'))actions=btn('renew','重新发酒 · '+(s.roll+s.extra));
       actions+=btn('hide','盖杯打乱','primary wide');
     }else msg='点按酒杯，锁定打乱后的位置。';
     if(!msg)msg=s.challenge?'在本轮结束时获胜。'+(s.hand.length?'　手牌 '+s.hand.join('、'):''):firstFree()?'先达到醉意上限的一方输，同时达到则平局。':s.hand.length?'你的手牌　'+s.hand.map(cardLabel).join('　'):'每喝一杯酒，获得对应手牌。';
   }else if(plan){
     const active=g&&!s.used&&!game.blocked(g.op)&&!s.lock||s.hand.some(x=>!game.blocked(x));
     title=s.lock?'出牌已结束':active?'选择要出的牌':react?'选杯后可用反应牌':'准备选杯';sub=pts;
     panel=entry(s.event)+entry(g)+(s.lock?'':hand(s));
     if(!g&&!s.hand.length&&!s.event)panel=callout('本轮没有可用牌。');
     if(s.used&&g&&s.note===s.guestNote)msg='';
     if(!msg&&!s.used&&!s.hand.length&&!react&&active)msg=game.dragPlan('guest').enabled.length?'点按出牌，或直接把牌拖到酒杯上。':'点按特殊牌使用，或直接进入选杯。';
     actions=btn('prepare',s.round===3?'选择是否换大盏':'进入选杯','primary');
   }else if(inPlay(s)||['reply','reconsider','toast'].includes(s.mode)){
     const picking=s.mode==='aim';
     title=picking?(s.first!==null?'再选另一杯':aims[s.request]||'选择酒杯'):
      ({guess:s.request==='oath'?'立下军令状':'先报一个点数',edit:'修改点数',pickHand:g?.op==='book'?'选择要烧的手牌':'选择要转换的牌',craft:'选择一张手牌',shoot:'瞄准靶心',cover:'收回还是扣下？',reconsider:'是否重选？',reply:'关羽选了'+pos[s.his],toast:'是否换大盏？'}[s.mode]);
     sub=picking&&s.request==='look'?'还可翻 '+s.left+' 杯':s.mode==='reply'||s.mode==='reconsider'?'你的反应机会':pts;
     [panel,actions]=selectPanel(s);msg=s.mode==='aim'&&s.request==='book'?s.note:'';
   }else if(['take','host','opponent','chosen'].includes(s.mode)){
     const self=s.mode==='take',host=s.mode==='host',they=s.mode==='opponent';
     title=self?(s.denied.length?'重新选杯':s.limit!==null?'确认你的酒杯':'选你要喝的酒'):host?'指定关羽的酒':they?'关羽正在选杯':'举杯对饮';
     sub=pts;
     panel=entry(s.event)+(react?entry(g,{compact:true}):'');
     if(!panel&&g)panel=entry(g,{compact:true});
     if(self){
       msg=s.limit!==null?'你已锁定'+pos[s.limit]+'，点按酒杯确认。':s.forced!==null?'关羽已锁定'+pos[s.forced]+'。请选择其余酒杯。':s.trial?'点按酒杯后，关羽按预设顺序选杯。':opponentRule(s);
       if(!s.denied.length&&!s.lock)actions+=btn('back',s.round===3?'返回换盏':'返回出牌');
       if(s.limit!==null)actions+=btn('cup'+s.limit,'确认'+pos[s.limit],'primary');
     }else if(host)msg='点按剩余的酒杯。';
     else if(t&&t.op==='pick'&&action==='start'){actions=btn('continue','继续对饮','primary');msg=''}
     else msg=they?'你已选择'+pos[s.mine]+'。':'你喝'+pos[s.mine]+'，关羽喝'+pos[s.his]+'。';
   }else if(done){
     title=roundTitle(s);sub=s.over?'醉意已结算':'第 '+s.round+' 轮结束';
     panel=report(s);msg='';
     if(s.challenge){
       const next=c<challenges.length-1;
       actions=s.over==='win'?btn('challenge','选择关卡')+btn(next?'nextC':'free',next?'下一关':'返回对局','primary'):btn('clue','查看提示')+btn('retry','重试本关','primary');
       if(s.over!=='win')msg=s.over==='tie'?'双方同时达到上限，你的醉意需低于15点。':(s.me>=15?'你已达到上限。':'')+'关羽还差'+Math.max(0,18-s.guan)+'点醉意。';
       else msg='已通过 '+solved.size+' / '+challenges.length+' 关';
     }else if(t){
       actions=btn('retry','再试一次')+btn(t.rank===items.length?'free':'nextT',t.rank===items.length?'返回对局':'下一个 ›','primary');
     }else if(s.over){
       msg=s.over==='tie'?'双方醉意同时达到上限。':s.over==='win'?'关羽醉意已达18点。':'你的醉意已达15点。';
       actions=btn('record','战报')+btn('switchMode',levelName(!s.expert))+btn('again','再来一局','primary wide');
     }else if(s.hand.length>3){
       panel+=callout('手牌上限为3张。请选择要弃掉的'+(s.hand.length-3)+'张牌。')+hand(s,true);
     }else{
       if(s.report.gained.length)panel+='<div class="reward">获得手牌 '+s.report.gained.map(k=>'<span><b>'+k+'</b>'+longName[k]+'</span>').join('')+'</div>';
       actions=btn('next','下一轮','primary');
     }
   }
   if(s.challenge&&!done&&!['opponent','chosen'].includes(s.mode))actions=btn('clue','提示','clue')+actions;
   $('table').innerHTML='<div class="table-title"><b id="task"></b><small id="detail"></small></div><div class="tray">'+[0,1,2].map(i=>cup(s,i)).join('')+'</div>';
   stage(phase,title,sub);
   $('panel').innerHTML=panel+hint(msg);$('actions').innerHTML=actions;
   if(gauge)gauge.cancel();gauge=null;
   if(s.mode==='shoot'&&!touchMotion.matches)gauge=$('needle').animate([{left:'0%'},{left:'100%'}],{duration:1150,direction:'alternate',iterations:Infinity,easing:'ease-in-out'});
   document.querySelector('footer [data-a="reset"]').textContent=t||s.challenge?'返回对局':'重新开始';
   document.querySelector('footer [data-a="catalog"]').textContent=t?'选择梗':'试梗';
   if(action!=='start'&&oldLine!==e)media.run(e,s.over||s.mode);
   else if(action!=='start'&&oldPhase!==s.mode&&cues[s.mode])media.run(null,s.mode);
   oldPhase=s.mode;oldLine=e;
   if(!t&&!s.challenge)store('seen',memory);
   if(s.mode==='plan'){
     for(const b of document.querySelectorAll('#panel button:enabled[data-a]')){
       const key=b.dataset.a==='guest'?'guest':+b.dataset.a.slice(3);
       if(game.dragPlan(key).enabled.length)b.dataset.drag='1';
     }
   }
   fit();
 }
 function fit(){
   const root=$('game');
   delete root.dataset.tight;
   if(root.getBoundingClientRect().height>innerHeight+1){
     root.dataset.tight='1';
     if(root.getBoundingClientRect().height>innerHeight+1)root.dataset.tight='2';
   }
 }

 function sheet(title,body,yes=null){
   confirmAction=yes;$('sheetbody').innerHTML='<h2 id="dialogTitle">'+esc(title)+'</h2>'+body+(yes?btn('confirm','确认','confirm'):'');
   document.querySelector('.close').textContent=yes?'取消':'返回';
   if(!$('sheet').open)$('sheet').showModal();
   $('sheetbody').scrollTop=0;
 }
 function help(){
   const s=game.s;
   sheet('玩法',
    '<p class="example"><b>让关羽先醉</b>　关羽先达到18点，你赢。你先达到15点，你输。同轮都达到上限，平局。</p>'+
    '<p><b>① 备酒</b>　酒杯点数是基础醉意。先查看3杯的点数与本轮规则，盖杯后打乱。问号表示点数未知。'+(s.challenge?'残局不能重新发酒。':s.trial?'试梗固定杯位，只打一轮。':'每局可以重新发酒1次。')+'</p>'+
    '<p><b>② 出牌</b>　本轮规则自动生效。特殊牌每轮1张，可使用1次，不保留到下一轮。指定酒杯时，点牌再点酒杯，或直接把牌拖到杯上。反应牌在你或关羽选杯后自动询问。已移除的杯双方都不能选，已排除的杯只有你不能选。</p>'+
    '<p><b>③ 你选杯　④ 关羽选</b>　点击1杯给自己。'+(s.trial?'试梗使用固定顺序。':opponentRule(s))+'已被指定的酒杯优先，卡牌效果可能改变选择。</p>'+
    '<p><b>⑤ 对饮</b>　双方碰杯，翻开点数。杯上的加减数仅影响醉意，比较点数和发牌都看杯内数字。单杯醉意最低为0。直接减少醉意的效果除外。</p>'+
    '<p class="example"><b>第3轮 · 换大盏</b><br>若开启，首杯点数较低的一方补喝剩余的酒。同点不补喝。例如你选5，关羽选3，剩余4。你增加5点，关羽增加7点。</p>'+
    '<p><b>⑥ 结算</b>　结算醉意，判定胜负。你喝的酒会发给你手牌，补喝也发牌。下轮起可以使用。最多保留3张，同类每轮限用1张，使用条件只检查醉意，不消耗醉意。</p>'+
    '<dl class="guide"><dt>1、2点 · 梅</dt><dd>青梅解酲　醉意至少5点，立即减少2点。</dd><dt>3、4点 · 简</dt><dd>军师来信　醉意至少3点可翻开1杯，至少10点可翻开2杯。</dd><dt>5至7点 · 旗</dt><dd>插标卖首　醉意至少8点，指定关羽喝1杯。与强制选杯或换杯效果冲突时不可使用。</dd></dl>'+
    '<p>点顶部的 1× 或 2× 切换速度。演出过程中可点“跳过动画”。点喇叭可试听或替换音效。</p>'+
    (game===free?'<p><b>难度</b>　普通局中关羽随机选杯。高手局中关羽优先选点数最低的酒杯。两种难度的战绩分别记录。</p>'+btn('switchMode','切换到'+levelName(!s.expert),'option'):''));
 }
 function soundSettings(message='',highlight=''){
   const scroll=$('soundMessage')?$('sheetbody').scrollTop:0;
   const block=(key,label)=>{
     const file=media.clips.get(key);
     const point=file?.max?'<div class="inpoint">起播 <input type="range" min="0" max="'+file.max+'" step="0.01" value="'+file.offset+'" data-range="'+key+'" aria-label="'+media.clipNames[key]+'起播位置">'+
      '<input type="number" min="0" max="'+file.max+'" step="0.01" value="'+file.offset+'" inputmode="decimal" data-seconds="'+key+'" aria-label="'+media.clipNames[key]+'起播秒数"> 秒</div>':'';
     return '<section class="audioBox"><b>'+esc(media.clipNames[key])+'</b><span>'+esc(label)+'</span><small>'+esc(file?.name||('原创占位音 · '+(key==='theme'?'散席':'绷紧')))+'</small>'+
      point+'<div><button data-a="preview-'+key+'">试听</button><label>从本机选择<input type="file" data-track="'+key+'" accept="audio/*" aria-label="替换'+media.clipNames[key]+'"></label>'+(file?btn('clear-'+key,'恢复'):'')+'</div></section>';
   };
   sheet('声音设置','<div class="audioToggle">'+btn('mute',media.enabled?'关闭声音':'开启声音','option')+
    '<label>音量 <input type="range" min="0" max="100" value="'+Math.round(media.volume*100)+'" id="loudness"></label></div>'+
    block('theme','终局或反转结算后，最长 '+media.limits.theme+' 秒')+block('slide','掀桌或高风险开杯前，最长 '+media.limits.slide+' 秒')+
    '<p class="soundHint" role="status" id="soundMessage">'+esc(message||'可选择有权使用的音频，单个文件不超过32 MB。仅在本机浏览器保存。')+'</p>');
   $('loudness').oninput=ev=>media.setVolume(+ev.target.value/100);
   for(const r of $('sheetbody').querySelectorAll('[data-range]')){
     const key=r.dataset.range,n=r.nextElementSibling;
     r.oninput=()=>{n.value=media.setOffset(key,r.value)};
     n.oninput=()=>{if(n.value!=='')r.value=media.setOffset(key,n.value)};
     n.onchange=()=>{n.value=r.value=media.setOffset(key,n.value)};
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
     const saved=await media.attach(key,file);
     if($('soundMessage')&&$('sheet').open)soundSettings(saved?'已替换，本机浏览器将保留此文件。':'已替换。浏览器无法保存，仅本次打开有效。',key);
   }catch(err){if($('soundMessage')&&$('sheet').open){input.value='';$('soundMessage').textContent=err.message;$('soundMessage').scrollIntoView({block:'nearest'})}}
 });

 function records(){
   const rows=game.s.history.filter(h=>!h.spoken);
   const list=rows.map((h,i)=>((i===0||rows[i-1].round!==h.round)?'<h3>第 '+h.round+' 轮</h3>':'')+'<div class="log"><span>'+esc(h.title)+'</span><span>'+esc(h.line)+'</span></div>').join('');
   const stats=recordsByMode[scoreKey()];
   sheet('对局战报',(game===free?'<p class="totals">'+levelName(game.s.expert)+'　'+stats.win+' 胜　'+stats.loss+' 负　'+stats.tie+' 平<br>当前连胜 '+stats.streak+'　最高连胜 '+stats.best+'</p>':'')+list);
   $('sheetbody').scrollTop=$('sheetbody').scrollHeight;
 }
 function challengeMenu(){
   sheet('残局挑战','<p>在1轮内获胜。关羽默认选剩余酒杯中点数最低的一杯。特殊牌和手牌可以改变他的选择。</p><div class="options">'+challenges.map((c,i)=>btn('stage'+i,'<b>第 '+(i+1)+' 关　'+esc(c.title)+'</b><small>'+(solved.has(i)?'已通过 ✓':'挑战 ›')+'</small>','listitem')).join('')+'</div>');
 }
 function catalog(){
   sheet('试梗','<input id="q" type="search" aria-label="搜索梗或牌名" placeholder="搜索梗或牌名"><div id="filters">'+[['','全部'],['E','本轮规则'],['C','特殊牌'],['B','手牌'],['T','台词'],['A','声音']].map(([v,k],i)=>'<button data-type="'+v+'" aria-pressed="'+(i===0)+'">'+k+'</button>').join('')+'</div><div id="list"></div>');
   let type='';
   const filter=()=>{
     const term=$('q').value.trim().toLowerCase();
     $('list').innerHTML=items.filter(x=>(!type||type===x.type)&&[x.name,x.short,x.line].join(' ').toLowerCase().includes(term)).map(x=>btn(x.type==='A'?'sound':'go'+x.rank,'<span>'+x.rank+'　'+esc(x.type==='T'?x.name:x.short)+'</span><small>'+({E:'本轮规则',T:'台词',A:'音效',B:'手牌',C:'特殊牌'})[x.type]+' ›</small>','listitem')).join('')+((type==='A'||!type)&&('关羽之歌'.includes(term))?btn('sound','<span>关羽之歌</span><small>声音设置 ›</small>','listitem'):'')||'<p>没有匹配的内容。</p>';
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
 function dispatch(a){
   const s=game.s;
   switch(a){
     case 'challenge':return challengeMenu();
     case 'clue':return sheet(s.challenge.title+' · 提示','<p>'+esc(s.challenge.tip)+'</p>');
     case 'switchMode':{
       const expert=!s.expert;
       return sheet('开始'+levelName(expert)+'？','<p>'+opponentRule({expert})+'手牌和特殊牌仍可改变关羽的选择。'+(s.over?'':'切换后将重新开始对局。')+'</p>',()=>begin(true,expert));
     }
     case 'catalog':return catalog();
     case 'help':return help();
     case 'skip':return media.stop();
     case 'record':return records();
     case 'close':return $('sheet').close();
     case 'confirm':$('sheet').close();confirmAction?.();return;
     case 'speed':speed=speed===2?1:2;syncSound();store('speed',speed);media.sfx('tap');return;
     case 'sound':media.stopTrack();return soundSettings();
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
     case 'renew':case 'box':return game.renew(a==='box');
     case 'hide':return game.hide();
     case 'yes':case 'no':return game.order(a==='yes');
     case 'prepare':return game.prepare();
     case 'back':return game.reopen();
     case 'continue':case 'resume':return true;
     case 'rethink':case 'acceptCup':return game.reconsider(a==='rethink');
     case 'mine':case 'his':case 'reject':case 'swap':case 'answer':case 'keep':return game.reply(a);
     case 'undo':case 'ban':case 'stop':return game.decide(a);
     case 'guest':
       if(s.guest?.op==='bare'&&!s.used)return sheet('弃掉全部手牌？','<p>将弃掉'+s.hand.length+'张手牌并翻开全部酒杯。</p>',()=>run('cast'));
       return game.use('guest');
     case 'cast':return game.use('guest');
     case 'shoot':{
       const before=$('targetLine').getBoundingClientRect(),arrow=$('needle').getBoundingClientRect();
       if(gauge)gauge.pause();
       return game.decide(Math.min(100,Math.max(0,(arrow.x+arrow.width/2-before.x)*100/before.width)));
     }
     default:
       if(a.startsWith('stage'))return go('C'+(Number(a.slice(5))+1));
       if(a.startsWith('go'))return go(items[+a.slice(2)-1].id);
       if(a.startsWith('guess'))return game.guess(a.slice(5));
       if(a.startsWith('cup'))return game.aim(+a.slice(3));
       if(a.startsWith('drop'))return game.discard(+a.slice(4));
       if(a.startsWith('use'))return game.use(+a.slice(3));
       if(a.startsWith('write'))return game.decide(+a.slice(5));
       if(a.startsWith('want')||a.startsWith('pick'))return game.decide(a.slice(4));
       if(a.startsWith('preview-')){
         if(!media.enabled){media.toggle();syncSound();soundSettings()}
         if(!media.volume){$('soundMessage').textContent='当前音量为零，请先调高音量。';return}
         $('soundMessage').textContent='正在试听，关闭面板可停止。';
         media.playTrack(a.slice(8),true).then(ok=>{if(!ok&&$('soundMessage')&&$('sheet').open)$('soundMessage').textContent='试听未开始，请重试或更换音频。'});return;
       }
       if(a.startsWith('clear-')){media.attach(a.slice(6),null).then(()=>{if($('soundMessage'))soundSettings('已恢复原创占位音。')});return}
   }
 }
 async function run(a,el){
   if(a==='fast'){fx.skip();return}
   if(a==='skip'){media.stop();return}
   if(busy)return;
   const s=game.s;
   const before={...s,hand:s.hand.slice(),info:s.info.map(x=>({...x})),cups:s.cups.slice(),denied:s.denied.slice(),played:s.played.slice()};
   if(dispatch(a)!==true)return;
   if(game===free&&game.s.intro&&game.s.mode!=='show')store('introduced',true);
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
     if(fx.unlock(turn))busy=false;
   }
 }
 // 按下预览，抬手时才真正消耗手牌。拖动的只有道具，原始剧照留在原位。
 let drag=null,suppressClick=false;
 function cancelDrag(){
   if(!drag)return;
   const d=drag;drag=null;
   if(d.src.hasPointerCapture?.(d.id))d.src.releasePointerCapture(d.id);
   if(d.ghost){
     d.ghost.remove();document.body.classList.remove('dragging');
     d.src.classList.remove('dragFrom');
     for(const node of d.cups)node.classList.remove('dropOk','dropOn');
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
     const pic=d.ghost=document.createElement('div');pic.className='carry';
     pic.innerHTML=art.prop(d.op)+'<span></span>';$('moving').append(pic);
     d.src.classList.add('dragFrom');
     document.body.classList.add('dragging');
     d.enabled.forEach(i=>d.cups[i].classList.add('dropOk'));
     $('task').textContent=aims[d.op]||'选择目标';
   }
   e.preventDefault();
   const x=e.clientX,y=e.clientY;
   const inside=d.enabled.find(i=>{const r=d.cups[i].getBoundingClientRect();return x>=r.left-3&&x<=r.right+3&&y>=r.top-5&&y<=r.bottom+10});
   if(inside!==d.hover){
     d.cups.forEach((el,i)=>el.classList.toggle('dropOn',i===inside));d.hover=inside;
     if(inside!==undefined)media.sfx('tap');
   }
   const text=inside!==undefined?'松开放到'+pos[inside]:'拖到酒杯上';
   $('detail').textContent=inside!==undefined?text:'移出酒桌可取消';
   const root=$('game').getBoundingClientRect();
   d.ghost.style.left=Math.min(root.right-48,Math.max(root.left+48,x))+'px';
   d.ghost.style.top=(y-41)+'px';
   d.ghost.querySelector('span').textContent=text;
 }
 document.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||busy||e.button!==0)return;
   suppressClick=false;cancelDrag();
   const el=e.target.closest('button[data-drag]');if(!el||el.disabled||game.s.mode!=='plan')return;
   const key=el.dataset.a==='guest'?'guest':+el.dataset.a.slice(3);
   const {op,enabled}=game.dragPlan(key);
   if(!enabled.length)return;
   drag={id:e.pointerId,src:el,key,op,enabled,x:e.clientX,y:e.clientY,cups:[...document.querySelectorAll('.tray .cup')],title:$('task').textContent,note:$('detail').textContent};
 });
 document.addEventListener('pointermove',placeDrag,{passive:false});
 document.addEventListener('pointerup',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   if(drag.ghost)placeDrag(e);
   const d=drag;cancelDrag();
   if(!d.ghost||d.hover===undefined||busy||game.s.mode!=='plan')return;
   if(game.use(d.key)){
     if(!game.can(d.hover)){game.cancel();render('cancel');return}
     render('drag');run('cup'+d.hover);
   }
 },{passive:false});
 document.addEventListener('pointercancel',cancelDrag);
 window.addEventListener('blur',cancelDrag);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag)cancelDrag()});
 document.addEventListener('click',e=>{
   if(suppressClick&&e.detail){suppressClick=false;e.preventDefault();e.stopImmediatePropagation()}
 },true);

 window.addEventListener('hashchange',()=>begin());
 document.addEventListener('click',event=>{
   const el=event.target.closest('[data-a]');if(!el||el.disabled)return;
   media.unlock();run(el.dataset.a,el);
 });
 $('sheet').addEventListener('close',()=>media.stopTrack());
 $('sheet').addEventListener('click',ev=>{
   if(ev.target!==$('sheet'))return;
   const r=$('sheet').getBoundingClientRect();
   if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)$('sheet').close();
 });
 document.addEventListener('keydown',ev=>{
   if(busy&&['Escape','Enter',' '].includes(ev.key)){ev.preventDefault();fx.skip()}
 });
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){media.stopTrack();media.stop();fx.skip()}
 });
 window.addEventListener('resize',fit);
 syncSound();begin();
})();

