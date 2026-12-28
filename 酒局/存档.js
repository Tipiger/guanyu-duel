'use strict';
// 一次写入进度、解锁和榜单，避免关页恰好落在计分与存档之间。
// 牌以 ID 存储，读取时恢复到牌库中的同一对象，保留去重、取回、撤销出牌等判断。
function duelArchive(items,storage,oldStats={}){
 const levels=typeof module!=='undefined'&&module.exports?require('./酒量.js'):duelLevels;
 const key='duel.v5.campaign',byId=new Map(items.map(x=>[x.id,x]));
 const nat=n=>Number.isSafeInteger(n)&&n>=0;
 const fields=['win','loss','tie','streak','best'];
 const unpack=(k,v)=>v?.$card?byId.get(v.$card)||null:v;
 const pack=(k,v)=>v?.id&&byId.get(v.id)===v?{$card:v.id}:v;
 const compare=(a,b)=>b.score-a.score||b.drunkSum-a.drunkSum||b.at-a.at;
 const validRow=r=>r&&nat(r.at)&&nat(r.knockouts)&&nat(r.drunkSum)&&r.score===levels.score(r.knockouts,r.drunkSum);
 let saved={},available=true;
 try{
   storage??=window.localStorage;
   const raw=storage.getItem(key);
   if(raw)saved=JSON.parse(raw,unpack)||{};
 }catch{available=false}
 const records=Object.fromEntries(fields.map(k=>[k,nat(saved.stats?.[k])?saved.stats[k]:nat(oldStats?.[k])?oldStats[k]:0]));
 const board=Array.isArray(saved.board)?saved.board.filter(validRow).sort(compare).slice(0,10):[];
 const unlocked=saved.unlocked===true;
 function save(game){
   const progress=game.snapshot();
   if(!progress)return;
   const s=game.s,r=s.report;
   if(!s.tutorial&&s.over&&r&&!r.recorded){
     r.recorded=true;
     if(!s.endless){
       records[s.over]++;
       records.streak=s.over==='win'?records.streak+1:0;
       records.best=Math.max(records.best,records.streak);
     }else if(s.over==='loss'){
       const row={knockouts:s.knockouts,drunkSum:s.drunkSum,score:s.score,at:Date.now()};
       board.push(row);board.sort(compare);board.splice(10);
       r.rank=board.indexOf(row)+1;r.finishedAt=row.at;
     }
   }
   try{
     storage.setItem(key,JSON.stringify({unlocked:game.unlocked,stats:records,board,progress},pack));
     available=true;
   }catch{available=false}
 }
 return {key,unlocked,progress:saved.progress,records,board,save,get available(){return available}};
}
if(typeof module!=='undefined')module.exports=duelArchive;
