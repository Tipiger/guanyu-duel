'use strict';
/* 核心层不引用 DOM 和计时器。只有 take → opponent → reply → chosen → result
   能完成一次对饮。动画只推进已确认的操作，不能修改杯位或重新抽取结果。 */
const banquet=(items, random=Math.random, memory={})=>{
 const menus=[[1,4,5],[1,5,6],[1,4,7],[3,4,5],[2,2,6],[2,5,7]];
 const ids=[0,1,2],pos=['左','中','右'];
 const pick=pool=>pool[Math.floor(random()*pool.length)];
 const ops=Object.fromEntries(items.filter(x=>x.type!=='T').map(x=>[x.op,x]));
 const actionTiming=op=>op==='deny'?'你选杯后':['fork','veto','joke','bird'].includes(op)?'关羽选杯后':'出牌时';
 const replyCard=op=>actionTiming(op)!=='出牌时';
 const locks=new Set(['four','median','pain','guess','mild','honey','sick','flag']);
 const needsThird=new Set(['fork','cover','love','eat']);
 const numberPairs=new Set(['last','two','shark','alone','ha','judge']);
 const choose=pool=>pool.slice().sort((a,b)=>(memory[a.id]||0)-(memory[b.id]||0)||a.rank-b.rank)[0];
 let s,undo;
 const see=x=>{if(x&&!s.trial&&!s.challenge)memory[x.id]=(Number(memory[x.id])||0)+1};
 function log(title,line){s.history.push({round:s.round,title,line})}
 function retort(line,id='',title='关羽'){
   s.say={title,line,id,round:s.round,spoken:true};s.history.push(s.say);
 }
 function speak(x){if(x){retort(x.line,x.id,x.short);see(x)}}
 function cue(op){speak(s.trial?.type==='T'&&s.trial.op===op?s.trial:choose(items.filter(x=>x.type==='T'&&x.op===op)))}
 function note(t){
   s.note=t;
   if(t&&s.used)s.guestNote=t;
 }
 function reaction(){
   const r=s.report,k=s.used?s.guest?.op:'';
   if(s.challenge&&s.over==='win')return retort(s.challenge.line);
   if(r.decisive&&!r.clear)return retort(s.over==='win'?'这规矩是谁定的？……也是关某？':'周仓，把这位的马牵到桌子底下。');
   if(r.clear)return retort('三军听令……罢了，竟是同年同月同日醉。');
   if(s.over==='tie')return retort('好！总算有人肯与关某同年同月同日醉了。');
   if(s.over==='win'){
     if(r.supplement==='boostG'&&s.ev==='split')return retort('连坐？关某喝两杯，怎么你还少喝两口？');
     if(r.supplement==='boostG'&&bigRound())return retort('关某说的是换个大盏，谁说要喝两盏了？');
     if(k==='veto'&&s.switched)return retort('方才那杯关某明明选对了，你竟然不许！');
     if(k==='fork')return retort('叉出去的是酒，怎么抬出去的是关某？');
     if(k==='guess'&&s.hit)return retort('好个零陵上将！关某当真吓了一跳。');
     if(s.ev==='dragon'&&s.info[r.g].delta>0&&s.guan===18)return retort('若非那条龙，关某还能再饮！');
     if(s.me===14&&s.guan===18)return retort('就差一口……周仓，谁准你算零头的？');
     if(s.guan>20)return retort('周仓，扶好桌子。它要过江了。');
     if(s.forced!==null)return retort('大意了。竟在这只杯子上走了麦城。');
   }
   if(s.over==='loss'){
     if(r.supplement==='boostMe'&&s.ev==='split')return retort('你挑了最大的，剩下的自然也归你。');
     if(r.supplement==='boostMe'&&bigRound())return retort('方才要换大盏的那位，还在桌子底下么？');
     if(s.switched)return retort('这回关某许你再选一次。你先起来。');
     if(k==='oath'&&!s.hit)return retort('军令状且留着。明早酒醒了，再念给你听。');
     if(s.me>=19)return retort('别行这么大的礼，关某扶你起来。');
   }
   if(s.over)return;
   if(k==='veto'&&s.switched)return retort('关某走过五关，还过不了你这一关？');
   if(k==='cover')return retort(s.limit!==null?'一听是陈宫的计，连饭都收回来了！':'饭是孟德扣的，怎么酒让关某喝了？');
   if(k==='fork')return retort(s.switched?'请战华雄的那回，叉子都没来得这样快。':'关某没走，酒倒先被叉出去了。');
   if(k==='eat')return retort('下酒菜让你吃了。是啊，关某吃什么？');
   if(k==='deny'&&s.denied.length===2)return retort(r.a===Math.max(...s.cups)?'挑了半日，原来你非这杯大的不喝！':'头两杯都不可能，这一杯倒是可能了。');
   if(k==='oath')return retort(s.hit?'军令状写得倒准。莫非事先看过了？':'军令状还没干，你就猜错了？');
   if(k==='guess')return retort(s.hit?'好大的名头！酒都险些洒了。':'这就是零陵上将的本事？');
   if(k==='joke'&&s.switched)return retort('关某这便拔刀……与你开玩笑呢。');
   if(k==='seal')return retort('三弟捅了一万个窟窿，怎么还剩这么多？');
   if(k==='sick')return retort('关某刚端起杯，你这病就好了？');
   if(k==='edit')return retort('你这春秋笔法，竟能写在杯子上。');
   if(k==='sour'&&r.a<=2)return retort('早知道你不怕酸，便给你上醋了。');
   if(s.ev==='dance')return retort('大哥只说接着舞，没说接着罚呀。');
   if(s.ev==='ha'&&r.a===r.b)return retort('哈哈哈！哈哈哈！……酒呢？');
   if(s.me===14)return retort('好酒量！再抿一口，关某就能送你回去了。');
   if(s.guan===17)return retort('关某不怕酒，就怕胡子沾上那最后一滴。');
 }
 function newGame(trial=null,again=false,{challenge=null,intro=false,expert=false}={}){
   undo=null;
   s={trial,challenge,expert:!trial&&!challenge&&expert,intro:!trial&&!challenge&&!expert&&intro,
      round:0,me:0,guan:0,roll:1,history:[],prev:0,over:'',dealt:[]};
   if(challenge){
     Object.assign(s,{me:challenge.me,guan:challenge.guan,round:challenge.round-1,prev:challenge.prev||0,roll:0});
   }else if(trial){
     Object.assign(s,{me:9,guan:11,prev:3});
     const op=trial.op;
     if(['hero','meHigh'].includes(op))s.me=10;
     if(op==='guanHigh')s.guan=12;
     if(trial.type==='E')s.round=rounds.findIndex(t=>t.rules.includes(op));
     else if(['spring','toast','accept','refuse','boostG','boostMe'].includes(op))s.round=2;
     else if(!['open','restart','pioneer'].includes(op))s.round=1;
   }
   startRound();
   if(challenge)speak(s.guest||s.event);
   else if(s.intro)retort('龙可是帝王之征！你问关某的刀叫什么？');
   else if(s.expert&&!again)retort('关某读过《春秋》。这回，先挑小的。');
   else if(!trial)cue(again?'restart':'open');
   else if(trial.type==='T')demo(trial);
   else if(trial.type!=='E')hide();
   return s;
 }
 // 一轮只有一条桌面规则和一张一次性特殊牌。每个档位都有自己的限制和适用牌。
 const rounds=[
   {name:'试探',intro:'先看明杯，再用特殊牌推断暗杯点数。',menus:[[1,4,5],[1,3,5],[2,3,4],[2,2,4],[1,2,4]],
    rules:'dragon paper pioneer shark box lastbreath',
    cards:'cover wind seal table letter assist four bug listen far swap zhao'},
   {name:'交锋',intro:'开始出现2点加减和选杯后的反应牌。',menus:[[2,5,7],[1,4,7],[1,5,6],[2,2,6],[1,2,5],[2,4,5],[1,4,6]],
    rules:'sea pride couple two water half poem alone',
    cards:'veto fork eat flag deer love pain sick mild honey wine middle heart calm table'},
   {name:'换大盏',intro:'可让首杯点数较低者补喝剩余杯。',menus:[[3,4,5],[1,5,6],[2,4,6],[2,5,7],[1,4,7]],
    rules:'big son',
    cards:'sword spring median guess edit book create marry back fire sleep oath sour'},
   {name:'豪饮',intro:'可能再喝一杯，或一次加减3点。',menus:[[1,5,7],[2,5,7],[1,4,6],[2,2,6],[3,4,7]],
    rules:'dance hero doctor host split',
    cards:'joke bird deny bare duck flag edit sick heart sour veto guess back pain middle create fire'},
   {name:'决胜',intro:'按本轮规则直接判胜负，不再累计醉意。',menus:[[2,2,6],[1,4,7],[2,5,7],[3,4,5],[1,3,6]],
    rules:'last judge ha',
    cards:'joke deny veto fork duck edit sick flag median assist letter'}
 ].map((r,i)=>({...r,number:i+1,rules:r.rules.split(' '),cards:r.cards.split(' ')}));
 const tier=r=>rounds[Math.min(5,r)-1];
 const bigRound=()=>s.ev==='big'||s.ev==='son';
 const menu=(except=[],r=s.round)=>pick(tier(r).menus.filter(m=>!except.some(e=>e&&m.join()===e.join())));
 function matches(a,m,prev=s.prev){
   if(a==='shark')return new Set(m).size===2;
   if(a==='last'||a==='two')return m.join('')==='226';
   if(a==='alone')return m.filter(n=>n===6).length===1;
   if(a==='pride')return !!prev;
   if(a==='water')return m.includes(1)&&m.includes(7);
   if(a==='poem')return m.some(n=>m.reduce((x,y)=>x+y,0)-n===7);
   if(a==='doctor')return m[0]<=2;
   if(a==='ha')return m[0]+m[1]<7&&m[1]+m[2]>=7;
   return true;
 }
 function compatible(a,ev,m,round){
   if(needsThird.has(a)&&['big','son','split','host','pioneer','two'].includes(ev))return false;
   if(ev==='two'&&(locks.has(a)||['veto','deny','joke','edit','duck'].includes(a)))return false;
   if(['host','pioneer'].includes(ev)&&(locks.has(a)||['veto','joke','oath','sleep','deny','wind','swap','table','back'].includes(a)))return false;
   if(a==='table')return !['two','paper','pioneer','shark','water','poem','alone'].includes(ev);
   if(a==='four')return m.includes(4);
   if(a==='median'||a==='mild')return new Set(m).size===3;
   if(a==='sour')return m[0]<=2&&ev!=='doctor';
   if(['heart','sleep','calm','deer'].includes(a))return s.me>0;
   if(a==='wine')return s.me<14&&s.guan<17;
   if(a==='pain')return s.me<14;
   if(['edit','duck'].includes(a)&&['last','two'].includes(ev))return false;
   if(a==='guess')return ev!=='hero';
   if(a==='flag'&&ev==='host')return false;
   if(a==='letter'&&round===5&&ev==='last')return false;
   return true;
 }
 function chooseCard(round,event,m){
   const all=tier(round).cards.filter(k=>compatible(k,event.op,m,round)).map(k=>ops[k]);
   const fresh=all.filter(x=>!s.dealt.includes(x.op));
   return choose(fresh.length?fresh:all);
 }
 function deal(round,old){
   if(s.intro&&round<=3){
     const k=round-1;
     return {menu:menus[[0,5,3][k]],event:ops[['dragon','sea','big'][k]],guest:ops[['cover','veto','sword'][k]]};
   }
   const m=menu([old],round);
   const event=choose(tier(round).rules.filter(k=>matches(k,m)).map(k=>ops[k]));
   return {menu:m,event,guest:chooseCard(round,event,m)};
 }
 const cupInfo=open=>ids.map(()=>({open,mark:'',delta:0}));
 function startRound(){
   undo=null;
   const t=s.trial,c=s.challenge;
   s.round++;
   let plan;
   if(c)plan={menu:c.cups.slice().sort((a,b)=>a-b),event:ops[c.ev],guest:ops[c.guest]};
   else if(t){
     const test=numberPairs.has(t.op)||['pair','identical','dance','couple'].includes(t.op)?4:t.op==='poem'?1:['dragon','seven','water','half'].includes(t.op)?2:0;
     plan={menu:menus[test],event:t.type==='E'?t:s.round===3?ops.big:null,guest:t.type==='A'?ops.table:t.type==='C'?t:null};
   }else plan=s.upcoming||deal(s.round);
   const {menu:set,event,guest}=plan;
   Object.assign(s,{tier:tier(s.round),menu:set.slice(),cups:set.slice(),info:cupInfo(true),mode:'show',note:'',guestNote:'',mine:null,his:null,request:null,first:null,
      banned:null,forced:null,limit:null,lock:false,order:false,switched:false,owed:0,tax:0,extra:0,hit:null,box:null,upcoming:null,
      report:null,used:false,guessed:null,denied:[],beforeEdit:null,chosenIndex:null,permutation:[0,1,2],event,ev:event?.op||'plain',guest});
   if(event)speak(event);
   if(s.ev==='box')s.box=menu([s.menu]);
   if(s.ev==='lastbreath')s.extra=1;
   if(guest){see(guest);s.dealt.push(guest.op)}
   log('发酒',s.menu.join('、')+' 点'+(event?' · '+event.short:'')+(guest?' · '+guest.short:''));
   if(!c&&!t&&s.round>1){
     if(s.intro&&s.round<=3)retort(s.round===2?'关某这回先请示，免得你又把碗扣了。':'如今该换大盏了。你敢不敢先挑？');
     else if(s.round===5)retort('最后一杯。周仓，先把马牵过来。');
     else cue(s.menu.join('')==='226'?'identical':s.menu.includes(7)?'seven':'show');
   }
 }
 function renew(box=false){
   if(s.mode!=='show'||s.challenge||(box?!s.box:!(s.extra+s.roll))||(s.trial&&!['box','lastbreath'].includes(s.ev)))return false;
   const next=box?s.box:menu([s.menu,s.box]);
   if(box)s.box=null;else if(s.extra)s.extra--;else s.roll--;
   s.menu=next.slice();s.cups=next.slice();
   if(!matches(s.ev,next)){
     s.event=choose(s.tier.rules.filter(k=>matches(k,next)).map(k=>ops[k]));
     s.ev=s.event.op;speak(s.event);
     if(s.ev==='box')s.box=menu([s.menu]);
     if(s.ev==='lastbreath')s.extra=1;
   }
   if(s.guest&&!compatible(s.guest.op,s.ev,s.menu,s.round)){
     s.guest=chooseCard(s.round,s.event,s.menu);s.dealt.push(s.guest.op);see(s.guest);
   }
   log('重新发酒',s.menu.join('、')+' 点 · '+s.event.short+(s.guest?' · '+s.guest.short:''));note('');cue('reroll');return true;
 }

 const reveal=i=>{s.info[i].open=true};
 const mark=(i,t)=>{s.info[i].mark=t};
 const delta=(i,n)=>{s.info[i].delta+=n};
 const hidden=()=>ids.filter(i=>!s.info[i].open&&s.banned!==i);
 const maxI=()=>s.cups.indexOf(Math.max(...s.cups));
 function randomReveal(){const n=pick(hidden());if(n!==undefined)reveal(n);return n}
 function target(op){s.request=op;s.first=null;s.mode='aim'}
 function hide(place=null){
   if(s.mode!=='show'||s.ev==='pioneer'&&!ids.includes(place))return false;
   let p=[0,1,2];
   if(s.challenge){
     const pool=s.menu.slice();p=s.challenge.cups.map(v=>{const j=pool.indexOf(v);pool[j]=null;return j});
   }else if(!s.trial){
     for(let i=2;i>0;i--){const k=Math.floor(random()*(i+1));[p[i],p[k]]=[p[k],p[i]]}
   }else p=[1,0,2];
   s.permutation=p;s.cups=p.map(i=>s.menu[i]);s.info=cupInfo(false);s.mode='plan';note('');
   switch(s.ev){
     case 'dragon':reveal(maxI());mark(maxI(),'龙');delta(maxI(),1);break;
     case 'sea':reveal(2);mark(2,'东海');delta(2,-2);delta(0,2);break;
     case 'two':{const i=pick(ids.filter(i=>s.cups[i]===2));reveal(i);mark(i,'仁');break}
     case 'alone':ids.forEach(i=>{if(s.cups[i]===6)reveal(i);delta(i,s.cups[i]===6?-2:2)});break;
     case 'hero':randomReveal();randomReveal();break;
     case 'pioneer':s.limit=place;delta(place,-1);break;
     case 'paper':case 'shark':target(s.ev);break;
   }
   for(const i of s.challenge?.reveal||[])reveal(i);
   if(s.event)retort(s.event.line,s.event.id,s.event.short);
   if(s.guest&&s.intro&&s.round===1)retort('青龙。……怎么，你有话说？');
   else if(s.guest&&!s.trial&&!s.challenge&&s.round%2===0)cue('shuffle');
   if(s.challenge)speak(s.guest||s.event);
   if(s.trial?.type==='C')speak(s.trial);
   if(s.trial?.type==='A')speak(s.guest);
   if(s.trial?.op==='shuffle')cue('shuffle');
   return true;
 }
 function blocked(op){
   if(s.mode!=='plan'||s.lock)return '出牌已结束';
   if(!op||op!==s.guest?.op)return '没有此牌';
   if(s.used)return '本轮已用';
   if(replyCard(op))return actionTiming(op);
   if(['pain','wine'].includes(op)&&s.me>=14)return '醉意已达14点';
   if(op==='wine'&&s.guan>=17)return '关羽已达17点';
   if(['letter','book','guess'].includes(op)&&!hidden().length)return '已全部翻开';
   return '';
 }
 function heal(n){s.me=Math.max(0,s.me-n)}
 function pay(x){
   s.used=true;speak(x);log('出牌',x.short);
 }
 function use(key='guest'){
   const x=s.guest,op=x?.op;
   if(key!=='guest'||!op||blocked(op))return false;
   const before={state:{...s,history:s.history.slice()},seen:{...memory}};
   note('');pay(x);
   switch(op){
     case 'sour':ids.filter(i=>s.cups[i]<=2).forEach(i=>{reveal(i);mark(i,'酸')});break;
     case 'assist':reveal(maxI());reveal(s.cups.indexOf(s.menu[0]));note('最高点与最低点已翻开。');break;
     case 'fire':ids.forEach(reveal);note('你喝最低点时，首杯醉意额外增加2点。');break;
     case 'bare':ids.forEach(reveal);note('你的点数较低时少加3点醉意，否则多加3点。');break;
     case 'sword':target('sword');break;
     case 'table':{
       s.menu=menu([s.menu]).slice();s.mode='show';hide();retort(x.line,x.id,x.short);
       log('新酒杯',s.menu.join('、')+' 点');note('已更换3杯酒并重新打乱。');break;
     }
     case 'heart':heal(s.prev>=3?3:1);break;
     case 'sleep':heal(2);s.limit=1;s.lock=true;break;
     case 'sick':s.forced=selectForGuan(ids);reveal(s.forced);mark(s.forced,'先选');note('关羽已先选'+pos[s.forced]+'杯。');break;
     case 'calm':heal(1);randomReveal();note('醉意减少1点，已翻开1杯。');break;
     case 'deer':heal(2);cue('card');note('你的醉意减少2点。');break;
     case 'spring':note('开启换大盏时，你免除补喝的醉意。');break;
     case 'four':s.forced=s.cups.indexOf(4);reveal(s.forced);mark(s.forced,'四轮车');break;
     case 'median':ids.forEach(reveal);s.forced=s.cups.indexOf(s.menu[1]);mark(s.forced,'中位');break;
     case 'middle':s.mode='shoot';break;
     case 'back':reveal(maxI());if(s.prev>0)s.forced=maxI();
       note(s.prev>0?'上轮你增加的醉意更多，关羽必须喝'+pos[s.forced]+'杯。':'已翻开最高点酒杯。');break;
     case 'mild':reveal(0);reveal(2);mark(s.cups[0]<s.cups[2]?0:2,'较低');break;
     case 'far':[0,2].forEach(i=>mark(i,s.cups[i]===s.cups[1]?'＝中杯':s.cups[i]>s.cups[1]?'＞中杯':'＜中杯'));break;
     case 'marry':{
       const avg=Math.ceil((s.cups[0]+s.cups[2])/2);
       [0,2].forEach(i=>{reveal(i);mark(i,'联姻');delta(i,avg-s.cups[i])});break;
     }
     case 'swap':case 'wind':{
       const p=op==='swap'?[2,1,0]:[2,0,1];s.permutation=p;
       for(const k of ['cups','info'])s[k]=p.map(i=>s[k][i]);
       if(s.forced!==null)s.forced=p.indexOf(s.forced);
       reveal(0);break;
     }
     case 'pain':case 'wine':s.me++;if(op==='wine')s.guan++;target(op);break;
     case 'oath':case 'guess':s.request=op;s.mode='guess';break;
     default:target(op);
   }
   undo=['aim','guess','shoot'].includes(s.mode)?before:null;
   return true;
 }
 function canCancel(){return Boolean(undo&&['aim','guess','shoot'].includes(s.mode))}
 function cancel(){
   if(!canCancel())return false;
   Object.assign(s,undo.state);
   for(const k of Object.keys(memory))if(!Object.hasOwn(undo.seen,k))delete memory[k];
   Object.assign(memory,undo.seen);undo=null;return true;
 }
 function guess(g){
   if(s.mode!=='guess')return false;
   const oath=s.request==='oath';
   if(oath?!['淡','烈'].includes(g):!s.menu.includes(Number(g)))return false;
   s.guessed=oath?g:Number(g);
   if(oath){
     undo=null;s.lock=true;s.mode='plan';
     log('军令状',g==='烈'?'首杯至少5点':'首杯低于5点');
     return prepare();
   }
   target('guess');return true;
 }
 function aimAllowed(op,i,first=null){
   if(!ids.includes(i)||s.banned===i)return false;
   if(['letter','book','guess'].includes(op))return !s.info[i].open;
   if(['listen','sword'].includes(op))return first!==i;
   if(op==='flag')return i!==s.limit;
   if(['eat','cover','love'].includes(op))return i!==s.forced;
   return true;
 }
 function dragPlan(key='guest'){
   const op=key==='guest'?s.guest?.op:null;
   const valid=['letter','flag','love','eat','cover','sword','seal','pain','wine','zhao','listen','bug','edit','honey','duck','book','create'].includes(op);
   return {op,enabled:valid&&!blocked(op)?ids.filter(i=>aimAllowed(op,i)):[]};
 }
 function can(i){
   if(!ids.includes(i)||s.banned===i)return false;
   if(s.mode==='show')return s.ev==='pioneer';
   if(s.mode==='host')return s.mine!==i;
   if(s.mode==='reply')return s.guest.op==='fork'&&(s.mine===i||s.his===i);
   if(s.mode==='aim')return aimAllowed(s.request,i,s.first);
   return s.mode==='take'&&s.forced!==i&&(s.limit===null||s.limit===i)&&!s.denied.includes(i);
 }
 function aim(i){
   if(!can(i))return false;
   if(s.mode==='show')return hide(i);
   if(s.mode==='reply')return reply(i===s.mine?'mine':'his');
   if(s.mode==='host'){s.his=i;return afterGuan()}
   if(s.mode==='take')return take(i);
   const n=s.cups[i],op=s.request;
   if(op!=='listen'||s.first!==null)undo=null;
   s.mode='plan';note('');
   switch(op){
     case 'letter':
       reveal(i);mark(i,n===s.menu[2]?'最高':'非最高');cue('peek');note(pos[i]+'杯为'+n+'点。');break;
     case 'flag':s.forced=i;reveal(i);mark(i,'插标');cue('flag');note('关羽必须选择'+pos[i]+'杯。');break;
     case 'paper':reveal(i);note(pos[i]+'杯为'+n+'点。');break;
     case 'shark':{
       const j=ids.find(j=>j!==i&&s.cups[j]===n);
       if(j!=null){reveal(j);note('已翻开另一杯相同点数的酒。')}else note('没有同点酒杯。');break;
     }
     case 'love':case 'eat':
       s.banned=i;reveal(i);
       if(op==='eat'){s.owed-=n;mark(i,'下酒菜');note('本轮你的醉意增量 −'+n+'。')}
       else{s.tax=n===s.menu[2]?2:0;note('已移除'+pos[i]+'杯。'+(s.tax?'关羽本轮醉意额外增加2点。':''))}
       break;
     case 'cover':
       s.chosenIndex=i;ids.filter(j=>j!==i).forEach(reveal);s.mode='cover';
       retort('这计策是何人所授？……陈宫？！');break;
     case 'sword':
       reveal(i);delta(i,-1);
       if(s.first===null){s.mode='aim';s.first=i}
       else{const j=3-i-s.first;delta(j,2);mark(j,'合击');note('剩余杯的醉意增量 +2。')}break;
     case 'seal':reveal(i);mark(i,'漏酒');delta(i,-2);break;
     case 'pain':case 'wine':case 'zhao':
       reveal(i);
       if(op==='wine'){reveal((i+1)%3);note('双方醉意各增加1点，已翻开相邻2杯。')}
       if(op==='pain')s.forced=i;
       if(op==='zhao'){s.chosenIndex=i;mark(i,'子龙');note('你喝'+pos[i]+'杯时，醉意增量减少2点。')}
       break;
     case 'listen':
       if(s.first===null){s.first=i;s.mode='aim'}
       else{
         const a=s.first;
         if(s.cups[a]===n){mark(a,'相等');mark(i,'相等');note('两杯点数相同。')}
         else {const j=s.cups[a]>n?a:i;mark(j,'较高');note(pos[j]+'杯点数较高。')}
       }break;
     case 'bug':reveal(i);ids.forEach(j=>{if(s.cups[j]%2===n%2)mark(j,n%2?'奇数':'偶数')});break;
     case 'create':reveal(i);mark(i,'主公');ids.forEach(j=>delta(j,j===i?-2:1));note('主公杯的醉意增量减少2点，其他杯各增加1点。');break;
     case 'duck':{
       reveal(i);const v=8-n;s.cups[i]=v;s.menu=s.cups.slice().sort((a,b)=>a-b);mark(i,n+'→'+v);
       log('变鸭',pos[i]+'杯 '+n+' → '+v);note(pos[i]+'杯由'+n+'点变为'+v+'点。');break;
     }
     case 'guess':reveal(i);s.hit=s.guessed===n;
       if(s.hit){s.forced=i;retort('吓了关某一跳！这杯归我。')}
       else{s.limit=i;retort('名号报错了。还是你自己喝吧。')}
       note((s.hit?'猜中，关羽':'未猜中，你')+'必须选择'+pos[i]+'杯。');break;
     case 'edit':reveal(i);s.chosenIndex=i;s.mode='edit';break;
     case 'book':
       reveal(i);
       if(s.first===null&&hidden().length){s.first=i;s.mode='readMore'}
       else if(s.first!==null){s.owed=1;note('已翻开第2杯。本轮你的醉意额外增加1点。')}
       break;
     case 'honey':
       reveal(i);if(n<=2){mark(i,'蜜水');s.chosenIndex=i;retort('公路，找着了！')}
       else{s.forced=i;retort('蜜水没有，酒倒是有一杯。')}break;
     default:throw Error('未知目标 '+op);
   }
   return true;
 }
 function decide(value){
   const k=s.chosenIndex;
   switch(s.mode){
     case 'cover':
       if(!['undo','ban'].includes(value))return false;
       if(value==='undo'){s.limit=k;reveal(k);retort('这就不奇怪了。孟德，把饭收回去吧。');log('收回盖碗','你锁定'+pos[k]+'杯')}
       else{s.banned=k;reveal(k);retort('饭都扣了，你倒舍得连酒也一并端走。');log('扣下盖碗','移除'+pos[k]+'杯')}
       s.chosenIndex=null;break;
     case 'edit':{
       const n=+value,was=s.cups[k];
       if(!Number.isInteger(n)||n<1||n>7||Math.abs(n-was)!==1)return false;
       s.beforeEdit=was;s.cups[k]=n;s.menu=s.cups.slice().sort((a,b)=>a-b);mark(k,was+'→'+n);
       note(pos[k]+'杯已修改为'+n+'点。');log('修改点数',pos[k]+'杯 '+was+' → '+n);break;
     }
     case 'readMore':
       if(value!=='read'&&value!=='stop')return false;
       if(value==='read'){s.mode='aim';return true}
       note('已停止翻杯，本轮不额外增加醉意。');break;
     case 'shoot':{
       const v=+value;if(!Number.isFinite(v)||v<0||v>100)return false;
       s.hit=Math.abs(v-50)<=15;reveal(1);s.shot=v;
       if(s.hit){s.owed-=2;note('命中靶心。你的醉意增量 −2。');retort('好箭！奉先这回可以收兵了。')}
       else{note('未命中靶心。中杯已翻开。');retort('辕门倒是射中了。戟呢？')}
       log('放箭',s.hit?'命中':'未命中');break;
     }
     default:return false;
   }
   undo=null;s.mode='plan';return true;
 }
 function prepare(){
   if(s.mode!=='plan')return false;
   undo=null;note('');s.mode=bigRound()?'toast':'take';
   if(s.mode==='toast'){
     if(s.trial?.op==='toast'||(!s.intro&&!s.challenge&&s.round===3&&memory[ops.big.id]%3!==1))cue('toast');
     else speak(ops.big);
   }
   return true;
 }
 function order(yes){
   if(s.mode!=='toast')return false;
   s.order=!!yes;log('换大盏',yes?'已开启':'未开启');cue(yes?'accept':'refuse');s.mode='take';return true;
 }
 function reopen(){
   if(!['take','toast'].includes(s.mode)||s.denied.length||s.lock||s.mine!==null)return false;
   if(s.mode==='take'&&bigRound()){s.mode='toast';s.order=false;return true}
   s.mode='plan';s.order=false;note('');return true;
 }
 function take(i){
   if(s.mode!=='take'||!can(i))return false;
   s.mine=i;cue('pick');note('');
   if(s.guest?.op==='deny'&&s.denied.length<2){
     reveal(i);s.mode='reconsider';
     retort(s.denied.length?'这回总该信了吧？':'你选的可是'+s.cups[i]+'点。');return true;
   }
   s.mode='opponent';return true;
 }
 function reconsider(no){
   if(s.mode!=='reconsider')return false;
   if(!no){s.mode='opponent';return true}
   if(!s.used)pay(s.guest);
   s.denied.push(s.mine);log('否决',pos[s.mine]+'杯');s.mine=null;s.mode='take';
   retort(s.denied.length===1?'不可能？那便重选。':'绝对不可能？只给你剩一杯了。');return true;
 }
 function selectForGuan(pool){
   if(s.expert||s.challenge)return pool.slice().sort((a,b)=>s.cups[a]-s.cups[b])[0];
   if(s.trial)return pool[0];return pick(pool);
 }
 function opponent(){
   if(s.mode!=='opponent')return false;
   const i=s.mine,rem=ids.filter(j=>j!==i&&j!==s.banned);
   if(s.ev==='host'){s.mode='host';return true}
   const lowEnds=s.used&&s.guest?.op==='mild'&&i!==1&&s.cups[i]<s.cups[2-i];
   const pair=s.ev==='two'&&s.cups[i]===2;
   const mirror=s.trial&&['last','couple','dance'].includes(s.ev);
   const choice=pair||mirror?rem.find(k=>s.cups[k]===s.cups[i]):s.trial&&s.ev==='poem'?rem.find(k=>s.cups[k]+s.cups[i]===7):undefined;
   s.his=s.forced??(lowEnds?2-i:choice)??selectForGuan(rem);
   if(pair){mark(s.his,'义');mark(i,'仁')}
   return afterGuan();
 }
 function afterGuan(){
   const k=s.guest?.op;
   s.mode='chosen';
   if(!s.used&&actionTiming(k)==='关羽选杯后'){
     s.mode='reply';reveal(s.his);
     if(k!=='veto')reveal(s.mine);
     const line={veto:'关某请饮'+pos[s.his]+'杯。准还是不准？',fork:'叉子都备好了。这回又要叉谁？',bird:'你骂了一阵，敢不敢叫关某也回一句？',joke:'一人一杯，可说定了？'};
     retort(line[k],s.guest.id,s.guest.short);
   }
   return true;
 }
 function reply(choice){
   if(s.mode!=='reply')return false;
   const k=s.guest.op,second=3-s.mine-s.his;
   const valid=k==='fork'?['mine','his']:k==='veto'?['reject']:k==='bird'?['answer']:['swap'];
   if(choice!=='keep'&&!valid.includes(choice))return false;
   if(choice!=='keep'){
     pay(s.guest);
     if(k==='fork'){
       const key=choice==='mine'?'mine':'his';s.switched=key==='his';s.banned=s[key];s[key]=second;
       log('叉出去',pos[s.banned]+'杯已移除，'+(s.switched?'关羽':'你')+'改喝'+pos[second]+'杯。');
       retort(s.switched?'叉出去便罢了，怎么还给关某换个大的？':'真会使唤人，连自己的酒也叉！');
     }else if(k==='veto'){
       s.his=second;s.switched=true;retort('竟然不许？！');log('驳回','关羽改喝'+pos[second]+'杯。');
     }else if(k==='joke'){
       [s.mine,s.his]=[s.his,s.mine];s.switched=true;retort('你跟关某开玩笑呢？');log('换杯','双方交换酒杯。');
     }else{
       const hit=s.cups[s.his]>s.cups[s.mine];s.tax=hit?2:1;s.owed=hit?0:1;
       retort(hit?'关某竟叫你骂了两回！':'你一句，我一句。这才扯平。');
     }
   }else log('不出牌','保留双方原选择。');
   s.mode='chosen';return true;
 }
 function resolve(){
   if(s.mode!=='chosen')return false;
   const m=s.mine,g=s.his,r=3-m-g;
   if(m===g||!ids.includes(m)||!ids.includes(g)||[m,g].includes(s.banned))throw Error('酒杯分配冲突');
   ids.forEach(reveal);s.mode='result';note('');
   const [a,b,c]=[m,g,r].map(i=>s.cups[i]),diff=a-b,ev=s.ev,k=s.used?s.guest?.op:'';
   const before=[s.me,s.guan],extra=[];
   const cost=i=>Math.max(0,(ev==='water'&&[1,7].includes(s.cups[i])?(s.cups[i]===1?3:5):s.cups[i])+s.info[i].delta);
   let A=cost(m),B=cost(g),bonusA=0,bonusB=0,supplement='',clear=false;
   if(k==='honey'&&s.chosenIndex!==null){
     if(s.chosenIndex===m)A=0;
     if(s.chosenIndex===g)B=0;
   }
   if(k==='zhao'&&s.chosenIndex===m){A=Math.max(0,A-2);extra.push('子龙使你的首杯少加2点醉意')}
   if(k==='fire'&&a===s.menu[0]){A+=2;extra.push('你喝了最低点酒，额外增加2点醉意')}
   if(k==='love'&&s.tax)extra.push('最高点已移除，关羽多加2点醉意');
   if(k==='book'&&s.owed)extra.push('翻开第2杯，你多加1点醉意');
   if(k==='bare'){s.owed=diff<0?-3:3;extra.push(diff<0?'你的点数更低，少加3点醉意':'你的点数未低于关羽，多加3点醉意')}
   if(ev==='half'){
     if(Math.abs(diff)>=3){if(diff>0)A=Math.ceil(A/2);else B=Math.ceil(B/2);extra.push('点差达到3，较高者醉意增量减半')}
     else{A+=2;B+=2;extra.push('点差不足3，双方各多加2点醉意')}
   }
   if(ev==='pride'){
     A+=s.prev>0?-2:2;B+=s.prev>0?2:-2;
     extra.push(s.prev>0?'你少加2点，关羽多加2点':'你多加2点，关羽少加2点');
   }
   if(ev==='two'&&a===6){A+=2;extra.push('你选了6点杯，额外增加2点醉意')}
   if(ev==='dance'){
     if(diff>=0)bonusA=A;if(diff<=0)bonusB=B;
     extra.push((!diff?'双方':diff>0?'你':'关羽')+'再喝1次原杯');
   }
   if(ev==='hero'&&diff){
     if(diff>0){A=0;bonusB=B}else{B=0;bonusA=A}
     extra.push((diff>0?'你':'关羽')+'免喝，'+(diff>0?'关羽':'你')+'喝2次原杯');
   }
   if(ev==='host'&&diff){
     A+=diff>0?3:-3;B+=diff>0?-3:3;extra.push('较高者多加3点，较低者少加3点');
   }
   if(ev==='doctor'){
     A=a<=2?-Math.min(3,s.me):A+3;B=b<=2?-Math.min(3,s.guan):B+3;
     extra.push('1至2点酒减少3点醉意，其他酒多加3点');
   }
   if(ev==='couple'){
     if(Math.abs(diff)<=1){A-=2;B-=2;extra.push('点差不超过1，双方各少加2点醉意')}
     else{if(diff>0)A+=2;else B+=2;extra.push('点差大于1，较高者多加2点醉意')}
   }
   if(ev==='poem'){
     if(a+b===7){A-=2;B+=2;extra.push('点数之和为7，你少加2点，关羽多加2点')}
     else{A+=2;extra.push('点数之和为'+(a+b)+'，你多加2点醉意')}
   }
   if(k==='oath'){
     s.hit=(a>=5)===(s.guessed==='烈');s.owed=s.hit?-2:1;
     extra.push((s.hit?'猜中，醉意增量 −2':'未猜中，醉意增量 +1'));
   }
   if(k==='bird')extra.push('追加醉意　你 +'+s.owed+'　关羽 +'+s.tax);
   if(k==='eat')extra.push('下酒菜抵消至多'+(-s.owed)+'点醉意');
   if(k==='middle')extra.push(s.hit?'命中靶心，醉意增量 −2':'未命中靶心');
   const remaining=k==='honey'&&s.chosenIndex===r?0:cost(r);
   if(s.order&&diff){
     if(s.banned!==null)throw Error('无可补喝的酒杯');
     if(diff<0){bonusA=k==='spring'?0:remaining;supplement='boostMe'}
     else {bonusB=Math.max(0,remaining-(ev==='son'?2:0));supplement='boostG'}
     extra.push((diff<0?'你':'关羽')+'的点数较低，补喝'+pos[r]+'杯（'+c+'点）'+((bonusA+bonusB)!==c?'，实际增加'+(bonusA+bonusB)+'点醉意':''));
   }else if(ev==='split'&&diff){
     if(diff>0){bonusA=remaining;B-=2;supplement='boostMe'}
     else{bonusB=remaining;A-=2;supplement='boostG'}
     extra.push((diff>0?'你':'关羽')+'的点数较高，补喝'+pos[r]+'杯，另一方少加2点');
   }else if(!diff&&(s.order||ev==='split'))extra.push('双方同点，无需补喝');
   let gainA=Math.max(0,Math.max(0,A)+bonusA+s.owed),gainB=Math.max(0,Math.max(0,B)+bonusB+s.tax);
   if(ev==='doctor'){if(a<=2)gainA=A;if(b<=2)gainB=B}
   if(k==='sour'&&a<=2){
     gainA=-Math.min(s.me,a)+bonusA;
     extra.push('酸酒使你减少'+Math.min(s.me,a)+'点醉意');
   }
   const decisive=['last','judge','ha'].includes(ev);
   if(decisive){
     clear=ev!=='ha'&&!diff;
     const win=ev==='ha'?a+b>=7:ev==='last'?diff<0:diff>0;
     gainA=clear||!win?15-s.me:0;gainB=clear||win?18-s.guan:0;
     extra.push(clear?'双方首杯同点，平局':(ev==='ha'?'双方点数之和为'+(a+b):ev==='last'?'点数较高者醉倒':'点数较低者醉倒')+'，'+(win?'关羽':'你')+'达到醉意上限');
   }
   s.report={m,g,r,a,b,c,before,gainA,gainB,bonusA,bonusB,extra,clear,decisive,supplement};
   s.me+=gainA;s.guan+=gainB;
   s.over=s.me>=15?(s.guan>=18?'tie':'loss'):s.guan>=18?'win':'';
   s.prev=gainA-gainB;
   if(!s.over&&!s.challenge&&!s.trial)s.upcoming=deal(s.round+1,s.menu);
   const sign=v=>(v<0?'':'+')+v;
   log('结算','你选'+a+'点，醉意 '+sign(gainA)+'。关羽选'+b+'点，醉意 '+sign(gainB)+'。'+extra.join('。'));
   cue(diff<0?'weak':diff>0?'strong':'pair');
   if(supplement)cue(supplement);
   if(s.over)cue(s.over);
   else if(!supplement){
     if(s.me>=10)cue('meHigh');
     else if(s.guan>=12)cue('guanHigh');
     else if(s.round%2===0)cue('round');
   }
   reaction();return true;
 }
 function next(){
   if(s.mode!=='result'||!s.upcoming||s.trial||s.challenge||s.over)return false;
   startRound();return true;
 }
 // 试梗使用固定初始状态，从对应事件开放给玩家操作。
 function demo(t){
   const tag=t.op;
   if(['open','show','identical','seven','restart','reroll'].includes(tag)){
     if(tag==='reroll'){s.roll=0;s.menu=menus[2].slice();s.cups=s.menu.slice()}
     cue(tag);return;
   }
   hide();if(tag==='shuffle')return;
   if(['peek','flag','card'].includes(tag)){
     s.guest=ops[{card:'deer',flag:'flag',peek:'letter'}[tag]];
     use();if(tag!=='card')aim(0);cue(tag);
     return;
   }
   if(['toast','accept','refuse'].includes(tag)){prepare();if(tag!=='toast')order(tag==='accept');return}
   const low=['boostMe','weak','guanHigh','win','round'].includes(tag);
   if(['loss','tie'].includes(tag))s.me=14;
   if(['win','tie'].includes(tag))s.guan=17;
   if(tag==='round'){s.me=0;s.guan=0}
   if(tag==='guanHigh')s.me=1;
   if(tag==='meHigh')s.guan=1;
   s.forced=low?2:1;
   prepare();if(s.mode==='toast')order(true);
   aim(low?1:0);if(tag==='pick')return;
   opponent();resolve();cue(tag);
 }
 return {get s(){return s},newGame,renew,hide,use,aim,can,dragPlan,blocked,canCancel,cancel,guess,decide,prepare,reopen,order,opponent,reconsider,reply,resolve,next,pos,ops,rounds,bigRound,actionTiming,replyCard};
};
if(typeof module!=='undefined')module.exports=banquet;
