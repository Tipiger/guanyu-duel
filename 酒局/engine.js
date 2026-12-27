'use strict';
// 对局只负责随机、选杯、手牌和状态。所有点数按结算明细写入，动画不再补算。
const banquet=(items,random=Math.random,memory={})=>{
 const mini=typeof module!=='undefined'&&module.exports?require('./小游戏.js'):tableGames;
 const settle=typeof module!=='undefined'&&module.exports?require('./结算.js'):settleDrinks;
 const ids=[0,1,2],pos=['左','中','右'];
 const pick=pool=>pool[Math.floor(random()*pool.length)];
 const ops=Object.fromEntries(items.filter(x=>x.type!=='T').map(x=>[x.op,x]));
 const allCards=items.filter(x=>x.type==='C'),events=items.filter(x=>x.type==='E');
 const actionTiming=op=>op==='deny'?'你选杯后':['fork','veto','joke','bird'].includes(op)?'关羽选杯后':'出牌时';
 const replyCard=op=>actionTiming(op)!=='出牌时';
 const needsThird=new Set(['fork','veto','cover','love','eat']);
 const remove=new Set(['cover','love','eat']);
 const lockG=new Set(['sick','flag','pain','four','median','guess']);
 const limits=new Set(['cover','guess','sleep']);
 const revealCards=new Set(['cover','book','letter','guess','duck','edit','fork','veto','joke','deny','median','four']);
 const choose=pool=>pool.slice().sort((a,b)=>(Number(memory[a.id])||0)-(Number(memory[b.id])||0)||a.rank-b.rank)[0];
 const cuesByTag={};
 for(const x of items)if(x.type==='T')(cuesByTag[x.op]??=[]).push(x);
 let s,undo;
 const see=x=>{if(x&&!s.trial&&!s.challenge)memory[x.id]=(Number(memory[x.id])||0)+1};
 const has=op=>s.played.some(x=>x.op===op);
 const bigRound=()=>s.ev==='big';
 const hidden=()=>ids.filter(i=>!s.info[i].open&&s.banned!==i);
 function log(title,line){s.history.push({round:s.round,title,line})}
 function retort(line,id='',title='关羽'){
   s.say={title,line,id,round:s.round,spoken:true};s.history.push(s.say);
 }
 function speak(x){if(x){retort(x.line,x.id,x.short);see(x)}}
 function cue(op){speak(s.trial?.type==='T'&&s.trial.op===op?s.trial:choose(cuesByTag[op]||[]))}
 function note(t){s.note=t}
 function reaction(){
   const r=s.report;
   if(s.challenge&&s.over==='win')return retort(s.challenge.line);
   if(s.over==='tie')return retort('好！总算有人肯与关某同年同月同日醉了。');
   if(s.over==='win'){
     if(has('bare')&&r.a<r.b)return retort('许褚卸的是甲，你卸的怎么是酒？');
     if(has('fire')&&s.info[r.g].mods.some(m=>m.op==='fire'))return retort('华雄那杯酒还是温的，你这杯都烧起来了！');
     if(r.supplement==='boostG'&&bigRound())return retort('关某说的是换个大盏，谁说要喝两盏了？');
     if(r.supplement==='boostG')return retort('让平儿断后，怎么又来了一杯？');
     if(has('veto')&&s.switched)return retort('方才那杯关某明明选对了，你竟然不许！');
     if(has('fork'))return retort('叉出去的是酒，怎么抬出去的是关某？');
     if(has('guess')&&s.guessHit)return retort('好个零陵上将！关某当真吓了一跳。');
     if(s.me===14&&s.guan===18)return retort('就差一口……周仓，谁准你算零头的？');
     if(s.guan>20)return retort('周仓，扶好桌子。它要过江了。');
     if(s.forced!==null)return retort('大意了。竟在这只杯子上走了麦城。');
   }
   if(s.over==='loss'){
     if(r.supplement==='boostMe'&&bigRound())return retort('方才要换大盏的那位，还在桌子底下么？');
     if(s.switched)return retort('这回关某许你再选一次。你先起来。');
     if(has('oath')&&!s.oathHit)return retort('军令状且留着。明早酒醒了，再念给你听。');
     if(s.me>=19)return retort('别行这么大的礼，关某扶你起来。');
   }
   if(s.over)return;
   if(s.ev==='lastbreath'&&(s.me===14||s.guan===17))return retort('还有一息！酒先莫撤！');
   if(s.ev==='ha'&&s.played.length>1)return retort('哈哈哈！……再笑一声，你替关某喝！');
   if(has('veto')&&s.switched)return retort('关某走过五关，还过不了你这一关？');
   if(has('cover'))return retort(s.limit!==null?'一听是陈宫的计，连饭都收回来了！':'饭是孟德扣的，怎么酒让关某喝了？');
   if(has('fork'))return retort(s.switched?'请战华雄的那回，叉子都没来得这样快。':'关某没走，酒倒先被叉出去了。');
   if(has('eat'))return retort('下酒菜让你吃了。是啊，关某吃什么？');
   if(s.denied.length===2)return retort(r.a===Math.max(...s.cups)?'挑了半日，原来你非这杯大的不喝！':'头两杯都不可能，这一杯倒是可能了。');
   if(has('oath'))return retort(s.oathHit?'军令状写得倒准。莫非事先看过了？':'军令状还没干，你就猜错了？');
   if(has('guess'))return retort(s.guessHit?'好大的名头！酒都险些洒了。':'这就是零陵上将的本事？');
   if(has('joke')&&s.switched)return retort('关某这便拔刀……与你开玩笑呢。');
   if(has('seal'))return retort('三弟捅了一万个窟窿，怎么还剩这么多？');
   if(has('sick'))return retort('关某刚端起杯，你这病就好了？');
   if(has('edit'))return retort('你这春秋笔法，竟能写在杯子上。');
   if(has('sour')&&r.a<=2)return retort('早知道你不怕酸，便给你上醋了。');
   if(s.ev==='dance')return retort('大哥只说接着舞，没说接着罚呀。');
   if(s.me===14)return retort('好酒量！再抿一口，关某就能送你回去了。');
   if(s.guan===17)return retort('关某不怕酒，就怕胡子沾上那最后一滴。');
 }
 // 任意轮都从同一套候选中按权重抽取。随轮次平滑增加烈酒和高风险效果的权重。
 const depth=r=>(r-1)/(r+3);
 function weighted(pool,weight){
   const weights=pool.map(weight),sum=weights.reduce((a,b)=>a+b,0);
   if(!pool.length||!(sum>0))throw Error('随机池为空');
   let n=random()*sum;
   for(let i=0;i<pool.length;i++)if((n-=weights[i])<0)return pool[i];
   return pool.at(-1);
 }
 const blend=(a,b,d)=>a+(b-a)*d;
 const wine=[1,2,3,4,5,6,7];
 const wineWeight=(n,d)=>blend([0,35,31,18,10,3,2,1][n],[0,1,2,4,7,19,29,38][n],d);
 function matches(ev,m,prev=s.prev){
   if(ev==='shark')return new Set(m).size===2;
   if(ev==='pride')return !!prev;
   if(ev==='water')return m.some(n=>n===1||n===7);
   if(ev==='alone')return m.filter(n=>n===6).length===1;
   if(ev==='poem')return m.some(n=>m.reduce((x,y)=>x+y,0)-n===7);
   if(ev==='doctor')return m[0]<=2&&m[2]>2;
   if(ev==='last')return new Set(m).size===2;
   return true;
 }
 function menu(r,except=[],ev=''){
   const d=depth(r),draw=()=>weighted(wine,n=>wineWeight(n,d));
   const valid=m=>m[0]!==m[2]&&m.join()!==except.join()&&matches(ev,m);
   for(let i=0;i<64;i++){
     const m=[draw(),draw(),draw()].sort((a,b)=>a-b);
     if(valid(m))return m;
   }
   // 当伪随机源反复给出相同结果时仍能结束重发。
   const validSets=[];
   for(let a=1;a<=7;a++)for(let b=a;b<=7;b++)for(let c=b;c<=7;c++)if(valid([a,b,c]))validSets.push([a,b,c]);
   return weighted(validSets,m=>m.reduce((w,k)=>w*wineWeight(k,d),1));
 }
 const dangerous=new Set(['dance','split','son','doctor','hero','host','big','judge','last','poem','half']);
 const gambles=new Set(['guess','honey','fire','bare','oath','pain','veto','bird','middle','sword','far','flag','back','spring']);
 function hot(x){return 1+1.3/Math.sqrt(x.rank)}
 function ruleWeight(x,r){
   const risk=dangerous.has(x.op),info=['paper','dragon'].includes(x.op);
   const scale=risk?blend(.34,2.3,depth(r)):info ? .6 : 1;
   return scale*hot(x)*(x.op===s.ev ? .16 : 1)*(x.op==='big'?1.6:1);
 }
 function compatible(k,ev,m,hand=s.hand){
   if(needsThird.has(k)&&['big','son','split'].includes(ev))return false;
   if(ev==='host'&&lockG.has(k))return false;
   if(ev==='pioneer'&&limits.has(k))return false;
   if(k==='four'&&!m.includes(4)||k==='median'&&new Set(m).size!==3)return false;
   if(k==='sour'&&!m.some(n=>n<=2))return false;
   if(k==='back'&&(!s.lastPlayed||s.lastPlayed.op==='back'||hand.includes(s.lastPlayed)))return false;
   if(k==='spring'&&!hand.length)return false;
   if(['deer','sleep','heart'].includes(k)&&s.me===0)return false;
   if(['edit','marry','duck','honey'].includes(k)&&ev==='shark')return false;
   if(k==='pain'&&s.me>=14)return false;
   return true;
 }
 function cardFor(r,event,m,hand,exclude=[]){
   const pool=allCards.filter(x=>!hand.includes(x)&&!exclude.includes(x)&&compatible(x.op,event?.op,m,hand));
   return weighted(pool,x=>{
     const risk=gambles.has(x.op);
     const scale=blend(risk ? .65 : 1.15,risk?2.2:.76,depth(r));
     const info=revealCards.has(x.op)?(hand.some(c=>revealCards.has(c.op)) ? .22 : .49):1;
     const special=['cover','table','veto','fork','seal','sword','guess'].includes(x.op)?1.7:1;
     const recent=s.drawHistory.slice(-4).includes(x.op) ? .18 : 1;
     return hot(x)*scale*info*special*recent;
   });
 }
 function deal(r,oldMenu){
   const m=menu(r,oldMenu);
   const event=weighted(events.filter(e=>matches(e.op,m)),e=>ruleWeight(e,r));
   return {menu:m,event,guest:cardFor(r,event,m,s.hand)};
 }
 const cupInfo=open=>ids.map(()=>({open,mark:'',delta:0,mods:[]}));
 const timings=()=>s.his===null?'你选杯后':'关羽选杯后';
 const freePlaces=()=>ids.filter(i=>i!==s.banned);
 // 「蛐蛐都有情有义」的试梗桌留两杯奇数。点左杯能替喝，点右杯不生效。
 const trialMenu=k=>k==='bug'?[1,3,4]:['shark','last','identical','pair','dance','couple','two'].includes(k)?[2,2,6]:k==='poem'?[1,5,6]:['dragon','seven','water','half'].includes(k)?[1,4,7]:k==='alone'?[1,4,6]:[1,4,5];
 function newGame(trial=null,again=false,{challenge=null,expert=false}={}){
   undo=null;
   s={trial,challenge,expert:!trial&&!challenge&&expert,round:0,me:0,guan:0,roll:1,history:[],prev:0,over:'',
      drawHistory:[],hand:[],debt:0,lastPlayed:null,played:[]};
   if(challenge)Object.assign(s,{me:challenge.me,guan:challenge.guan,round:challenge.round-1,prev:challenge.prev||0,roll:0});
   else if(trial){
     Object.assign(s,{me:9,guan:11,prev:3,lastPlayed:ops.seal});
     if(trial.op==='meHigh')s.me=10;
     if(trial.op==='guanHigh')s.guan=12;
   }
   startRound();
   if(challenge)speak(s.guest||s.event);
   else if(s.expert&&!again)retort('关某读过《春秋》。这回，先挑小的。');
   else if(!trial)cue(again?'restart':'open');
   else if(trial.type==='T')demo(trial);
   else if(trial.type!=='E')hide();
   return s;
 }
 function startRound(){
   undo=null;
   const t=s.trial,c=s.challenge;
   s.round++;
   let plan;
   if(c){
     s.hand=(c.keep||[]).map(k=>ops[k]);
     plan={menu:c.cups.slice().sort((a,b)=>a-b),event:ops[c.ev],guest:ops[c.guest]};
   }else if(t){
     const op=t.op;
     if(op==='spring')s.hand=[ops.seal,ops.fire];
     const showBig=['toast','accept','refuse','boostG','boostMe'].includes(op);
     plan={menu:trialMenu(op),event:t.type==='E'?t:showBig?ops.big:null,guest:t.type==='A'?ops.table:t.type==='C'?t:null};
   }else plan=s.upcoming||deal(s.round);
   const {menu:set,event,guest}=plan,full=s.hand.length===3&&!!guest;
   if(guest&&!full)s.hand=[...s.hand,guest];
   if(t&&['book','assist'].includes(t.op))s.hand.push(ops.fire);
   Object.assign(s,{menu:set.slice(),cups:set.slice(),info:cupInfo(true),mode:full?'exchange':'show',note:'',mine:null,his:null,request:null,first:null,
      banned:null,forced:null,limit:null,lock:false,order:false,switched:false,hit:null,report:null,upcoming:null,
      played:[],changes:[],immediate:[],cupChanges:[],initial:[s.me,s.guan],previousDiff:s.prev,pair:null,owedFromLast:s.debt,debt:0,guessed:null,denied:[],shot:null,shotHit:false,mini:null,heardBlade:false,
      beforeEdit:null,chosenIndex:null,permutation:[0,1,2],event,ev:event?.op||'plain',guest:full?s.hand[0]:guest,drawn:guest,pending:full?guest:null,
      denyActive:false,snack:0,bird:null,guessHit:false,kiss:false,offered:[]});
   if(event)speak(event);
   if(guest){see(guest);s.drawHistory.push(guest.op)}
   log('发酒',s.menu.join('、')+' 点'+(event?' · '+event.short:'')+(guest?' · 摸到「'+guest.short+'」':''));
   if(s.owedFromLast)log('归还子龙','结算时你额外增加2点醉意。');
   if(!c&&!t&&s.round>1)cue(new Set(s.menu).size<3?'identical':s.menu.includes(7)?'seven':'show');
 }
 function exchange(i){
   if(s.mode!=='exchange'||![-1,0,1,2].includes(i))return false;
   const lost=i===-1?s.pending:s.hand[i];
   if(i!==-1){s.hand[i]=s.pending;s.guest=s.pending}
   log('弃牌',lost.short);s.note='';s.pending=null;s.mode='show';return true;
 }
 function renew(){
   if(s.mode!=='show'||s.challenge||s.trial||!s.roll)return false;
   s.roll--;s.menu=menu(s.round,s.menu,s.ev);s.cups=s.menu.slice();
   log('重新发酒',s.menu.join('、')+' 点');note('');cue('reroll');return true;
 }
 const reveal=i=>{s.info[i].open=true};
 const mark=(i,t)=>{s.info[i].mark=t};
 const maxI=()=>s.cups.indexOf(Math.max(...s.cups));
 function target(op){s.request=op;s.first=null;s.mode='aim'}
 function modifier(i,op,add,label=''){
   const inf=s.info[i];inf.mods.push({op,add});inf.delta+=add;
   if(label)mark(i,label);
 }
 function changeCup(i,n,op){
   const was=s.cups[i];s.cups[i]=n;s.menu=s.cups.slice().sort((a,b)=>a-b);
   mark(i,was+'→'+n);
   log(ops[op].short,pos[i]+'杯 '+was+' → '+n+' 点');
   const row={source:ops[op],cup:i,from:was,to:n,delta:n-was};
   s.changes.push(row);if(row.delta)s.cupChanges.push(row);
 }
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
     case 'dragon':reveal(maxI());modifier(maxI(),'dragon',1,'龙');break;
     case 'sea':modifier(2,'sea',-2,'东海');modifier(0,'sea',2);break;
     case 'pioneer':s.limit=place;modifier(place,'pioneer',-1,'先锋');break;
     case 'paper':target('paper');break;
     case 'shark':{
       const pair=s.cups.find((v,i,a)=>a.indexOf(v)!==i);s.pair=pair;
       break;
     }
   }
   for(const i of s.challenge?.reveal||[])reveal(i);
   if(s.event)retort(s.event.line,s.event.id,s.event.short);else cue('shuffle');
   if(s.trial?.type==='A')speak(s.guest);
   if(s.trial?.op==='shuffle')cue('shuffle');
   if(s.mode==='plan')autoPick();
   return true;
 }
 function fitCard(op){
   if(!op)return '没有此牌';
   if(needsThird.has(op)&&s.banned!==null)return '只剩两杯';
   if(needsThird.has(op)&&['big','son','split'].includes(s.ev))return '本轮保留补喝杯';
   if(lockG.has(op)&&(s.forced!==null||s.ev==='host'))return s.forced!==null?'关羽已锁杯':'本轮你替关羽选杯';
   if(limits.has(op)&&s.limit!==null)return '你已锁杯';
   if(op==='guess'&&(s.forced!==null||s.limit!==null))return '已有锁定杯';
   if(op==='fork'&&s.forced!==null&&s.limit!==null)return '双方已锁杯';
   if(op==='four'&&!s.cups.some((n,i)=>n===4&&i!==s.banned&&i!==s.limit))return '没有可用的4点杯';
   if(op==='median'&&(new Set(s.cups).size!==3||[s.banned,s.limit].includes(s.cups.indexOf(s.menu[1]))))return '没有可用的中间点数';
   if(op==='table'&&s.played.length)return '须先出此牌';
   if(op==='sleep'&&(s.banned===1||s.forced===1))return '中杯不可选';
   if(['edit','marry','duck','honey'].includes(op)&&s.ev==='shark')return '本轮须保留同点酒';
   if(['wind','swap','marry'].includes(op)&&s.banned!==null)return '只剩两杯';
   if(['swap','wind'].includes(op)&&s.ev==='pioneer')return '先锋已锁定位置';
   if(['heart','sleep','deer'].includes(op)&&s.me===0)return '醉意已经为0';
   if(op==='pain'&&s.me>=14)return '醉意已达14点';
   if(['letter','book','guess'].includes(op)&&!hidden().length)return '没有暗杯';
   if(op==='spring'&&s.hand.length===1)return '没有其他手牌';
   if(op==='back'&&(!s.lastPlayed||s.lastPlayed.op==='back'||s.hand.includes(s.lastPlayed)||has(s.lastPlayed.op)))return '没有可取回的牌';
   if(op==='deny'&&(s.limit!==null||freePlaces().filter(i=>i!==s.forced).length<2))return '不能再换杯';
   if(['veto','joke'].includes(op)&&s.forced!==null||op==='joke'&&s.limit!==null)return '已有锁定杯';

   if(remove.has(op)&&freePlaces().every(i=>s.forced===i||s.limit===i))return '没有可移除的杯';
   return '';
 }
 function blocked(op){
   if(!op||!s.hand.some(x=>x.op===op))return '没有此牌';
   if(s.lock)return '出牌已结束';
   if(s.mode==='offer'){
     if(!s.offered.includes(op))return '时机不符';
     return '';
   }
   if(s.mode!=='plan')return s.mode==='show'?'打乱后可用':'出牌已结束';
   return fitCard(op)||(replyCard(op)?actionTiming(op):'');
 }
 function autoPick(){
   if(s.mode==='offer'){s.guest=s.hand.find(x=>s.offered.includes(x.op))||null;return}
   if(s.mode!=='plan')return;
   if(s.hand.includes(s.guest)&&!blocked(s.guest.op))return;
   s.guest=s.hand.find(x=>!blocked(x.op))||s.hand.find(x=>!fitCard(x.op))||s.hand[0]||null;
 }
 function focus(i){
   if(!['plan','show','offer','exchange'].includes(s.mode)||!s.hand[i])return false;
   if(s.mode==='offer'&&!s.offered.includes(s.hand[i].op))return false;
   s.guest=s.hand[i];return true;
 }
 function pay(x){
   const i=s.hand.indexOf(x);if(i<0)throw Error('无法使用手牌');
   s.hand.splice(i,1);s.played.push(x);speak(x);log('出牌',x.short);
 }
 function instant(op,n){
   const from=s.me;
   s.me=Math.max(0,s.me+n);
   const row={source:ops[op],side:0,from,to:s.me,delta:s.me-from};
   s.immediate.push(row);s.changes.push(row);
   log(ops[op].short,'你的醉意 '+from+' → '+s.me);
 }
 function use(key='guest'){
   const x=key==='guest'?s.guest:typeof key==='number'?s.hand[key]:s.hand.find(c=>c.op===key);
   if(!x||blocked(x.op))return false;
   if(s.mode==='offer')return activate(x);
   const op=x.op;
   const state={...s,hand:s.hand.slice(),played:s.played.slice(),history:s.history.slice(),immediate:s.immediate.slice(),changes:[]};
   const before={state,seen:{...memory}};
   s.guest=x;s.mini=null;s.changes=[];s.request=null;s.first=null;s.chosenIndex=null;s.hit=null;
   note('');pay(x);
   switch(op){
     case 'table':case 'deer':case 'listen':
       s.mode='mini';s.mini=mini.create(op);break;
     case 'heart':instant(op,s.prev>=3?-3:-1);break;
     case 'sleep':instant(op,-2);s.limit=1;s.lock=true;break;
     case 'calm':s.lock=true;break;
     case 'sick':s.forced=selectForGuan(freePlaces().filter(i=>i!==s.limit));mark(s.forced,'先选');note('关羽已先选'+pos[s.forced]+'杯。');break;
     case 'spring':{
       const was=s.hand.slice();let hand=[];
       for(const _ of was)hand.push(cardFor(s.round,s.event,s.menu,hand,[...s.played,...was]));
       s.hand=hand;s.drawHistory.push(...hand.map(y=>y.op));
       const msg='改写为'+hand.map(y=>'「'+y.short+'」').join('、');
       note(msg);log(x.short,msg);break;
     }
     case 'four':s.forced=freePlaces().find(j=>s.cups[j]===4&&j!==s.limit);mark(s.forced,'四轮车');reveal(s.forced);break;
     case 'median':s.forced=s.cups.indexOf(s.menu[1]);reveal(s.forced);mark(s.forced,'中位');break;
     case 'middle':s.mode='shoot';break;
     case 'back':s.hand.push(s.lastPlayed);note('已取回「'+s.lastPlayed.short+'」。');log(x.short,s.note);break;
     case 'marry':{
       const avg=Math.ceil((s.cups[0]+s.cups[2])/2);
       for(const i of [0,2]){changeCup(i,avg,op);reveal(i);mark(i,'联姻')}
       note('左右两杯均改为'+avg+'点。');break;
     }
     case 'swap':case 'wind':{
       const p=op==='swap'?[2,1,0]:[2,0,1];s.permutation=p;
       for(const k of ['cups','info'])s[k]=p.map(i=>s[k][i]);
       for(const k of ['forced','limit'])if(s[k]!==null)s[k]=p.indexOf(s[k]);
       modifier(0,op,op==='swap'?-1:2,op==='swap'?'渡江':'鞭');break;
     }
     case 'oath':case 'guess':s.request=op;s.mode='guess';break;
     case 'zhao':s.debt=2;break;
     case 'sour':case 'bare':case 'bug':case 'assist':case 'far':case 'mild':case 'wine':break;
     default:target(op);
   }
   undo=(['aim','guess','shoot'].includes(s.mode)&&s.request!==s.ev||s.mode==='mini')?before:null;
   if(s.mode==='plan')autoPick();
   return true;
 }
 function canCancel(){return Boolean(undo&&['aim','guess','shoot','mini'].includes(s.mode))}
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
     undo=null;s.oath=g;s.lock=true;s.mode='plan';
     log('军令状',g==='烈'?'首杯至少5点':'首杯低于5点');return prepare();
   }
   target('guess');return true;
 }
 function aimAllowed(op,i,first=null){
   if(!ids.includes(i)||s.banned===i)return false;
   if(['letter','book','guess'].includes(op))return !s.info[i].open;
   if(op==='sword')return first!==i;
   if(['flag','pain'].includes(op))return i!==s.limit;
   if(remove.has(op))return i!==s.forced&&i!==s.limit;
   return true;
 }
 function dragPlan(key='guest'){
   const op=key==='guest'?s.guest?.op:typeof key==='number'?s.hand[key]?.op:key;
   const valid=['letter','flag','love','eat','cover','sword','seal','pain','fire','edit','honey','duck','book','create'].includes(op);
   return {op,enabled:valid&&!blocked(op)?ids.filter(i=>aimAllowed(op,i)):[]};
 }
 function can(i){
   if(!ids.includes(i)||s.banned===i)return false;
   if(s.mode==='show')return s.ev==='pioneer';
   if(s.mode==='host')return s.mine!==i;
   if(s.mode==='reply')return s.guest.op==='fork'&&(s.mine===i&&s.limit===null||s.his===i&&s.forced===null);
   if(s.mode==='aim')return aimAllowed(s.request,i,s.first);
   return ['plan','take'].includes(s.mode)&&s.forced!==i&&(s.limit===null||s.limit===i)&&!s.denied.includes(i);
 }
 function aim(i){
   if(!can(i))return false;
   if(s.mode==='show')return hide(i);
   if(s.mode==='reply')return reply(i===s.mine?'mine':'his');
   if(s.mode==='host'){s.his=i;return afterGuan()}
   if(s.mode==='plan')prepare();
   if(s.mode==='take')return take(i);
   const n=s.cups[i],op=s.request;
   undo=null;
   s.mode='plan';note('');s.changes=[];
   switch(op){
     case 'letter':reveal(i);mark(i,n===s.menu[2]?'最高':'非最高');cue('peek');note(pos[i]+'杯为'+n+'点。');break;
     case 'flag':s.forced=i;mark(i,'插标');cue('flag');note('关羽必须喝'+pos[i]+'杯。');break;
     case 'paper':reveal(i);note(pos[i]+'杯为'+n+'点。');break;
     case 'love':case 'eat':
       s.banned=i;reveal(i);
       if(op==='eat'){s.snack=n;mark(i,'下酒菜');note('下酒菜可抵消'+n+'点醉意。')}
       else{s.kiss=n===s.menu[2];note('已移除'+pos[i]+'杯。'+(s.kiss?'关羽本轮多加2点醉意。':''))}
       break;
     case 'cover':
       s.chosenIndex=i;ids.filter(j=>j!==i).forEach(reveal);s.mode='cover';
       retort('这计策是何人所授？……陈宫？！');break;
     case 'sword':
       modifier(i,'sword',-1);
       if(s.first===null){s.mode='aim';s.first=i}
       else{modifier(3-i-s.first,'sword',2,'合击');note('两杯各减1点，未斩的杯加2点。')}break;
     case 'seal':modifier(i,'seal',0,'漏半');break;
     case 'fire':modifier(i,'fire',0,'火 ×2');break;
     case 'pain':instant(op,1);s.forced=i;mark(i,'苦肉');break;
     case 'create':ids.forEach(j=>modifier(j,'create',j===i?-2:1));mark(i,'主公');break;
     case 'honey':case 'duck':{
       const v=op==='duck'?Math.max(0,8-n):random()<.5?0:9;
       reveal(i);changeCup(i,v,op);
       if(op==='honey')retort(v?'公路，蜜水没有，烈酒倒还有一杯。':'公路，来迟一步，这碗蜜水可就没了。');
       note(pos[i]+'杯由'+n+'点变为'+v+'点。');break;
     }
     case 'guess':reveal(i);s.hit=s.guessHit=s.guessed===n;
       if(s.hit){s.forced=i;retort('吓了关某一跳！这杯归我。')}
       else{s.limit=i;retort('名号报错了。还是你自己喝吧。')}
       note((s.hit?'猜中，关羽':'未猜中，你')+'必须选择'+pos[i]+'杯。');break;
     case 'edit':reveal(i);s.chosenIndex=i;s.mode='edit';break;
     case 'book':
       reveal(i);
       if(s.first===null&&hidden().length&&s.hand.length){s.first=i;s.mode='readMore'}
       else note('已翻开'+pos[i]+'杯。');
       break;
     default:throw Error('未知目标 '+op);
   }
   if(s.mode==='plan')autoPick();
   return true;
 }
 function playMini(value){
   const m=mini.step(s.mini,value,random);
   if(!m)return false;
   undo=null;s.mini=m;
   if(m.phase!=='done')return true;
   const op=m.op;
   if(op==='table'){
     s.menu=menu(s.round,s.menu,s.ev);s.mode='show';hide(s.limit);
     retort(ops.table.line,ops.table.id,ops.table.short);
     log('掀帅案','换酒后为 '+s.menu.join('、')+' 点');note('已换掉 3 杯酒');
     return true;
   }
   if(op==='listen'){
     const side=['左厢','右厢'][m.blade];
     s.heardBlade=m.hit;
     note(m.hit?'听对 · 本轮 −3':'听错 · 无效果');
     log(ops.listen.short,side+'有人拔刀，'+(m.hit?'辨认正确':'辨认错误'));
     retort(m.hit?'正是'+side+'！子龙这双耳朵，果然没听错。':'那是羽箭的声音。拔刀的在'+side+'！');
   }else if(op==='deer'){
     instant(op,-m.amount);
     const caption=m.carry==='stove'?'连炉端走':m.hot?'趁热送到':'半道凉了';
     note(caption+' · 醉意 −'+Math.abs(s.changes[0].delta));
     log(ops.deer.short,caption);
     if(s.trial?.type==='T')cue('card');
     else if(m.carry==='stove')retort('丞相叫你送肉，你连炉子也端来了？');
     else if(!m.hot)retort('丞相没嘱咐你，连炉子一块端走么？');
     else cue('card');
   }
   s.request=null;s.mode='plan';autoPick();return true;
 }
 function decide(value){
   if(s.mode==='mini')return playMini(value);
   const k=s.chosenIndex;s.changes=[];
   switch(s.mode){
     case 'cover':
       if(!['undo','ban'].includes(value))return false;
       if(value==='undo'){s.limit=k;reveal(k);retort('这就不奇怪了。孟德，把饭收回去吧。');log('收回盖碗','你锁定'+pos[k]+'杯')}
       else{s.banned=k;reveal(k);retort('饭都扣了，你倒舍得连酒也一并端走。');log('扣下盖碗','移除'+pos[k]+'杯')}
       s.chosenIndex=null;break;
     case 'edit':{
       const n=+value,was=s.cups[k];
       if(!Number.isInteger(n)||n<0||n>9||Math.abs(n-was)!==1)return false;
       s.beforeEdit=was;changeCup(k,n,'edit');note(pos[k]+'杯由'+was+'点改为'+n+'点。');break;
     }
     case 'readMore':
       if(value==='stop'){note('已停止翻杯。');break}
       if(!Number.isInteger(value)||!s.hand[value])return false;
       log('烧卷','弃掉「'+s.hand.splice(value,1)[0].short+'」');s.mode='aim';return true;
     case 'shoot':{
       const v=+value;if(!Number.isFinite(v)||v<0||v>100)return false;
       s.hit=s.shotHit=Math.abs(v-50)<=15;s.shot=v;
       if(s.hit){note('射中戟上小枝，关羽本轮多加3点醉意。');retort('好箭！奉先这回可以收兵了。')}
       else{note('未射中戟上小枝。');retort('辕门倒是射中了。戟呢？')}
       log('放箭',s.hit?'命中':'未命中');break;
     }
     default:return false;
   }
   undo=null;s.mode='plan';autoPick();return true;
 }
 function prepare(){
   if(s.mode!=='plan')return false;
   undo=null;note('');s.mode='take';return true;
 }
 function order(yes){
   if(s.mode!=='plan'||!bigRound())return false;
   s.order=!!yes;log('换大盏',yes?'已开启':'未开启');cue(yes?'accept':'refuse');return true;
 }
 function offer(){
   s.offered=s.lock?[]:s.hand.filter(x=>actionTiming(x.op)===timings()&&!fitCard(x.op)).map(x=>x.op);
   if(!s.offered.length){s.mode=s.his===null?'opponent':'chosen';return true}
   s.mode='offer';autoPick();
   if(s.his!==null)retort('关某请饮'+pos[s.his]+'杯。准还是不准？');
   return true;
 }
 function pass(){
   if(s.mode!=='offer')return false;
   log('保留反应牌',s.offered.map(op=>ops[op].short).join('、'));
   s.mode=s.his===null?'opponent':'chosen';s.offered=[];return true;
 }
 function take(i){
   if(s.mode!=='take'||!can(i))return false;
   s.mine=i;note('');
   if(s.denyActive){
     reveal(i);
     if(ids.some(j=>j!==i&&j!==s.forced&&j!==s.banned&&!s.denied.includes(j))){
       s.mode='reconsider';retort('这回总该信了吧？');return true;
     }
     retort(s.denied.length===2?'头两杯都不可能，这一杯呢？':'只剩这一杯了。');
     s.mode='opponent';return true;
   }
   cue('pick');
   return offer();
 }
 function activate(card){
   s.guest=card;pay(card);s.changes=[];
   const op=card.op;
   if(op==='deny'){
     reveal(s.mine);s.denyActive=true;s.mode='reconsider';
     retort('你选的可是'+s.cups[s.mine]+'点。');return true;
   }
   if(op==='bird'){
     s.bird=s.cups[s.his]>s.cups[s.mine]?[0,2]:[1,1];
     note(s.bird[0]?'双方各多加1点醉意。':'关羽多加2点醉意。');
     return offer();
   }
   s.mode='reply';reveal(s.his);
   if(op!=='veto')reveal(s.mine);
   return true;
 }
 function reconsider(no){
   if(s.mode!=='reconsider')return false;
   if(!no){s.mode='opponent';return true}
   s.denied.push(s.mine);log('否决',pos[s.mine]+'杯');s.mine=null;s.mode='take';
   retort(s.denied.length===1?'不可能？那便重选。':'绝对不可能？只给你剩一杯了。');return true;
 }
 function selectForGuan(pool){
   if(s.expert||s.challenge)return pool.slice().sort((a,b)=>s.cups[a]-s.cups[b])[0];
   if(s.trial)return pool[0];return pick(pool);
 }
 function opponent(){
   if(s.mode!=='opponent')return false;
   const rem=freePlaces().filter(j=>j!==s.mine);
   if(s.ev==='host'&&rem.length>1){s.mode='host';return true}
   const mirror=s.trial&&['last','couple','dance'].includes(s.ev);
   const choice=mirror?rem.find(k=>s.cups[k]===s.cups[s.mine]):s.trial&&s.ev==='poem'?rem.find(k=>s.cups[k]+s.cups[s.mine]===7):undefined;
   s.his=s.forced??choice??selectForGuan(rem);
   return afterGuan();
 }
 function afterGuan(){return offer()}
 function reply(choice){
   if(s.mode!=='reply')return false;
   const k=s.guest.op,second=3-s.mine-s.his;
   const valid=k==='fork'?['mine','his']:k==='veto'?['reject']:['swap'];
   if(choice!=='keep'&&!valid.includes(choice))return false;
   if(choice!=='keep'){
     if(k==='fork'){
       if(choice==='mine'&&s.limit!==null||choice==='his'&&s.forced!==null)return false;
       s.switched=choice==='his';s.banned=s[choice];s[choice]=second;
       log('叉出去',pos[s.banned]+'杯已移除，'+(s.switched?'关羽':'你')+'改喝'+pos[second]+'杯。');
       retort(s.switched?'叉出去便罢了，怎么还给关某换个大的？':'真会使唤人，连自己的酒也叉！');
     }else if(k==='veto'){
       s.his=second;s.switched=true;retort('竟然不许？！');log('驳回','关羽改喝'+pos[second]+'杯。');
     }else if(k==='joke'){
       [s.mine,s.his]=[s.his,s.mine];s.switched=true;retort('你跟关某开玩笑呢？');log('换杯','双方交换酒杯。');
     }
   }else log('维持原选','双方保留刚选的酒杯。');
   return offer();
 }
 function resolve(){
   if(s.mode!=='chosen')return false;
   if(s.mine===s.his||!ids.includes(s.mine)||!ids.includes(s.his)||[s.mine,s.his].includes(s.banned))throw Error('酒杯分配冲突');
   const r=settle(s,ops);s.report=r;s.oathHit=has('oath')&&((r.a>=5)===(s.oath==='烈'));
   ids.forEach(reveal);s.mode='result';note('');
   s.me+=r.gainA;s.guan+=r.gainB;
   s.over=s.me>=15?(s.guan>=18?'tie':'loss'):s.guan>=18?'win':'';
   s.prev=r.total[0]-r.total[1];s.lastPlayed=s.played.at(-1)||null;
   if(!s.over&&!s.challenge&&!s.trial)s.upcoming=deal(s.round+1,s.menu);
   for(const step of r.steps)log(step.source?.short||'首杯',step.caption+'　'+step.rows.map(z=>(z.side?'关羽':'你')+' '+z.from+' → '+z.to).join('，'));
   log('结算','你 '+s.me+'/15　关羽 '+s.guan+'/18');
   cue(r.a<r.b?'weak':r.a>r.b?'strong':'pair');
   if(r.supplement)cue(r.supplement);
   if(s.over)cue(s.over);
   else if(!r.supplement){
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
 function demo(t){
   const tag=t.op;
   if(['open','show','identical','seven','restart','reroll'].includes(tag)){
     if(tag==='reroll'){s.roll=0;s.menu=[1,4,7];s.cups=s.menu.slice()}
     cue(tag);return;
   }
   hide();if(tag==='shuffle')return;
   if(['peek','flag','card'].includes(tag)){
     s.guest=ops[{card:'deer',flag:'flag',peek:'letter'}[tag]];s.hand=[s.guest];
     use();if(tag==='card')decide({carry:'stove',ms:0});else aim(0);cue(tag);return;
   }
   if(['toast','accept','refuse'].includes(tag)){if(tag!=='toast')order(tag==='accept');cue(tag);return}
   const low=['boostMe','weak','guanHigh','win','round'].includes(tag);
   if(['loss','tie'].includes(tag))s.me=14;
   if(['win','tie'].includes(tag))s.guan=17;
   if(tag==='round'){s.me=0;s.guan=0}
   if(tag==='guanHigh')s.me=1;
   if(tag==='meHigh')s.guan=1;
   s.initial=[s.me,s.guan];s.forced=low?2:1;
   if(bigRound())order(true);
   aim(low?1:0);if(tag==='pick')return;
   opponent();resolve();cue(tag);
 }
 return {get s(){return s},newGame,renew,hide,use,aim,can,dragPlan,blocked,canCancel,cancel,guess,decide,prepare,order,opponent,reconsider,reply,resolve,next,pos,ops,bigRound,actionTiming,replyCard,exchange,pass,focus,has,fitCard};
};
if(typeof module!=='undefined')module.exports=banquet;
