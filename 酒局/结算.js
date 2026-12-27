'use strict';
const pouchEntries=(typeof module!=='undefined'&&module.exports?require('./锦囊.js'):duelPouches).byId;
// 从首杯原点数开始，记录每一笔实际生效的增减。引擎、动效、明细、战报共用这一份顺序和数字。
// 只有整轮算完才判醉倒。过程数值允许短暂越过醉意上限，抵扣不会使单杯增量低于零。
function settleDrinks(s,ops){
 const m=s.mine,g=s.his,r=3-m-g,[a,b,c]=[m,g,r].map(i=>s.cups[i]);
 const diff=a-b,ev=s.ev,before=[s.me,s.guan],v=[0,0],steps=[],pos=['左杯','中杯','右杯'];
 const p=s.pouch;
 const {one,two,three,five,six,top}=s.level;
 const has=k=>s.played.some(x=>x.op===k);
 const high=diff>0?0:1,low=1-high;
 let supplement='',bonusA=0,bonusB=0;
 function post(op,caption,d0,d1,{floor=[0,0],pour=null,base=false}={}){
   const source=ops[op]||pouchEntries[op]||null,rows=[];
   for(const side of [0,1]){
     const n=side?d1:d0,from=before[side]+v[side];
     // 显式醒酒产生的负值不被之后的零额修正冲掉。
     const delta=n>=0?n:Math.min(0,Math.max(n,floor[side]-v[side]));
     if(delta||base||pour?.some(p=>p.side===side))rows.push({side,from,to:from+delta,delta});
     v[side]+=delta;
   }
   // 同一来源同时影响双方时，两侧各有数字，只播一次梗图。单人多笔增量始终分开。
   const last=steps.at(-1);
   if(rows.length===1&&last&&source&&source===last.source&&!pour&&!last.pour&&last.rows.length===1&&last.rows[0].side!==rows[0].side){
     last.rows.push(rows[0]);
     if(last.caption!==caption)last.caption=op==='sea'?'左杯加酒，右杯兑水':last.caption+'，'+caption;
   }else if(rows.length||pour)steps.push({source,caption,rows,pour,base});
 }
 function add(op,caption,who,n,opts){post(op,caption,who?0:n,who?n:0,opts)}
 function handOff(op,qty,reason){
   const n=Math.min(qty,Math.max(0,v[0]));
   if(n)post(op,reason,-n,n);
 }
 function glass(i,side,start){
   const n=s.cups[i],floor=side?[0,start]:[start,0];
   if(ev==='water'&&[1,top].includes(n))add(ev,n+'点酒按'+(n===1?1+two:top-two)+'点结算',side,n===1?two:-two,{floor});
   if(ev==='shark'&&n===s.pair)add(ev,'喝到成对的'+n+'点酒',side,two,{floor});
   if(ev==='alone')add(ev,(n===six?'唯一的':'没有选到')+six+'点酒',side,n===six?-two:two,{floor});
   for(const mod of s.info[i].mods){
     const op=mod.op,change=op==='fire'?n:op==='seal'?-Math.ceil(n/2):mod.add;
     const text={fire:'点燃 · 基础醉意翻倍',seal:'漏酒 · 基础醉意减半',sea:i===2?'右杯兑水':'左杯加酒',dragon:'喝到龙印杯',pioneer:'先锋先饮',
       sword:change>0?'未斩的杯':'剑斩减量',create:change<0?'主公杯':'为主公挡酒',wind:'挥鞭赶至左侧',swap:'渡江到左侧'};
     add(op,pos[i]+' · '+(text[op]||'酒杯修正'),side,change,{floor});
   }
 }
 post('','首杯点数',a,b,{base:true});
 // 杯面点数不改，仍按原点数比较大小、判定奇偶、补喝。锦囊单列一笔。
 switch(p?.id){
   case 'SG045':if((p.mask|1<<m)===7)post(p.id,'集齐三姓，首杯倒戈',-a,a);break;
   case 'SG075':if(p.prev===g)add(p.id,pos[g]+'再中伏，首杯翻倍',1,b);break;
   case 'SG085':if(!s.played.length)add(p.id,'本轮未出牌，首杯减半',0,-Math.ceil(a/2));break;
   case 'SG041':if(!s.info[m].open)add(p.id,'盲选暗杯，首杯减半',0,-Math.ceil(a/2));break;
 }
 glass(m,0,0);glass(g,1,0);
 if(ev==='pride')post(ev,'上轮少喝的一方受罚',s.prev>0?-two:two,s.prev>0?two:-two);
 if(ev==='two'&&diff)post(ev,'高者加'+one+'，低者减'+one,one*Math.sign(diff),-one*Math.sign(diff));
 if(ev==='last'&&!diff)post(ev,'双方同为'+a+'点，各追加一次点数',a,b);
 if(ev==='ha'&&s.played.length)add(ev,'本轮已出'+s.played.length+'张牌',1,one*s.played.length);
 if(ev==='half'){
   if(Math.abs(diff)>=three)add(ev,'点差至少'+three+'，较高者减半',high,-Math.floor(v[high]/2));
   else post(ev,'点差不足'+three,two,two);
 }
 if(ev==='dance'||ev==='hero'&&diff){
   if(ev==='hero')add(ev,'点数高者免喝',high,-v[high]);
   const sides=!diff?[0,1]:[ev==='hero'?low:high];
   bonusA=sides.includes(0)?v[0]:0;bonusB=sides.includes(1)?v[1]:0;
   post(ev,(!diff?'双方':sides[0]?'关羽':'你')+'再喝一次原杯',bonusA,bonusB,{pour:sides.map(side=>({side,i:side?g:m,copy:true}))});
 }
 if(ev==='host'&&diff)post(ev,'高者加'+three+'，低者减'+three,three*Math.sign(diff),-three*Math.sign(diff));
 if(ev==='judge'){
   if(diff)add(ev,'点数较低者受罚',low,three);else post(ev,'同点，各加'+one+'点',one,one);
 }
 if(ev==='couple'){
   if(Math.abs(diff)<=one)post(ev,'点差不超过'+one,-two,-two);
   else add(ev,'点差大于'+one+'，较高者受罚',high,two);
 }
 if(ev==='poem'){
   if(a+b===7)post(ev,'首杯合计7点，成诗',-two,two);
   else add(ev,'合计'+(a+b)+'点，未成诗',0,two);
 }
 if(ev==='box')add(ev,s.hand.length?'手中还剩'+s.hand.length+'张牌':'手牌已用完',0,s.hand.length?one:-two);
 if(ev==='doctor'){
   post(ev,'不超过'+two+'点醒酒，其他加'+three+'点',a<=two?-v[0]-three:three,b<=two?-v[1]-three:three,{floor:[-s.me,-s.guan]});
 }
 if(has('sour')&&a>=1&&a<=two&&ev!=='doctor'){
   add('sour','酸酒改为醒酒',0,-v[0]-a,{floor:[-s.me,0]});
 }
 if(diff&&(s.order&&ev==='big'||ev==='split'||ev==='son'&&diff>0)){
   if(s.banned!==null)throw Error('缺少补喝杯');
   const side=ev==='split'?high:low;
   supplement=side?'boostG':'boostMe';
   if(ev==='split')add(ev,'较低者少加'+two+'点',low,-two);
   const start=v[side];
   add(ev,(side?'关羽':'你')+'补喝'+pos[r],side,c,{pour:[{side,i:r,copy:false}]});
   glass(r,side,start);
   if(ev==='son')add(ev,'关平挡掉'+two+'点醉意',side,-two,{floor:[0,start]});
   if(side)bonusB=v[1]-start;else bonusA=v[0]-start;
 }
 if(s.owedFromLast)add('zhao','归还上轮借来的子龙',0,s.owedFromLast);
 if(p?.id==='SG050'&&p.guard)add(p.id,'子龙走了，赵云再挡一轮',0,-three);
 // 先结算首杯和补喝，再按出牌先后逐张结算整体修正。转移醉意和保命效果最后处理。
 for(const x of s.played){
   const k=x.op;
   switch(k){
     case 'eat':add(k,'下酒菜抵消'+s.snack+'点',0,-s.snack);break;
     case 'love':if(s.kiss)add(k,'已移除最高点杯',1,two);break;
     case 'assist':add(k,'本轮另出'+(s.played.length-1)+'张牌',0,-one*Math.min(s.played.length-1,3));break;
     case 'calm':add(k,'结束出牌',0,-three);break;
     case 'mild':if(s.played.length===1)add(k,'本轮只出1张',0,-two);break;
     case 'zhao':add(k,p?.id==='SG050'?'子龙挡酒，下轮赵云再来':'借子龙 · 下轮还'+two+'点',0,-three);break;
     case 'wine':
       if(s.endless)post(k,'练酒量，双方各加'+two+'点',two,two);
       else{post(k,'双方各加1点',1,1);if(s.played.length>1)add(k,'另出过牌，再劝2点',1,2)}
       break;
     case 'bird':post(k,s.bird[0]?'双方各加'+one+'点':'关羽点数更高',...s.bird);break;
     case 'listen':if(s.heardBlade)add(k,'识破两厢伏兵',0,-three);break;
     case 'middle':if(s.shotHit)add(k,'射中戟上小枝',1,three);break;
     case 'far':if(Math.abs(m-g)===1)add(k,'杯位相邻',0,-two);else add(k,'两杯相隔',1,three);break;
     case 'oath':{
       const hit=(a>=five)===(s.oath==='烈');
       add(k,hit?'军令应验':'军令落空',0,hit?-two:two);break;
     }
     case 'bare':if(diff>=0)add(k,'未选到较低点',0,three);break;
   }
 }
 if(p?.id==='SG122'&&p.delivery)add(p.id,'周仓送到上轮余酒',1,p.delivery);
 if(p?.id==='SG027'&&p.prev!=null&&Math.abs(p.prev-m)===2)add(p.id,'横跨左右，关羽陪半杯',1,Math.ceil(a/2));
 if(p?.id==='SG047'){
   const times=Math.floor((p.count+s.played.length)/4);
   if(times)add(p.id,'四声骂齐，关羽再饮',1,b*times);
 }
 if(has('bug')&&a%2===b%2)handOff('bug',two,'同奇偶，关羽替你喝');
 if(has('bare')&&diff<0)handOff('bare',Infinity,'点数更低，转给关羽');
 if(ev==='lastbreath')post(ev,'恰好达到上限，留1点',s.me+v[0]===s.meMax?-1:0,s.guan+v[1]===s.guanMax?-1:0);
 const rescued=p?.id==='SG089'&&!p.used&&s.me+v[0]>=s.meMax&&s.guan+v[1]<s.guanMax;
 if(rescued)add(p.id,'云长留步，距喝吐还差1点',0,s.meMax-1-s.me-v[0],{floor:[-s.me,0]});
 const total=v.map((n,i)=>n+before[i]-s.initial[i]);
 return {m,g,r,a,b,c,before,gainA:v[0],gainB:v[1],total,bonusA,bonusB,supplement,steps,rescued};
}
if(typeof module!=='undefined')module.exports=settleDrinks;
