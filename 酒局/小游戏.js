'use strict';
// 题面只涉及原场面里的动作。真人画面静置，移动的对象仅为酒桌、器物与兵器。
// 仅登记能对应剧中具体动作的现有牌。射戟沿用引擎中的落点判定。
const tableGames=(()=>{
 const games={deer:'连炉端走',listen:'听声辨刃',table:'掀帅案',middle:'射中戟枝'};
 const coolMs=1800;
 const create=op=>({op,phase:'ready'});
 // 计时只统计拿起锅到送达的输入间隔，动画倍速不影响判定。
 function step(m,value,random){
   if(!m||m.phase==='done')return null;
   const done={...m,phase:'done'};
   if(m.op==='table')return value==='flip'?done:null;
   if(m.op==='deer'){
     if(!value||!['pot','stove'].includes(value.carry)||!Number.isFinite(value.ms)||value.ms<0)return null;
     const hot=value.carry==='stove'||value.ms<coolMs;
     return {...done,hot,carry:value.carry,amount:hot?3:1};
   }
   if(m.op==='listen'){
     if(m.phase==='ready')return value==='start'?{...m,phase:'hear',blade:random()<.5?0:1}:null;
     if(value==='again')return {...m};
     if(value!==0&&value!==1)return null;
     return {...done,chosen:value,hit:m.blade===value};
   }
   return null;
 }
 return {games,create,step,coolMs};
})();
if(typeof module!=='undefined')module.exports=tableGames;
