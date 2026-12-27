'use strict';
// 固定杯面与留牌，分杯、出牌、回合推进、读档和胜负判定全部使用线上引擎。
const assert=require('node:assert/strict'),eq=assert.deepEqual;
const banquet=require('../酒局/engine.js'),archive=require('../酒局/存档.js');
const kits=require('../酒局/锦囊.js'),levels=require('../酒局/酒量.js');
global.window={};require('../酒局/牌库.js');const {items}=window.SGDATA;
const rng=()=>.99;
const fresh=()=>banquet(items,rng);
function save(g){
 let raw;
 archive(items,{getItem:()=>null,setItem:(k,v)=>raw=v}).save(g);
 return raw;
}
function load(raw){
 const db=archive(items,{getItem:()=>raw}),g=banquet(items,rng,{},db.unlocked);
 assert(g.restore(db.progress));return g;
}
function reload(g){
 const copy=load(save(g));eq(copy.snapshot(),g.snapshot());return copy;
}
function board(g,{cards=[],cups=[1,4,7],ev='big',me=0,guan=0,cover=true}={}){
 const s=g.s;
 while(s.mode==='exchange')assert(g.exchange(-1));
 eq(s.mode,'show');
 const hand=cards.map(k=>g.ops[k]);
 Object.assign(s,{me,guan,initial:[me,guan],event:g.ops[ev],ev,hand,guest:hand[0]||null,menu:cups.slice(),cups:cups.slice()});
 if(cover)assert(g.hide(0));
 return s;
}
function drink(g,i=0){
 const s=g.s;assert(g.aim(i));
 if(s.mode==='offer')assert(g.pass());
 if(s.mode==='opponent')assert(g.opponent());
 if(s.mode==='offer')assert(g.pass());
 assert(g.resolve());assert(!g.resolve());
 const values=s.initial.slice();
 for(const z of [...s.immediate,...s.report.steps.flatMap(x=>x.rows)]){
   eq(z.from,values[z.side]);eq(z.to,z.from+z.delta);assert(z.to>=0);values[z.side]=z.to;
 }
 eq(values,[s.me,s.guan]);return s.report;
}
function win(cards=[]){
 const g=fresh();g.newGame(null,false,{endless:true});
 eq([g.s.meMax,g.s.guanMax,g.s.hand.length,g.s.level.top],[15,18,2,7]);
 board(g,{cards,guan:11});drink(g);eq(g.s.over,'win');return g;
}
function select(g,id){
 // 用测试指定的同类锦囊替换该类随机结果，仍须选中方可进下一席。
 const r=g.s.report;
 r.options=r.options.map(k=>kits.byId[k].group===kits.byId[id].group?id:k);
 assert(!g.advance());assert(!g.choosePouch('SG017'));assert(g.choosePouch(id));
 g=reload(g);assert(g.advance());eq(g.s.pouch.id,id);
 return reload(g);
}
function seat(id,cards){return select(win(cards),id)}
function run(){
 eq(kits.list.length,17);
 eq(kits.list.map(x=>x.id).sort(),['SG024','SG027','SG041','SG045','SG047','SG050','SG055','SG070','SG075','SG085','SG089','SG092','SG105','SG106','SG122','SG133','SG152']);
 assert(kits.list.every(x=>items.some(i=>i.id===x.id&&i.type==='T')));
 eq(items.filter(x=>x.type==='C'&&kits.longName(x)).length,18);
 let seed=942,previous,seen=new Set();
 for(let i=0;i<3000;i++){
   const picks=kits.draw(()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),previous);
   eq(new Set(picks.map(id=>kits.byId[id].group)).size,3);assert(!picks.includes(previous));
   picks.forEach(id=>seen.add(id));previous=picks[0];
 }
 eq(seen.size,17);
 for(const {id} of kits.list){
   const g=seat(id);
   eq(g.s.meMax,id==='SG152'?23:18);eq(g.s.guanMax,24);eq(g.s.level.top,8);
   eq(g.s.hand.length,['SG050','SG024'].includes(id)?2:1);
   board(g,{guan:17});const r=drink(g);eq(g.s.over,'win');
   assert(!r.options.includes(id));assert(!g.advance());assert(g.choosePouch(r.options[0]));
   assert(g.choosePouch(r.options.find(k=>kits.byId[k].group===2)));
   const h=reload(g);assert(h.advance());assert(!h.advance());
   eq([h.s.stage,h.s.meMax,h.s.guanMax,h.s.level.top,h.s.debt,h.s.me,h.s.guan],[5,21,30,9,0,0,0]);
 }
 {
   let g=seat('SG152');
   board(g,{me:6,guan:17,cards:['heart','pain']});
   assert(g.use('heart'));assert(g.use('pain'));assert(g.aim(2));drink(g);
   eq([g.s.meMax,levels.permanentMe(g.s),g.s.guanMax],[22,17,22]);
   g=select(g,'SG070');eq([g.s.meMax,g.s.guanMax],[20,28]);
   g=seat('SG152');board(g,{cards:['heart'],me:2});g.s.meMax=g.s.pouch.bonus+1;
   eq(g.blocked('heart'),'酒量不足以消愁');assert(!g.use('heart'));eq(levels.permanentMe(reload(g).s),1);
 }
 {
   let g=seat('SG024',['pain','wine','heart']);
   eq([g.s.hand.length,g.s.mode],[4,'exchange']);assert(g.exchange(3));eq(g.s.mode,'show');
   const old=g.s.hand.map(x=>x.op);board(g,{guan:17,cards:old});drink(g);
   g=select(g,'SG050');assert(g.s.trimming);eq(g.s.pending.op,old[3]);
   assert(g.exchange(0));eq(g.s.hand[0].op,old[3]);assert(!g.s.trimming);eq(g.s.mode,'exchange');
   g=reload(g);assert(g.exchange(-1));assert(g.exchange(1));eq(g.s.mode,'show');
   eq(g.s.hand.length,3);assert(g.s.hand.includes(g.ops.zhao));
 }
 {
   let g=seat('SG050');assert(g.s.hand.includes(g.ops.zhao));
   board(g,{cards:['zhao']});assert(g.use('zhao'));drink(g,1);
   eq([g.s.me,g.s.debt,g.s.pouch.guard],[1,0,true]);assert(g.next());g=reload(g);
   board(g);eq(drink(g,1).gainA,1);assert(g.next());board(g);eq(drink(g,1).gainA,4);
 }
 {
   let g=seat('SG122');board(g);drink(g);eq(g.s.pouch.delivery,2);assert(g.next());g=reload(g);
   board(g,{ev:'lastbreath',cards:['cover']});assert(g.use('cover'));assert(g.aim(1));assert(g.decide('ban'));
   eq(drink(g).gainB,9);eq(g.s.pouch.delivery,0);assert(g.next());board(g);assert(g.order(true));drink(g);
   eq(g.s.pouch.delivery,0);
 }
 {
   let g=seat('SG045');
   for(const i of [0,0,1,2,2,1,0]){
     board(g);const r=drink(g,i);
     if(!g.s.pouch.mask)eq([r.gainA,r.gainB],[0,r.a+r.b]);
     else eq(r.gainA,r.a);
     assert(g.next());g=reload(g);
   }
   eq(g.s.pouch.mask,0);
 }
 {
   let g=seat('SG133');board(g,{cards:['seal','fire']});
   assert(g.use('seal'));assert(g.cancel());assert(g.use('fire'));assert(g.aim(2));drink(g);
   assert(!g.s.pouch.used);assert(g.next());
   board(g,{cards:['seal','duck','sword']});assert(g.use('seal'));assert(g.aim(0));drink(g);
   eq(g.s.upcoming.returned,g.ops.seal);g=reload(g);assert(g.next());
   assert(g.s.hand.includes(g.ops.seal));eq(g.s.mode,'exchange');assert(g.s.pending!==g.ops.seal);assert(g.exchange(-1));
   board(g,{cards:['seal']});assert(g.use('seal'));assert(g.aim(0));drink(g);eq(g.s.upcoming.returned,null);
 }
 {
   const g=seat('SG075');board(g);eq(drink(g).gainB,7);assert(g.next());board(g);eq(drink(g,1).gainB,14);
   assert(g.next());board(g);eq(drink(g,2).gainB,4);
 }
 {
   let g=seat('SG092');board(g,{cards:['fire']});assert(!g.canPouch());
   assert(g.use('fire'));assert(g.cancel());assert(!g.s.pouch.jade);
   assert(g.use('fire'));assert(g.aim(2));assert(g.usePouch());g=reload(g);assert(g.cancel());assert(g.canPouch());
   assert(g.usePouch());assert(g.aim(2));eq(g.s.request,null);eq(g.s.played.length,1);eq(drink(g).gainB,14);
   assert(g.next());board(g);assert(!g.canPouch());
   g=seat('SG092');board(g,{cards:['book','fire']});assert(g.use('book'));assert(g.aim(1));assert(g.decide(0));assert(g.aim(2));assert(g.canPouch());
 }
 {
   const g=seat('SG085');board(g);eq(drink(g,2).gainA,3);assert(g.next());
   board(g,{cards:['fire']});assert(g.use('fire'));assert(g.aim(2));eq(drink(g,1).gainA,4);
 }
 {
   let g=seat('SG089');board(g,{me:17});eq(drink(g,2).gainA,0);eq(g.s.over,'');assert(g.s.pouch.used);
   g=reload(g);assert(g.next());board(g,{me:17});drink(g);eq(g.s.over,'loss');
   g=seat('SG089');board(g,{me:17,guan:17});drink(g);eq(g.s.over,'loss');eq(g.s.knockouts,1);assert(!g.s.report.options);
   g=seat('SG089');board(g,{me:17,ev:'lastbreath'});drink(g);assert(!g.s.pouch.used);
 }
 {
   let g=seat('SG055',['pain','wine','heart']);eq(g.s.mode,'exchange');
   const card=g.s.pending;assert(g.usePouch());assert(g.s.pending!==card);assert(!g.usePouch());assert(g.exchange(1));
   g=reload(g);assert(!g.canPouch());assert(g.renew());assert(!g.canPouch());board(g);drink(g);assert(g.next());
   const first=g.s.drawn;assert(g.usePouch());assert(!g.s.hand.includes(first));assert(!g.usePouch());
 }
 {
   let g=seat('SG105');for(const ev of ['pioneer','paper','big']){
     board(g,{ev,cover:false});
     if(ev!=='big'){
       assert(g.usePouch());assert(!g.usePouch());g=reload(g);eq(g.s.ev,'plain');
     }else assert(!g.canPouch());
     assert(g.hide());eq(g.s.mode,'plan');eq(g.s.limit,null);drink(g);assert(g.next());
   }
 }
 {
   const g=seat('SG027');board(g);drink(g,0);assert(g.next());board(g);eq(drink(g,2).gainB,8);
   assert(g.next());board(g);eq(drink(g,0).gainB,8);
 }
 {
   const g=seat('SG070');board(g,{ev:'lastbreath',cards:['swap','eat']});eq(kits.status(g.s),'中杯小于右杯');
   assert(g.use('swap'));eq(kits.status(g.s),'中杯大于右杯');assert(g.use('eat'));assert(g.aim(2));
   eq(kits.status(g.s),'左杯大于中杯');
 }
 {
   let g=seat('SG047');board(g,{cards:['seal','sword','bird']});
   assert(g.use('seal'));assert(g.aim(0));assert(g.use('sword'));assert(g.aim(0));assert(g.aim(1));
   assert(g.aim(0));assert(g.opponent());assert(g.use('bird'));assert(g.resolve());eq(g.s.pouch.count,3);
   assert(g.next());g=reload(g);board(g,{cards:['seal']});assert(g.use('seal'));assert(g.cancel());
   assert(g.use('seal'));assert(g.aim(0));eq(kits.status(g.s),'逆贼！ 4 / 4');
   eq(drink(g).gainB,14);eq(g.s.pouch.count,0);eq(kits.status(g.s),'逆贼！ 4 / 4');
   assert(g.next());eq(kits.status(g.s),'0 / 4');
 }
 {
   const g=seat('SG041');board(g);eq(drink(g,2).gainA,3);assert(g.next());
   board(g,{cards:['letter']});assert(g.use('letter'));assert(g.aim(2));eq(drink(g,2).gainA,7);
 }
 {
   const g=seat('SG106');board(g,{cards:['flag']});assert(g.use('flag'));assert(g.aim(1));drink(g);eq(g.s.pouch.left,2);
   assert(g.next());board(g,{cards:['swap']});assert(g.use('swap'));eq(drink(g,1).g,0);eq(g.s.pouch.left,1);
   assert(g.next());board(g,{cards:['sick','swap']});assert(g.use('swap'));assert(g.use('sick'));eq(g.s.forced,0);eq(g.s.pouch.left,0);
   drink(g,1);assert(g.next());board(g,{cards:['swap']});assert(g.use('swap'));eq(drink(g,1).g,2);
 }
 {
   const raw=JSON.parse(save(win()));const v=raw.progress.state;
   delete v.pouch;delete v.drawQueue;delete v.report.options;delete v.report.choice;
   Object.assign(v,{meMax:18,guanMax:41,guan:41,level:levels.level(3,true)});
   const g=reload(load(JSON.stringify(raw)));eq(g.s.meMax,18);eq(g.s.level.top,11);
   eq(g.s.report.options.length,3);assert(g.choosePouch('SG105'));assert(g.advance());
   eq([g.s.meMax,g.s.guanMax,g.s.level.top],[21,47,8]);
   const bad=JSON.parse(save(win()));bad.progress.state.report.options=['SG017','SG017','SG017'];
   assert(!fresh().restore(archive(items,{getItem:()=>JSON.stringify(bad)}).progress));
 }
 console.log('17 个席间锦囊、随机分组、临时与永久上限、满手换局、退牌、计数、取消操作、旧版胜局续档和同醉判负全部通过。');
}
module.exports={save,load,win,seat,select,drink,board};
if(require.main===module)run();
