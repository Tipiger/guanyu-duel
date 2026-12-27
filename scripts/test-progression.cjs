'use strict';
const assert=require('node:assert/strict');
const banquet=require('../酒局/engine.js'),archive=require('../酒局/存档.js'),levels=require('../酒局/酒量.js');
global.window={};require('../酒局/牌库.js');
const {items}=window.SGDATA,eq=assert.deepEqual,kits=require('../酒局/锦囊.js');
function advance(g){
 if(g.s.endless&&g.s.over==='win'){
   const ids=g.s.report.options;
   eq(new Set(ids).size,3);assert(!g.advance());assert(!g.choosePouch('SG017'));
   assert(g.choosePouch(ids.find(id=>['SG105','SG092'].includes(id))||ids[0]));
 }
 return g.advance();
}
const random=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function cache(){
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}
function reload(g,store=cache(),rng=()=>.99){
 const a=archive(items,store);a.save(g);assert(a.available);
 const b=archive(items,store),resumed=banquet(items,rng,{},b.unlocked);
 assert(resumed.restore(b.progress),'未能恢复 '+g.s.mode);
 eq(resumed.snapshot(),g.snapshot());eq(resumed.unlocked,g.unlocked);
 for(const x of [...resumed.s.hand,...resumed.s.played,resumed.s.guest,resumed.s.lastPlayed].filter(Boolean))eq(resumed.ops[x.op]===x,true);
 b.save(resumed);eq(b.board,a.board);eq(b.records,a.records);
 return resumed;
}
// 边界用例只设置本轮初始条件。出牌、分杯、扣分和换局均走正式引擎。
function arrange(g,{me=0,guan=0,event='big',cards=[],cups=[1,4,7]}={}){
 const s=g.s;
 if(s.mode==='exchange')assert(g.exchange(-1));
 assert.equal(s.mode,'show');
 Object.assign(s,{me,guan,initial:[me,guan],event:g.ops[event],ev:event,hand:cards.map(k=>g.ops[k]),guest:g.ops[cards[0]]||null,
   cups:[...cups],menu:[...cups]});
 assert(g.hide(0));return s;
}
function drink(g,at=0){
 assert(g.aim(at));
 if(g.s.mode==='offer')assert(g.pass());
 if(g.s.mode==='opponent')assert(g.opponent());
 if(g.s.mode==='offer')assert(g.pass());
 assert(g.resolve());assert(!g.resolve());return g.s.over;
}
function endless(){
 const g=banquet(items,()=>.99,{},true);
 assert(g.newGame(null,false,{endless:true}));return g;
}
// 直入无尽、击倒续局、落败、重新开局和中途离席都保留原有的普通通关记录。
for(const cleared of [false,true]){
 const db=cache();let g=banquet(items,()=>.99,{},cleared);
 const resume=()=>{g=reload(g,db);eq(g.unlocked,cleared)};
 assert(g.newGame(null,false,{endless:true}));
 eq([g.s.stage,g.s.meMax,g.s.guanMax,g.s.hand.length,g.s.score],[3,15,18,2,0]);resume();
 arrange(g,{guan:11,cards:['pain']});assert(g.use('pain'));resume();assert(g.cancel());
 eq(drink(g),'win');assert(!g.s.justUnlocked);resume();assert(advance(g));resume();
 eq([g.s.stage,g.s.knockouts],[4,1]);
 arrange(g,{me:g.s.meMax-1});eq(drink(g),'loss');resume();resume();
 eq(archive(items,db).board.map(row=>row.knockouts),[1]);
 assert(g.newGame(null,true,{endless:true}));resume();
 eq([g.s.stage,g.s.knockouts,g.s.score],[3,0,0]);
 g.newGame();resume();eq(g.s.stage,1);
 const saved=archive(items,db);
 eq(saved.records,{win:0,loss:0,tie:0,streak:0,best:0});eq(saved.board.length,1);
 for(let stage=1;stage<=2;stage++){
   arrange(g,{guan:g.s.guanMax-7});eq(drink(g),'win');
   eq(g.unlocked,cleared||stage===2);eq(!!g.s.justUnlocked,!cleared&&stage===2);
   g=reload(g,db);assert(advance(g));
 }
 assert(g.s.endless&&g.unlocked);
}
{
 const db=cache();let g=banquet(items,()=>.99);
 assert(!g.unlocked);
 const initial=g.newGame();eq([initial.stage,initial.meMax,initial.guanMax],[1,15,18]);
 assert(!g.advance());
 arrange(g,{me:14,guan:11});eq(drink(g),'tie');assert(advance(g));eq(g.s.stage,1);
 arrange(g,{guan:11});eq(drink(g),'win');g=reload(g,db);assert(!g.unlocked);
 assert(advance(g));eq([g.s.stage,g.s.me,g.s.guan,g.s.guanMax],[2,0,0,27]);
 arrange(g,{me:14,guan:20});eq(drink(g),'tie');assert(!g.unlocked);assert(advance(g));eq(g.s.stage,2);
 arrange(g,{guan:20});eq(drink(g),'win');assert(g.unlocked&&g.s.justUnlocked);g=reload(g,db);
 assert(advance(g));eq([g.s.stage,g.s.meMax,g.s.guanMax,g.s.hand.length,g.s.score],[3,15,18,2,0]);
 arrange(g,{me:9,guan:11,cards:['heart','pain','wine']});
 assert(g.use('heart'));eq([g.s.me,g.s.meMax],[6,14]);
 assert(g.use('pain'));g=reload(g,db);assert(g.canCancel());assert(g.cancel());eq([g.s.me,g.s.meMax],[6,14]);
 assert(g.use('pain'));assert(g.aim(2));eq([g.s.me,g.s.guanMax],[7,16]);
 eq(drink(g),'win');eq([g.s.knockouts,g.s.score,g.s.drunkSum],[1,levels.score(1,8),8]);
 g=reload(g,db);assert(advance(g));
 eq([g.s.stage,g.s.me,g.s.guan,g.s.meMax,g.s.guanMax,g.s.hand[0].op],[4,0,0,17,22,'wine']);
 assert(!g.advance());
 arrange(g,{me:1,guan:15,cards:['wine','zhao','flag']});
 assert(g.use('wine'));assert(g.use('zhao'));eq(g.s.meMax,18);
 eq(drink(g),'win');eq(g.s.drunkSum,9);
 const score=levels.score(2,9);eq(g.s.score,score);
 const debt=g.s.debt;assert(advance(g));eq(g.s.owedFromLast,debt);eq(g.s.hand[0].op,'flag');
 eq(g.s.guanMax,28);g=reload(g,db);
 arrange(g,{me:g.s.meMax-1,guan:21});eq(drink(g),'loss');eq(g.s.score,score);assert(!g.advance());
 g=reload(g,db);g=reload(g,db);
 const record=archive(items,db);eq(record.board.length,1);eq(record.board[0].score,score);eq(record.board[0].knockouts,2);
 g.newGame();assert(g.unlocked);eq(g.s.stage,1);
 for(let i=0;i<2;i++){arrange(g,{guan:g.s.guanMax-7});eq(drink(g),'win');assert(!g.s.justUnlocked);assert(advance(g))}
 eq([g.s.meMax,g.s.guanMax,g.s.score,g.s.knockouts],[15,18,0,0]);
 g=reload(g,db);eq(archive(items,db).board.length,1);
 const trial=banquet(items);trial.newGame(g.ops.pain);record.save(trial);assert(!trial.advance());eq(archive(items,db).progress.state.stage,3);
}
for(const [carry,ms,me,max] of [['pot',1799,5,20],['pot',1800,7,18],['stove',5000,5,20]]){
 let g=endless();arrange(g,{me:8,cards:['deer']});assert(g.use('deer'));g=reload(g);
 assert(g.decide({carry,ms}));eq([g.s.me,g.s.guanMax],[me,max]);assert(!g.cancel());
}
{
 let g=endless();
 arrange(g,{me:14,guan:11,event:'lastbreath'});eq(drink(g),'');eq([g.s.me,g.s.guan],[14,17]);
 g=reload(g);const next=g.s.upcoming;assert(g.next());assert.equal(g.s.drawn,next.guest);assert.equal(g.s.event,next.event);
 g=endless();arrange(g,{me:14,cards:['pain']});assert(!g.use('pain'));
 g=endless();arrange(g,{cards:['edit','oath','honey'],cups:[1,6,7]});
 assert(g.use('edit'));assert(g.aim(2));g=reload(g);assert(!g.decide(12));assert(g.decide(8));
 assert(g.use('honey'));assert(g.aim(1));eq(g.s.cups,[1,9,8]);
 assert(g.use('oath'));assert(g.guess('烈'));eq(drink(g,1),'');eq(g.s.me,7);
 g=endless();arrange(g,{cards:['sword','fire'],cups:[2,5,7]});
 assert(g.use('sword'));assert(g.aim(0));g=reload(g);assert(!g.canCancel());assert(g.aim(1));
 assert(g.use('fire'));assert(g.aim(2));drink(g);eq([g.s.me,g.s.guan],[1,16]);
 g=endless();arrange(g,{cards:['listen']});assert(g.use('listen'));assert(g.decide('start'));
 g=reload(g);assert(!g.cancel());const side=g.s.mini.blade;assert(g.decide('again'));eq(g.s.mini.blade,side);
 assert(g.decide(side));drink(g,1);eq(g.s.me,1);
}
{
 const g=endless(),db=cache(),book=archive(items,db);
 for(let n=0;n<24;n++){
   g.newGame(null,false,{endless:true});
   for(let i=0;i<n%4;i++){
     arrange(g,{me:n%14,guan:g.s.guanMax-7});eq(drink(g),'win');book.save(g);assert(advance(g));
   }
   arrange(g,{me:g.s.meMax-1});eq(drink(g),'loss');book.save(g);book.save(g);
 }
 const rows=archive(items,db).board;
 eq(rows.length,10);assert(rows.every((r,i)=>!i||rows[i-1].score>=r.score));
 for(let n=0;n<500;n++){
   assert(levels.score(n,1000000000)<levels.score(n+1,0));
   assert(levels.score(n,7)<levels.score(n,14));
 }
 const failed=archive(items,{getItem(){throw Error('deny')},setItem(){throw Error('full')}});
 failed.save(g);assert(!failed.available);
 const bad=cache();bad.setItem(book.key,'{');assert(!banquet(items).restore(archive(items,bad).progress));
 const fresh=banquet(items);
 assert(fresh.restore(archive(items,db).progress));assert(fresh.s.endless&&!fresh.unlocked);
 const legacy=archive(items,cache(),{win:3,tie:2,streak:1,best:2});
 eq(legacy.records,{win:3,tie:2,loss:0,streak:1,best:2});assert(!legacy.unlocked);
 for(const broken of [{endless:false},{stage:2},{info:[null,null,null]},{menu:'147'},{cups:'123'},{say:null},{report:{steps:[]}}]){
   const doc=JSON.parse(db.getItem(book.key));Object.assign(doc.progress.state,broken);
   bad.setItem(book.key,JSON.stringify(doc));
   const saved=archive(items,bad);
   assert(saved.unlocked);eq(saved.board,rows);
   assert(!banquet(items,()=>.5,{},true).restore(saved.progress));
 }
}
{
 let g=endless();
 const s=arrange(g,{guan:11,cards:['pain','wine','heart']});
 eq(drink(g),'win');g=reload(g);assert(advance(g));
 eq(g.s.mode,'exchange');eq(g.s.hand,s.hand);
 g=reload(g);assert(g.exchange(-1));eq(g.s.hand,s.hand);
 eq(g.s.meMax,s.meMax+3);eq(g.s.guanMax,24);
}
console.log('普通胜负与重打、无尽直入与通关记录隔离、上限取舍、延后还债、反复读档、榜单、同醉及分数优先级通过。');
{
 const rng=random(1227),g=banquet(items,rng,{},true);
 const result=[];
 for(const stage of [1,2,3,4,5,6,7,8]){
   const s=g.newGame(null,false,{endless:stage>=3});
   s.level=levels.level(stage);s.ev='big';s.round=3;
   const wine=[];
   for(let i=0;i<5000;i++){s.roll=1;assert(g.renew());wine.push(...s.menu)}
   wine.sort((a,b)=>a-b);
   const avg=wine.reduce((a,b)=>a+b,0)/wine.length;
   const row={stage,base:levels.guanBase(stage),min:wine[0],median:wine[wine.length/2],max:wine.at(-1),mean:+avg.toFixed(2),
     variance:+(wine.reduce((sum,v)=>sum+(v-avg)**2,0)/wine.length).toFixed(2)};
   eq(row.min,1);eq(row.max,s.level.top);
   if(stage>=3){eq(row.base,18+6*(stage-3));eq(row.max,7+stage-3)}
   if(stage>3)for(const field of ['base','max','mean','variance'])assert(row[field]>result.at(-1)[field],field);
   result.push(row);
 }
 console.table(result);
}
// 随机走所有可用动作。每局随机时机序列化并重新建引擎，逐笔核对加减和留牌。
function simulate(count){
 const rng=random(823753),pick=a=>{assert(a.length);return a[Math.floor(rng()*a.length)]};
 const pool=levels.pools(items);
 eq([pool.normal.cards.length,pool.normal.events.length,pool.full.cards.length,pool.full.events.length],[22,12,44,24]);
 for(const k of ['cards','events'])eq(pool.normal[k],pool.full[k].slice(0,pool.full[k].length/2));
 const seen=[new Set(),new Set()],used=new Set(),modes=new Set();
 let moves=0,rounds=0,reloads=0,wins=0;
 for(let i=0;i<count;i++){
   const cleared=i%4>=2,direct=i%2===1;
   let g=banquet(items,rng,{},cleared),s=g.newGame(null,false,{endless:direct});
   const choices=()=>[0,1,2].filter(g.can);
   const use=(f,...args)=>assert(g[f](...args),[s.stage,s.round,s.mode,f,args].join('/'));
   for(let t=0;t<1000;t++){
     if(t===999)throw Error('未能正常退出 '+s.mode);
     s=g.s;moves++;modes.add(s.mode);
     if(direct)eq(g.unlocked,cleared);
     assert(s.hand.length<=kits.limit(s)&&new Set(s.hand).size===s.hand.length);
     assert(s.cups.every(x=>Number.isInteger(x)&&x>=0&&x<=s.level.spirit));
     eq([...s.cups].sort((a,b)=>a-b),s.menu);
     for(const x of [s.event,s.drawn,...s.hand,...s.played,s.pending,s.upcoming?.event,s.upcoming?.guest].filter(Boolean)){
       if(!s.endless)assert(!pool.exclusive.has(x.op),x.op);
       seen[Number(s.endless)].add(x.op);
     }
     if(i<150&&rng()<.4){
       g=reload(g,cache(),rng);s=g.s;reloads++;
     }
     if(g.canPouch()&&rng()<.5){use('usePouch');continue}
     switch(s.mode){
       case 'exchange':use('exchange',pick([-1,...s.hand.keys()]));break;
       case 'show':if(s.roll&&rng()<.2)use('renew');else use('hide',pick([0,1,2]));break;
       case 'plan':case 'offer':{
         const cards=s.hand.filter(x=>!g.blocked(x.op));
         if(cards.length&&rng()<.75){
           const c=pick(cards),hand=[...s.hand];use('use',c.op);used.add(c.op);
           if(g.canCancel()&&rng()<.13){use('cancel');eq(s.hand,hand)}
         }else if(s.mode==='offer')use('pass');
         else{if(g.bigRound()&&rng()<.55)use('order',true);use('aim',pick(choices()))}
         break;
       }
       case 'aim':case 'take':case 'host':use('aim',pick(choices()));break;
       case 'guess':use('guess',s.request==='oath'?pick(['淡','烈']):pick(s.menu));break;
       case 'edit':use('decide',pick(levels.edits(s,s.cups[s.chosenIndex])));break;
       case 'cover':use('decide',pick(['undo','ban']));break;
       case 'mini':{
         const m=s.mini;
         use('decide',m.op==='table'?'flip':m.op==='deer'?{carry:pick(['pot','stove']),ms:rng()*4000}:m.phase==='ready'?'start':pick([0,1]));
         break;
       }
       case 'shoot':use('decide',rng()*100);break;
       case 'readMore':use('decide',rng()>.5?'stop':0);break;
       case 'reconsider':use('reconsider',rng()<.6);break;
       case 'opponent':use('opponent');break;
       case 'reply':use('reply',pick(['keep',...(s.guest.op==='fork'?choices().map(k=>k===s.mine?'mine':'his'):s.guest.op==='veto'?['reject']:['swap'])]));break;
       case 'chosen':{
         use('resolve');assert(!g.resolve());rounds++;
         const current=[...s.initial];
         for(const z of [...s.immediate,...s.report.steps.flatMap(x=>x.rows)]){
           eq(z.from,current[z.side]);eq(z.to,z.from+z.delta);assert(z.to>=0);current[z.side]=z.to;
         }
         eq(current,[s.me,s.guan]);eq(s.report.total,current.map((n,j)=>n-s.initial[j]));
         eq(s.over,s.me>=s.meMax?s.guan>=s.guanMax&&!s.endless?'tie':'loss':s.guan>=s.guanMax?'win':'');
         break;
       }
       case 'result':{
         const hand=[...s.hand];
         if(s.over){
           if(s.over==='loss'||s.over==='tie')break;
           if(s.endless){
             assert(!g.advance());eq(new Set(s.report.options).size,3);
             use('choosePouch',pick(s.report.options));
           }
           use('advance');
           if(s.endless){
             wins++;assert(hand.every(x=>g.s.hand.includes(x)||g.s.pending===x));
             eq(g.s.pouch.id,s.report.choice);eq(levels.permanentMe(g.s),levels.nextMe(s));eq(g.s.guanMax,levels.nextMax(s));
             eq([g.s.me,g.s.guan,g.s.score],[0,0,s.score]);
           }
         }else{
           const up=s.upcoming;use('next');assert(hand.every(x=>g.s.hand.includes(x)));
           assert.equal(s.event,up.event);assert.equal(s.drawn,up.guest);
         }
         break;
       }
       default:throw Error('未覆盖的状态 '+s.mode);
     }
     if(['loss','tie'].includes(s.over))break;
   }
 }
 console.log({count,rounds,moves,reloads,wins,modes:modes.size,normal:seen[0].size,endless:seen[1].size,used:used.size});
 if(count>=10000){eq(seen[0].size,34);eq(seen[1].size,68);eq(used.size,44)}
}
simulate(+process.argv[2]||10000);
