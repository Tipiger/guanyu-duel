'use strict';
// 锦囊引用原梗的 SG 编号。它们不是手牌，不参与手牌去重、抽牌权重或出牌次数。
const duelPouches=(()=>{
 const groups=['奇招','应变','谋局'];
 const rows=[
   ['SG050','尤其是那个赵云','赵','入席送「只借常山赵子龙」。本轮子龙挡酒，下轮赵云再挡一次，免还。'],
   ['SG122','周仓2G','迟','留在桌上的那杯，下轮送给关羽。按杯面的一半加醉意，向上取整。'],
   ['SG045','三姓家奴','吕','左、中、右各喝过一次，集齐时的首杯由关羽代喝。可重复。'],
   ['SG133','客官名字太长','书','首次打出牌名至少五个汉字的手牌，下轮收回这张牌。'],
   ['SG075','丞相何故发笑','伏','关羽连续两轮喝同一位置的酒，第二轮首杯基础醉意翻倍。'],
   ['SG092','孙坚空手捧玺','玺','手牌首次打空，得一枚不占手牌的玉玺，可指定关羽喝哪杯。'],
   ['SG152','祖茂耐活王','寿','你的酒量上限额外提高 25%，向上取整。'],
   ['SG024','三叔四伯','肆','手牌上限由 3 张升至 4 张，入席额外摸 1 张。'],
   ['SG085','朕不能自立吗','立','一整轮不出手牌，你的首杯基础醉意减半，向下取整。'],
   ['SG089','云长，我不能走','留','首次只有你喝吐时，改为距上限差 1 点。双方同吐依然输。'],
   ['SG055','更衣好啊','换','每轮备酒时，可将刚摸到的牌换成另一张随机牌，限 1 次。'],
   ['SG105','万万没有此事','否','备酒时可否认本轮规则，酒和手牌照旧。每局限 2 次。'],
   ['SG027','他过江我也过江','渡','相邻两轮从最左喝到最右或反过来，关羽陪喝你这杯的一半，向上取整。'],
   ['SG070','百分之百可信','信','每轮打乱后，军师告诉你两杯的大小关系，移杯改点后同步更新。'],
   ['SG047','曹贼奸贼恶贼逆贼','骂','每打出一张牌，马超骂一声。跨轮每满四声，关羽再加首杯点数。'],
   ['SG041','莫非朕不知兵','盲','从打乱到碰杯前，你的首杯一直没揭开，基础醉意减半，向下取整。'],
   ['SG106','下下下三策','策','关羽前两次自行挑酒时，必选可选杯中最烈的一杯。'],
 ];
 const list=rows.map(([id,short,seal,play],i)=>({id,op:id,type:'P',short,seal,play,group:Math.floor(i/6)}));
 const byId=Object.fromEntries(list.map(x=>[x.id,x]));
 const names=['吕','丁','董'],places=['左','中','右'],calls=['曹贼','奸贼','恶贼','逆贼'];
 const longName=x=>(x.short.match(/\p{Script=Han}/gu)||[]).length>=5;
 const bonus=base=>Math.ceil(base/4);
 const limit=s=>s.pouch?.id==='SG024'?4:3;
 function draw(random,previous){
   // 三类各出一计，上一席用过的锦囊歇一席。只在击倒时抽一次，顺序一并保存。
   const out=groups.map((_,i)=>{
     const pool=list.filter(x=>x.group===i&&x.id!==previous);
     return pool[Math.floor(random()*pool.length)].id;
   });
   for(let i=out.length-1;i>0;i--){
     const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];
   }
   return out;
 }
 function create(id,base){
   if(!id)return null;
   const p={id};
   switch(id){
     case 'SG152':p.bonus=bonus(base);break;
     case 'SG045':p.mask=0;break;
     case 'SG027':case 'SG075':p.prev=null;break;
     case 'SG122':p.delivery=0;break;
     case 'SG047':p.count=0;break;
     case 'SG106':case 'SG105':p.left=2;break;
   }
   return p;
 }
 // 座位上的标记永远不跟着杯子移动。军师的情报则比较此刻的实际杯面。
 function hint(s){
   const pair=s.pouch.pair;
   if(!pair||s.mode==='show'||s.mode==='exchange')return '打乱后报信';
   const [i,j]=pair.includes(s.banned)?[0,1,2].filter(i=>i!==s.banned):pair;
   const d=s.cups[i]-s.cups[j];
   return places[i]+'杯'+(d===0?'等于':d>0?'大于':'小于')+places[j]+'杯';
 }
 function status(s){
   const p=s.pouch,done=s.mode==='result';
   switch(p.id){
     case 'SG050':return p.guard?'赵云再挡 '+s.level.three+' 点':s.played.some(x=>x.op==='zhao')?'下轮再挡酒':'借子龙免还';
     case 'SG122':return p.delivery?'周仓送酒 ＋'+p.delivery:'等候余酒';
     case 'SG045':return names.map((n,i)=>n+(p.mask&(1<<i)?'✓':'○')).join(' ');
     case 'SG133':return s.upcoming?.returned?'下轮归还':p.used?'已归还':'五字起算';
     case 'SG075':return p.prev==null?'等待设伏':places[p.prev]+'杯有伏兵';
     case 'SG092':return p.used?'已用玺':p.jade?'已得玉玺':'空手得玺';
     case 'SG152':return '本局上限 ＋'+p.bonus;
     case 'SG024':return '最多留 4 张';
     case 'SG085':return s.played.length?'本轮已出牌':'不出牌减半';
     case 'SG089':return p.used?'已留一命':'可留一命';
     case 'SG055':return s.redrawn?'本轮已换':'每轮可换牌';
     case 'SG105':return s.vetoed?'本轮已否认':'余 '+p.left+' 次';
     case 'SG027':return p.prev===0?'喝右杯过江':p.prev===2?'喝左杯过江':'横跨左右杯';
     case 'SG070':return hint(s);
     case 'SG047':{
       const n=(p.count+(done?0:s.played.length))%4||(s.played.length?4:0);
       return (n?calls[n-1]+'！ ':'')+n+' / 4';
     }
     case 'SG041':return '暗杯减半';
     case 'SG106':return '余 '+p.left+' 次';
   }
 }
 function valid(v){
   const p=v.pouch,r=v.report;
   const known=id=>typeof id==='string'&&Object.hasOwn(byId,id);
   if(p){
     if(!v.endless||!known(p.id))return false;
     if(p.id==='SG152'?!(Number.isSafeInteger(p.bonus)&&p.bonus>0&&p.bonus<v.meMax):p.bonus!=null)return false;
     if(p.id==='SG045'&&(!Number.isInteger(p.mask)||p.mask<0||p.mask>6))return false;
     if(p.id==='SG047'&&![0,1,2,3].includes(p.count))return false;
     if(['SG105','SG106'].includes(p.id)&&![0,1,2].includes(p.left))return false;
     if(['SG027','SG075'].includes(p.id)&&![0,1,2,null].includes(p.prev))return false;
     if(p.id==='SG122'&&(!Number.isSafeInteger(p.delivery)||p.delivery<0))return false;
     if(p.pair&&(!Array.isArray(p.pair)||p.pair.length!==2||!p.pair.every(i=>[0,1,2].includes(i))||p.pair[0]===p.pair[1]))return false;
   }
   if(v.vetoed&&p?.id!=='SG105')return false;
   if(v.request==='jade'&&p?.id!=='SG092')return false;
   if(v.endless&&v.over==='win'){
     if(!Object.hasOwn(v,'pouch')&&!r?.options)return true; // 旧版胜局，由 restore 补抽
     return Array.isArray(r?.options)&&r.options.length===3&&new Set(r.options).size===3&&
       r.options.every(known)&&(r.choice==null||r.options.includes(r.choice));
   }
   return !r?.options&&!r?.choice;
 }
 return {list,groups,byId,names,places,calls,longName,bonus,limit,draw,create,status,valid};
})();
if(typeof module!=='undefined')module.exports=duelPouches;
