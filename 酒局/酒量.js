'use strict';
// 第 1、2 局为普通，第 3 局起为无尽。杯内点数、牌面和结算共用这张数表。
const duelLevels=(()=>{
 const baseMe=15,endlessMe=18;
 // 在极深局保留安全整数的运算余量，避免溢出导致结算或存档失效。
 const factor=n=>Math.min(1e12,1.5**Math.max(0,n));
 const guanBase=stage=>Math.round(18*factor(stage-1));
 function level(stage){
   const scale=factor(stage-2),points=n=>Math.round(n*scale);
   return {one:points(1),two:points(2),three:points(3),five:points(5),six:points(6),top:points(7),spirit:points(9)};
 }
 function nextMax(s){
   // 只叠加曲线差额。鹿肉和苦肉计改变的上限不会在清杯时被抹掉。
   return s.guanMax+guanBase(s.stage+1)-guanBase(s.stage);
 }
 function pools(items){
   const group=type=>items.filter(x=>x.type===type).sort((a,b)=>a.rank-b.rank);
   const full={cards:group('C'),events:group('E')};
   const half=rows=>rows.slice(0,Math.ceil(rows.length/2));
   const normal={cards:half(full.cards),events:half(full.events)};
   const exclusive=new Set([...full.cards,...full.events].filter(x=>!normal.cards.includes(x)&&!normal.events.includes(x)).map(x=>x.op));
   return {normal,full,exclusive};
 }
 // 每次击倒锁定一千分。所有险胜加分之和严格小于一千分。
 function score(wins,sum){
   return 1000*wins+Math.floor(1000*sum/(sum+40));
 }
 function edits(s,n){
   return [Math.max(0,n-s.level.one),Math.min(s.level.spirit,n+s.level.one)].filter(v=>v!==n);
 }
 const capacity=new Set(['heart','deer','pain','wine']);
 function text(s,x){
   if(!s.endless)return x.play;
   const {one:a,two:b,three:c,five:f,six:h,top:t,spirit:w}=s.level;
   switch(x.op){
     case 'heart':return '借酒浇愁，醉意立即减'+c+'点，你的上限永久减'+a+'点。';
     case 'deer':return '热送你减'+c+'点，关羽上限永久加'+b+'点。凉送只减'+a+'点，不补关羽。';
     case 'pain':return '你立即加'+a+'点，指定关羽喝1杯，他的上限永久减'+b+'点。';
     case 'wine':return '以酒练量。双方各加'+b+'点醉意，你的上限永久加'+a+'点。';
     case 'sword':return '依次斩2杯，各少加'+a+'点醉意。未斩的杯多加'+b+'点。';
     case 'sour':return '首杯为1至'+b+'点时，改为减少该杯点数的醉意。';
     case 'assist':return '每打出1张其他牌，你少加'+a+'点醉意，最多少加'+3*a+'点。';
     case 'bird':return '双方选杯后，关羽点数更高则他多加'+b+'点。否则双方各多加'+a+'点。';
     case 'wind':return '酒杯向右移1格。右杯移至左侧，多加'+b+'点醉意。';
     case 'love':return '移除1杯。若为最高点，关羽本轮多加'+b+'点醉意。';
     case 'calm':return '本轮你少加'+c+'点醉意。结束出牌，不能使用反应牌。';
     case 'sleep':return '你立即减'+b+'点醉意，锁定中杯给自己。结束出牌，不能回应。';
     case 'create':return '选主公杯，少加'+b+'点醉意。其他杯各多加'+a+'点。';
     case 'bug':return '首杯同为奇数或同为偶数时，关羽替你承担最多'+b+'点醉意增量。';
     case 'edit':return '翻开1杯，点数加或减'+a+'，最低0点，最高'+w+'点。';
     case 'mild':return '若本轮只打出这1张牌，你少加'+b+'点醉意。';
     case 'zhao':return '本轮你少加'+c+'点醉意。下轮你多加'+b+'点醉意。';
     case 'oath':return '声明首杯是否达到'+f+'点，随即选杯。猜中少加'+b+'点，猜错多加'+b+'点。';
     case 'listen':return '辨认哪一侧有人拔刀。选对少加'+c+'点醉意，选错无效果。';
     case 'duck':return '翻开1杯，将点数改为'+(t+1)+'减原点数，最低0点。';
     case 'honey':return '指定1杯。50%变为0点蜜水，50%变为'+w+'点烈酒。';
     case 'far':return '首杯相邻，你少加'+b+'点醉意。隔着1杯，关羽多加'+c+'点。';
     case 'bare':return '首杯点数较低时，你把本轮醉意增量全转给关羽。否则你多加'+c+'点。';
     case 'middle':return '箭头进入红区时放箭。射中戟枝，关羽多加'+c+'点醉意。';
     case 'swap':return '暗中交换左右两杯。移至左侧的酒少加'+a+'点醉意。';
     case 'dragon':return '打乱后翻开最高点的1杯并标龙。喝这杯多加'+a+'点醉意。';
     case 'ha':return '你每打出1张牌，关羽多加'+a+'点醉意。';
     case 'pride':return '上轮少喝的一方多加'+b+'点，另一方少加'+b+'点。';
     case 'couple':return '首杯点差不超过'+a+'，双方各少加'+b+'点。否则较高者多加'+b+'点。';
     case 'sea':return '左杯多加'+b+'点醉意，右杯少加'+b+'点。';
     case 'two':return '首杯较低者少加'+a+'点醉意，较高者多加'+a+'点。同点不变。';
     case 'shark':return '3杯中有2杯同点。喝到同点酒，多加'+b+'点醉意。';
     case 'water':return '1点酒按'+(1+b)+'点醉意结算，'+t+'点酒按'+(t-b)+'点结算。其他杯不变。';
     case 'doctor':return '首杯不超过'+b+'点，改为减少'+c+'点醉意。超过则额外增加'+c+'点。';
     case 'pioneer':return '打乱前锁定你要喝的位置。喝该杯少加'+a+'点醉意。';
     case 'half':return '首杯点差至少'+c+'，高者醉意增量减半，向上取整。否则双方各多加'+b+'点。';
     case 'poem':return '首杯合计7点，你少加'+b+'点，关羽多加'+b+'点。否则你多加'+b+'点。';
     case 'judge':return '点数较低者多加'+c+'点醉意。同点时双方各多加'+a+'点。';
     case 'son':return '关羽首杯点数较低时，补喝剩余杯，补喝少加'+b+'点醉意。';
     case 'alone':return '只有1杯'+h+'点酒。喝它少加'+b+'点，喝其他酒多加'+b+'点。';
     case 'box':return '结算时你没有手牌，少加'+b+'点醉意。还有手牌则多加'+a+'点。';
     case 'host':return '你替关羽选杯。点数高者多加'+c+'点，低者少加'+c+'点。同点不变。';
     case 'split':return '首杯高者补喝剩余杯，低者少加'+b+'点醉意。同点不补喝。';
     default:return x.play;
   }
 }
 return {baseMe,endlessMe,guanBase,level,nextMax,pools,score,edits,capacity,text};
})();
if(typeof module!=='undefined')module.exports=duelLevels;
