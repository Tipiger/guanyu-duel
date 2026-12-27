'use strict';
// 罩住时连杯身都不生成，不让尺寸、色泽、阴影或读屏标签暴露点数。
const vessels=(()=>{
 // 桌上的漆耳杯、开场大盏和牌上的小图共用一套图形。碰杯、补饮时可同时出现多个副本。
 const strongAt=10;
 const isStrong=(n,s)=>s.endless&&n>=strongAt;
 let serial=0;
 function paint(strong=false){
   const id='zhan'+(++serial),gold='url(#'+id+'G)',body='url(#'+id+'B)';
   const pair=side=>side+'<g transform="translate(132 0) scale(-1 1)">'+side+'</g>';
   const ears=strong?`
     <path fill="${gold}" d="M26 18Q15 12 6 3L9 17 2 14 3 28Q-1 46 13 54L25 57 22 46Q9 44 10 34L18 38 30 34Z"/>
     <path d="M19 20L10 12 13 23 6 21 7 30 15 34 20 30" fill="#88261e" stroke="#ffed99" stroke-width="1.5"/>
     <path d="M8 24L16 28 11 30Z" fill="#fff2a3" stroke="none"/>
     <path fill="none" stroke="#ffea97" stroke-width="2" d="M4 32Q1 46 15 50M15 20L10 9"/>`:`
     <path d="M26 26C-5 19 -7 49 12 54Q20 55 29 48Z" fill="${gold}"/>
     <path d="M21 32C6 26 1 41 11 48L23 47Z" fill="#281917" stroke="#812819"/>
     <path d="M17 35Q8 32 9 40L12 43 15 40" fill="none" stroke="#ed6336" stroke-width="2.5"/>`;
   const ornament=strong?`
     <path d="M35 76L29 86Q66 99 103 86L97 76" fill="${gold}"/>
     <path d="M34 83Q66 92 98 83L96 79H36Z" fill="#942416" stroke="none"/>
     <path d="M14 34Q13 86 66 86T118 34Z" fill="${body}"/>
     ${pair(`<path fill="${gold}" d="M16 49L39 63 59 65 55 81 43 73 39 76 29 69Z"/>
       <path fill="#521a17" stroke="#ffe597" stroke-width="1.5" d="M26 58Q43 66 57 68L48 72Z"/>
       <path d="M37 64L49 68 43 69Z" fill="#fffdd0" stroke="none"/>`)}
     <path d="M46 62L66 64 86 62 76 77 66 85 56 77Z" fill="${gold}"/>
     <path d="M56 69L66 63 76 69 66 80Z" fill="#0f4c48" stroke="#ffefb3" stroke-width="2"/>
     <path d="M62 69L66 66 70 69 66 74Z" fill="#8dffdf" stroke="none"/>`:`
     <path d="M42 76L39 85Q66 93 93 85L90 76Z" fill="${gold}"/>
     <path d="M43 83Q66 88 89 83" stroke="#5e1c15" fill="none" stroke-width="3"/>
     <path d="M14 35Q14 83 66 83T118 35Z" fill="${body}"/>
     <path d="M19 54Q66 83 113 54L108 64Q66 92 24 64Z" fill="#21191b" stroke="#f3b55f" stroke-width="1.5"/>
     ${pair(`<path d="M29 62Q43 73 54 71C60 70 60 76 54 75L49 74M41 70L36 69" fill="none" stroke="#fa9b50" stroke-width="2"/>`)}
     <path d="M59 71L66 67 73 71 66 77Z" fill="#d94a28" stroke="#ffdc8b" stroke-width="1.5"/>`;
   return `<defs>
     <linearGradient id="${id}G"><stop stop-color="#b86a22"/><stop offset=".18" stop-color="#ffe892"/><stop offset=".34" stop-color="#c1782d"/><stop offset=".58" stop-color="#fff6bf"/><stop offset=".84" stop-color="#eca53c"/><stop offset="1" stop-color="#ffc870"/></linearGradient>
     <linearGradient id="${id}B"><stop stop-color="#250e13"/><stop offset=".23" stop-color="${strong?'#fc9e33':'#a62316'}"/><stop offset=".52" stop-color="${strong?'#852017':'#481113'}"/><stop offset=".84" stop-color="${strong?'#f4a949':'#e2552c'}"/><stop offset="1" stop-color="#210e14"/></linearGradient>
     <radialGradient id="${id}W" cx=".52" cy=".4" r=".65"><stop stop-color="#41091b"/><stop offset=".61" stop-color="#790e23"/><stop offset=".86" stop-color="#b51c30"/><stop offset="1" stop-color="#eb5244"/></radialGradient>
   </defs>
   <g fill-rule="nonzero" stroke="#361b15" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
     ${pair(ears)}${ornament}
     <ellipse cx="66" cy="36" rx="52" ry="28" fill="${gold}" stroke="${strong?'#ffefac':'#f2bd76'}"/>
     <ellipse cx="66" cy="36" rx="48.5" ry="24.5" fill="#260d15" stroke="#892b20"/>
     <ellipse class="wine" cx="66" cy="38" rx="46" ry="21.5" fill="url(#${id}W)" stroke="none"/>
     <path d="M23 34Q27 25 46 21Q30 28 29 35ZM82 56Q101 52 109 42Q105 53 82 56Z" fill="#ffb18e" stroke="none"/>
     <path d="M27 32Q29 28 36 26M101 48L104 46" stroke="#fff6da" stroke-width="2.4" fill="none"/>
     <path d="M22 22Q41 5 76 9M99 56L105 54" stroke="#fffbca" fill="none" stroke-width="2.1"/>
   </g>`.replace(/>\s+</g,'><');
 }
 function lid(i){
   const id='cover'+i;
   return '<span class="lid"><svg viewBox="0 0 132 101" aria-hidden="true"><defs>'+
     '<linearGradient id="'+id+'J"><stop stop-color="#0b3430"/><stop offset=".24" stop-color="#35806b"/><stop offset=".55" stop-color="#1e554c"/><stop offset=".92" stop-color="#102d28"/><stop offset="1" stop-color="#286259"/></linearGradient>'+
     '<linearGradient id="'+id+'G"><stop stop-color="#a77335"/><stop offset=".2" stop-color="#f9df98"/><stop offset=".74" stop-color="#ca9852"/><stop offset="1" stop-color="#986231"/></linearGradient></defs>'+
     '<ellipse cx="66" cy="89" rx="55" ry="9" opacity=".52" fill="#071b19"/>'+
     '<g stroke="#af834a" stroke-width="1.6"><path fill="url(#'+id+'J)" d="M10 76L17 40Q22 15 59 13H73Q110 15 115 40L122 76Q117 93 66 94Q15 93 10 76Z"/>'+
     '<path d="M18 36C25 52 107 52 114 36L115 42C99 60 33 60 17 42Z" fill="url(#'+id+'G)"/>'+
     '<path d="M10 73C20 91 112 91 122 73L123 80C110 99 22 99 9 80Z" fill="url(#'+id+'G)"/>'+
     '<path d="M15 66Q23 76 44 76M88 76Q109 76 117 66M28 33Q66 53 104 33" stroke="#e5ba72" stroke-width="1.2" fill="none"/>'+
     '<ellipse cx="66" cy="17" rx="18" ry="6" fill="url(#'+id+'G)"/><path d="M59 17L58 7Q66 3 74 7L73 17Q66 21 59 17Z" fill="url(#'+id+'J)"/><ellipse cx="66" cy="7" rx="9" ry="3.6" fill="#edcf8a"/>'+
     '<path d="M21 57L30 53 37 61 29 66Z M111 57L102 53 95 61 103 66Z" fill="#d7ab60" stroke="none"/>'+
     '<circle cx="66" cy="57" r="25" fill="#103630" stroke="url(#'+id+'G)" stroke-width="2.4"/><circle cx="66" cy="57" r="21" stroke="#936d3c" stroke-width="1" fill="#1a493d"/></g>'+
     '</svg><span class="value secret">?</span></span>';
 }
 const span=(n,max=9)=>max===9?[56,62,68,74,80,85,90,94,97,100][n]:Number((56+44*Math.pow(n/max,.8)).toFixed(3));
 function glass(n,s){
   const max=s.level.spirit,strong=isStrong(n,s);
   const width=span(n,max),digits=String(n).length;
   const size=digits>2?' style="font-size:min(30cqw,'+(114/digits)+'cqw)"':'';
   return '<span class="vessel'+(strong?' strong':'')+'" style="width:'+width+'%"><svg viewBox="0 0 132 101" aria-hidden="true"><ellipse cx="66" cy="89" rx="43" ry="7" fill="#100911" opacity=".57"/>'+paint(strong)+'</svg><span class="value"'+size+'>'+n+'</span></span>';
 }
 return {lid,glass,span,paint,strongAt,strong:isStrong};
})();

// 送鹿肉时，锅和炉是两个独立的拿取位置。甘露寺两扇帘只在演示声响时显出兵器。
const miniTable=(()=>{
 const sides=['左厢','右厢'];
 const pot='<svg aria-hidden="true" viewBox="0 0 180 90"><defs>'+
 '<linearGradient id="bronzePot"><stop stop-color="#392217"/><stop offset=".17" stop-color="#af6d32"/><stop offset=".46" stop-color="#78391f"/><stop offset=".88" stop-color="#351d13"/><stop offset="1" stop-color="#8f5530"/></linearGradient></defs>'+
 '<g stroke-linejoin="round" stroke-linecap="round"><path d="M28 37C-1 10 1 58 34 55M152 37C179 11 180 58 146 55" fill="none" stroke="#c08947" stroke-width="7"/>'+
 '<path d="M24 36Q27 76 62 85Q90 91 118 85Q153 76 156 36Z" fill="url(#bronzePot)" stroke="#382319" stroke-width="3"/>'+
 '<path d="M32 55Q88 82 148 55L143 63Q91 88 37 63Z" fill="#cc9556"/>'+
 '<ellipse cx="90" cy="36" rx="67" ry="22" fill="#61331c" stroke="#e7b76f" stroke-width="4"/>'+
 '<ellipse cx="90" cy="38" rx="60" ry="17" fill="#bd5a1f"/>'+
 '<g stroke="#663019" stroke-width="2"><path d="M44 28L67 19L83 31L78 42L53 43L40 36Z" fill="#ee9037"/><path d="M71 26L94 14L106 20L112 31L84 37Z" fill="#ffb966"/><path d="M111 24L136 27L141 38L127 45L105 41Z" fill="#d68140"/><path d="M74 46L84 34L109 31L118 44L99 51Z" fill="#ffd080"/></g>'+
 '<path d="M45 31L62 25M86 24L95 19M91 40L106 36M119 31L131 32" stroke="#ffdda0" stroke-width="3" fill="none"/>'+
 '<path d="M58 42L70 38M91 26L104 31M121 45L130 41" stroke="#b2bf65" stroke-width="5" fill="none"/></g></svg>';
 const stove='<svg aria-hidden="true" viewBox="0 0 180 90"><defs><linearGradient id="stoveMetal"><stop stop-color="#2d332f"/><stop offset=".23" stop-color="#618377"/><stop offset=".5" stop-color="#385952"/><stop offset=".82" stop-color="#16332c"/><stop offset="1" stop-color="#567468"/></linearGradient></defs>'+
 '<ellipse cx="90" cy="80" rx="70" ry="9" opacity=".53" fill="#100e0a"/><g fill="url(#stoveMetal)" stroke="#ae8848" stroke-width="2">'+
 '<path d="M38 52L32 79H51L57 57M142 52L148 79H129L123 57M80 59L80 84H100L101 59"/>'+
 '<path d="M24 16Q23 9 39 6H141Q157 8 156 16L149 60Q89 80 31 60Z"/><ellipse cx="90" cy="14" rx="66" ry="12" fill="#251d16" stroke="#dba662" stroke-width="4"/>'+
 '<path d="M28 26Q86 42 152 26L150 34Q93 48 30 34Z" fill="#bd9051"/><path d="M58 65Q56 30 90 30Q124 30 122 65Z" fill="#382415"/>'+
 '<path d="M40 43H49V55H40ZM132 43H141V55H132Z" fill="#ff9c37"/></g>'+
 '<g class="stoveFire"><path d="M66 65Q56 55 70 39L75 51Q88 40 84 22Q101 30 103 47L112 37Q123 51 114 65Z" fill="#ed4e16"/><path d="M74 65Q68 57 79 50L85 56Q96 48 94 38Q109 52 103 65Z" fill="#ffbd31"/><path d="M84 65Q87 56 94 53L97 65Z" fill="#fff4a8"/></g></svg>';
 const steam='<span class="steam"><i></i><i></i><i></i></span>';
 const curtain='<svg class="pavilion" viewBox="0 0 170 128" aria-hidden="true" preserveAspectRatio="none"><defs></defs>'+
 '<path d="M14 28H156V110H14Z" fill="#111f1c"/><path d="M20 29H150V106H20Z" stroke="#b1844a" stroke-width="1.5" fill="#dac087"/>'+
 '<path d="M43 29V105M64 29V105M85 29V105M106 29V105M127 29V105M24 54H146M24 79H146" stroke="#a16f3a" fill="none" opacity=".48"/>'+
 '<path d="M18 24H47Q42 53 31 66L42 104H15ZM152 24H123Q128 53 139 66L128 104H155Z" fill="#942d1e" stroke="#602718" stroke-width="3"/>'+
 '<path d="M40 31L26 65L33 99M130 31L144 65L137 99" stroke="#cf7049" stroke-width="3" fill="none"/>'+
 '<path d="M15 25H24V111H15ZM146 25H155V111H146ZM7 111H163V119H7Z" fill="#753b22" stroke="#d19b53" stroke-width="2"/>'+
 '<path d="M13 62H34V69H13ZM136 62H157V69H136Z" fill="#e1a850"/>'+
 '<path d="M4 15Q27 23 45 7H125Q143 23 166 15L154 32H16Z" fill="#254b40" stroke="#d3a364" stroke-width="2.2"/>'+
 '<path d="M16 26H154M46 12H124" stroke="#75937c" stroke-width="3"/>'+
 '<path d="M55 8H115V34H55Z" stroke="#d6a461" stroke-width="2" fill="#192d24"/></svg>';
 function meal(carry){
   return '<span class="stew">'+(carry==='stove'?'<span class="furnace">'+stove+'</span>':'')+'<span class="casserole">'+pot+steam+'</span></span>';
 }
 function board(m,reduced){
   if(m.op==='deer'){
     return {title:'给关羽送鹿肉，别让肉凉了',sub:'拖到关羽面前，或点一下再点关羽',utility:'',
       choices:'<div class="feast deer"><div class="hotDish">'+
        '<div class="hotMeter"><span>热</span><i><b></b></i><span>凉</span></div>'+
        '<div class="cookware"><button class="liftPot" data-a="liftPot" data-carry="pot" aria-label="只端锅，1.8 秒内送达">'+pot+steam+'<span class="handle">只端锅<small>1.8 秒</small></span></button>'+
        '<button class="liftStove" data-a="liftStove" data-carry="stove" aria-label="连炉子一起端，始终保温">'+stove+'<span class="handle">连炉端<small>保温</small></span></button></div></div></div>'};
   }
   if(m.op==='table'){
     return {title:'按住帅案，向上掀！',sub:'也可以点桌沿，换掉全部 3 杯',utility:'',
       choices:'<button class="heave" data-a="miniFlip" aria-label="掀起帅案"><span class="brace"><i></i><i></i></span></button>'};
   }
   const ready=m.phase==='ready';
   const choices=sides.map((side,i)=>{
     const reveal=!ready&&(reduced||m.phase==='done');
     const icon=reveal?'<span class="outline">'+weapon(m.blade===i)+'</span>':'';
     const label=ready?'听'+side:side+(reveal?(m.blade===i?'刀刃':'羽箭'):'');
     return '<button class="wing" data-a="'+(ready?'miniStart':'mini'+i)+'" data-side="'+i+'" aria-label="'+label+'">'+
       '<span class="hall">'+curtain+'<b>'+side+'</b><span class="veil">'+icon+'</span></span></button>';
   }).join('');
   return {title:ready?'点两厢听声，辨认伏兵':'哪一厢有人拔刀？',
    sub:ready?'百米外的羽箭，十步外的刀':'听声音或看帘后剪影，再点选一侧',
    utility:ready?'':'<button data-a="recall" class="renew">↻ 重听</button>',
    choices:'<div class="feast listen" data-phase="'+m.phase+'">'+choices+'</div>'};
 }
 function weapon(blade){
   return '<svg viewBox="0 0 104 70" aria-hidden="true" fill="#452b1d" stroke="#432918" stroke-width="1.6" stroke-linejoin="round">'+(blade?
     '<path d="M29 47Q46 37 85 6L94 4Q84 23 38 55ZM26 44L43 59L40 62L22 46ZM11 63L25 48L32 54L16 67Z"/><path d="M39 52Q62 39 89 10" stroke="#ffefbb" stroke-width="2" fill="none"/>':
     '<path d="M5 27L21 27L30 34L80 34L76 28L99 36L76 44L80 38L30 38L21 45L5 45L13 36Z"/>')+'</svg>';
 }
 // 辕门下的画戟。上面的戟枝与下方的红区共用一条中心线。
 const gate='<svg class="gate" viewBox="0 0 360 140" preserveAspectRatio="none" aria-hidden="true">'+
   '<defs><linearGradient id="apricot" x2="0" y2="1"><stop stop-color="#915335"/><stop offset=".45" stop-color="#fed38b"/><stop offset="1" stop-color="#493a23"/></linearGradient></defs>'+
   '<path fill="url(#apricot)" d="M0 0H360V140H0Z"/><circle cx="245" cy="37" r="21" fill="#ffecac"/>'+
   '<path d="M0 62L30 64 67 49 89 56 112 46 175 63 205 51 240 58 284 42 333 61 360 60V140H0Z" fill="#91613d"/>'+
   '<path d="M0 67L48 56 72 63 90 59 141 73 185 61 241 70 297 51 340 58 360 50V140H0Z" fill="#5c5036"/>'+
   '<path fill="#352d21" d="M0 87L68 72H292L360 87V140H0Z"/>'+
   '<path d="M1 69H359M1 74H359" stroke="#44382a" stroke-width="3" stroke-dasharray="3 2"/>'+
   '<path d="M0 1H360V18H0Z" fill="#251f17"/><path d="M0 13H360M0 18H360" stroke="#b77b47" stroke-width="3"/>'+
   '<path d="M24 16V115H43V16M317 16V115H336V16" stroke="#432516" stroke-width="3" fill="#913921"/>'+
   '<path d="M30 18V112M323 18V112" stroke="#d48b47" stroke-width="3"/>'+
   '<path d="M20 20H47V26H20ZM313 20H340V26H313Z" fill="#d8a360" stroke="#402720" stroke-width="2"/>'+
   '<path d="M6 2L68 24 49 54 44 36 8 26M354 2L292 24 311 54 316 36 352 26" fill="#732819" stroke="#d9994e" stroke-width="2"/>'+
   '<path d="M72 14V50L83 43 94 50V14M266 14V50L277 43 288 50V14" fill="#8c301e" stroke="#d39248" stroke-width="2"/>'+
   '<path d="M69 12H97M263 12H291" stroke="#eeb257" stroke-width="4"/>'+
   '<path d="M82 20L87 29 83 38 78 29ZM277 20L282 29 278 38 273 29Z" fill="#efbf70"/>'+
   '<path d="M0 89H360V140H0Z" fill="#171f18" opacity=".76"/></svg>';
 const halberd='<svg class="halberd" viewBox="0 0 68 106" aria-hidden="true" preserveAspectRatio="none">'+
   '<g stroke="#331f12" stroke-width="2" stroke-linejoin="round">'+
   '<path fill="#c28539" d="M13 32H20V106H13Z"/><path d="M16 43V105" stroke="#ffda89"/>'+
   '<path fill="#fdf3d0" d="M16 1L25 27 20 36H13L8 27Z"/><path d="M16 9V33" stroke="#9a7851"/>'+
   '<path d="M18 41H46V48H19M18 59H43V64H18" fill="#e8aa51"/>'+
   '<path d="M41 22Q72 54 37 77Q52 54 41 22Z" fill="#ffefb3"/>'+
   '<path d="M9 32H24V38H9ZM9 64H24V70H9Z" fill="#f4b844"/>'+
   '<path d="M19 71Q12 70 4 85L10 84 3 94Q15 90 19 71ZM20 71Q30 72 37 91L28 87 30 95Q19 88 20 71Z" fill="#be2914" stroke="#772017"/></g></svg>';
 const shaft='<svg viewBox="0 0 20 48" aria-hidden="true" preserveAspectRatio="none">'+
   '<path d="M10 1L18 16 12 13V33L17 40V47L10 44 3 47V40L8 33V13L2 16Z" stroke="#492312" stroke-width="1.6" fill="#fff9da" stroke-linejoin="round"/>'+
   '<path d="M10 13V43" stroke="#bc8036" stroke-width="1.7"/></svg>';
 const range=gate+'<span class="postArm">'+halberd+'</span><span class="forkSpot"></span>'+
   '<span id="targetLine"><i></i><b id="needle">'+shaft+'</b></span><span class="srShoot">放箭射戟</span>';
 return {board,meal,sides,weapon,range};
})();
