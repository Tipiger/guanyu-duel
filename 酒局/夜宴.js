'use strict';

// 首轮题签随规则一起收起，不额外插入过场。
function nightCrest(round){
 const burst=Array.from({length:24},(_,i)=>
   `<path transform="rotate(${i*15})" d="${i%2?'M0-10V-23M0-28v-1':'M0-16V-37M0-44v-2'}"/>`).join('');
 return `<svg class="nightCrest" viewBox="0 0 360 90" aria-hidden="true" overflow="visible">
   <g fill="none" stroke="#ffd985" stroke-width="2.1" stroke-linecap="round">
     <g transform="translate(60 39)"><g class="petals">${burst}</g></g>
     <g transform="translate(301 32) scale(.78)"><g class="petals">${burst}</g></g>
   </g>
   <path d="M11 72L86 55 180 68 274 55 349 72 330 82 341 96 245 87 115 87 19 96 30 82Z" fill="#882121" stroke="#ffbb68" stroke-width="1.6"/>
   <path d="M57 60L82 43 155 38 180 23 205 38 278 43 303 60 279 92H81Z" fill="#53202a" stroke="#ffda86" stroke-width="2"/>
   <path d="M67 61L84 48 158 43 180 30 202 43 276 48 293 61 275 87H85Z" fill="url(#ny-silk)" stroke="#e18537"/>
   <path d="M180 11L185 19 180 24 175 19ZM81 65L88 58 95 65 88 72ZM265 65L272 58 279 65 272 72Z" fill="#ffda86"/>
   <text x="180" y="74" font-size="24" font-weight="800" font-family="var(--serif)" text-anchor="middle" fill="#fff3c2">无尽 · 第 ${round} 局</text>
 </svg>`;
}

// 只观察桌面是否空闲，不触碰引擎、音轨或存档。装饰也不占用发牌和洗杯的随机数。
function banquetNight({$,motion}){
 let seed=Date.now()>>>0;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const sky=$('night'),body=document.body,hero=idleGuan($('portrait'),random);
 let sparks;
 function sync(){
   const active=body.dataset.campaign==='endless';
   if(active&&!sparks){
     sky.innerHTML=nightView();
     sparks=nightSparks(sky.querySelector('canvas'),random);
   }
   sky.hidden=!active;
   const moving=active&&!document.hidden&&!motion.matches&&!document.querySelector('dialog[open]')&&$('stage').hidden;
   const quiet=moving&&!body.matches('.busy,.dragging,[data-mini],[data-mode="shoot"]');
   sky.classList.toggle('playing',quiet);
   sparks?.play(quiet,active?body.dataset.stage:'');
   hero.play(quiet&&['show','exchange','plan','aim','take','offer','host','readMore','guess','edit','cover','reconsider','reply'].includes(body.dataset.mode));
 }
 const watch=new MutationObserver(sync);
 watch.observe(body,{attributes:true,attributeFilter:['data-campaign','data-mode','class']});
 for(const dialog of document.querySelectorAll('dialog'))watch.observe(dialog,{attributes:true,attributeFilter:['open']});
 watch.observe($('stage'),{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',sync);
 motion.addEventListener('change',sync);
}

// 以肩、颈、肘、腕分开转动。腕部反向回正，让抬高的酒盏仍接近平放。
function idleGuan(portrait,random){
 const part=cls=>portrait.querySelector(cls);
 const body=part('.warrior'),head=part('#heroHead'),arm=part('#toastArm'),wrist=part('.wrist');
 const beard=part('.beard'),tail=part('.ribbon');
 let bag=[],last='',enabled=false,timer,frame;
 const tracks=[];
 // 关键帧依次为动作进度（百分比）、横移、纵移、转角、缩放、不透明度。
 // 直接重绘 SVG 关节，避免浏览器对嵌套手臂、脸和须发分别栅格化后再缩放。
 function pose(node,frames,hidden=false){
   const resting=hidden?[0,0,0,.65,0]:[];
   const keys=[[0,...resting],...frames,[100,...resting]].map(([at,x=0,y=0,r=0,k=1,alpha=1])=>[at,x,y,r,k,alpha]);
   tracks.push({node,keys,hidden});
 }
 function paint(progress){
   for(const {node,keys,hidden} of tracks){
     const end=keys.findIndex(key=>key[0]>progress);
     const from=keys[end-1],to=keys[end];
     const t=(progress-from[0])/(to[0]-from[0]),ease=t*t*(3-2*t);
     const value=i=>from[i]+(to[i]-from[i])*ease;
     node.style.transform='translate('+value(1)+'px,'+value(2)+'px) rotate('+value(3)+'deg) scale('+value(4)+')';
     if(hidden)node.style.opacity=value(5);
   }
 }
 const actions={
   toast(){ // 先收肘再向前敬酒，杯沿掠过一点金光。
     pose(body,[[16,-2,3,-2],[37,3,-1,3,1.025],[72,3,0,2,1.02]]);
     pose(head,[[18,0,0,-7],[39,1,6,8],[56,0,0,2],[72,0,2,4]]);
     pose(arm,[[15,-3,4,-5,.96],[37,3,-6,-13,1.21],[69,3,-5,-13,1.18],[83,0,-2,-8,1.04]]);
     pose(wrist,[[15,0,0,4],[37,0,0,11],[69,0,0,12],[83,0,0,7]]);
     pose(part('.cupGlint'),[[28,0,0,-21,.2,0],[43,0,0,6,1.2],[62,0,0,40,.4,0]],true);
   },
   stroke(){ // 左手从肩甲上方拢住长髯，顺着须尖捋下去。
     pose(head,[[26,-3,-3,-7],[62,-2,-1,-4],[79,1,2,4]]);
     pose(arm,[[24,3,2,3],[67,4,2,3]]);
     pose(part('.freeArm'),[[8,0,0,50,.75,0],[24,0,0,-7],[34,0,-2,-7],[66,1,1,29,1.03],[79,-1,2,47],[91,-3,3,61,.84,0]],true);
     pose(beard,[[25,0,0,2],[41,-1,0,4],[71,1,2,-10,1.03],[86,0,0,3]]);
   },
   savor(){ // 晃两下杯，凑近闻香，再闭眼回味。
     pose(body,[[20,0,1,1],[48,2,2,3],[67,2,2,3],[83,-1,0,-2]]);
     pose(arm,[[14,0,-3,-12],[23,3,-2,-4],[34,0,-5,-17],[48,-9,0,-35],[67,-9,0,-35],[83,0,-2,-10]]);
     pose(wrist,[[14,0,0,6],[23,0,0,9],[34,0,0,12],[48,0,0,33],[67,0,0,33],[83,0,0,9]]);
     pose(head,[[28,1,2,5],[47,4,3,12],[61,4,0,11],[72,3,0,8],[84,-3,-4,-7]]);
     pose(part('.aroma'),[[18,0,5,0,.7,0],[34,0,0,0,1,.9],[51,3,-11,2,1.1,.5],[64,8,-17,7,1.2,0]],true);
   },
   laugh(){ // 后仰三笑，肩膀、下颌和须尖错开落下。
     pose(body,[[16,2,5,3],[29,-3,-4,-4],[38,0,1,-2],[48,-2,-3,-4],[57,0,1,-2],[68,-2,-2,-3],[80,1,3,2]]);
     pose(head,[[16,1,4,4],[28,-4,-4,-13],[39,-2,1,-7],[49,-4,-4,-12],[57,-2,0,-8],[68,-4,-4,-10],[81,1,3,4]]);
     pose(beard,[[22,0,0,6],[35,0,0,-9],[45,0,0,4],[57,0,0,-7],[72,0,0,-3],[89,0,0,5]]);
     pose(arm,[[16,1,2,-7],[30,1,-1,9],[53,1,1,6],[70,0,1,9]]);
     pose(part('.laughMouth'),[[18,0,0,0,.5,0],[27,0,0,0,1],[39,0,0,0,.66],[48,0,0,0,1],[57,0,0,0,.72],[68,0,0,0,1],[79,0,0,0,.55,0]],true);
     pose(part('.laughMarks'),[[16,-7,7,-7,.4,0],[29,0,0,0,1.05],[39,0,0,0,.84],[49,1,0,3,1.1],[68,3,-1,4,1],[81,6,-3,8,.89,0]],true);
   },
   hiccup(){ // 微醺点头，忽然一个酒嗝，缓一缓才站稳。
     pose(body,[[23,-3,2,-4],[46,4,4,5],[52,-2,-6,-2],[66,-2,2,-3],[79,1,0,2]]);
     pose(head,[[22,-4,2,-7],[45,4,8,10],[53,-4,-5,-10],[64,-1,3,-3],[78,3,4,6],[89,0,0,-2]]);
     pose(arm,[[21,3,3,5],[44,1,5,3],[54,-4,-3,-9],[68,1,5,4]]);
     pose(part('.hiccup'),[[47,-14,9,-7,.2,0],[56,0,0,0,1],[69,6,-11,4,1.08,.9],[86,13,-27,11,1.17,0]],true);
   }
 };
 function clear(){
   clearTimeout(timer);
   cancelAnimationFrame(frame);
   for(const {node,hidden} of tracks){
     node.style.transform='';
     if(hidden)node.style.opacity='';
   }
   tracks.length=0;
   delete portrait.dataset.idle;
 }
 function act(){
   if(!bag.length){
     bag=Object.keys(actions);
     for(let i=bag.length-1;i>0;i--){
       const j=Math.floor(random()*(i+1));
       [bag[i],bag[j]]=[bag[j],bag[i]];
     }
     if(bag.at(-1)===last)bag.push(bag.shift());
   }
   last=bag.pop();
   const ms=last==='savor'||last==='stroke'?2850:2360;
   portrait.dataset.idle=last;
   pose(tail,[[21,0,1,6],[46,0,-1,-10],[70,0,0,5]]);
   actions[last]();
   const start=performance.now();
   function tick(now){
     const progress=Math.max(0,now-start)*100/ms;
     if(progress>=100){
       clear();timer=setTimeout(act,2350+random()*2150);
       return;
     }
     paint(progress);frame=requestAnimationFrame(tick);
   }
   tick(start);
 }
 return {play(on){
   if(on===enabled)return;
   enabled=on;
   if(on)timer=setTimeout(act,last?2050:850);
   else clear();
 }};
}

// 同一幅长卷，窄屏取中间两座城楼，宽屏向两侧展开江面、月色和远城。
function nightView(){
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 const use=(key,x,y,k=1)=>`<use href="#ny-${key}" transform="translate(${x} ${y}) scale(${k})"/>`;
 const lights=(x,y,w,d,count)=>`<g>
   <path d="M${x} ${y}q${w/2} ${2*d} ${w} 0" stroke="#291829" stroke-width="2" fill="none"/>
   ${repeat(count,i=>{const t=(i+.5)/count;return use('light',x+w*t,y+4*d*t*(1-t)+7,.74+i%3*.13)})}
 </g>`;
 const bank=repeat(24,i=>use('house',i*73-16,543,.6+(i*31%9)*.083));
 const towers=[[30,546,1.17],[258,546,.7],[454,537,.51],[604,549,.59],[995,549,.53],[1094,539,.32],[1245,542,.78],[1495,547,1.3]];
 // 相同颜色的水纹合在一条路径里。
 const reflections=repeat(6,k=>{
   const d=repeat(11,col=>{
     const i=col*6+k;
     return repeat(7,j=>'M'+(i*25+(j*31+i)%13-3)+' '+(557+j*j*2+((j+i)*7)%12)+'h'+((j*41+i*31)%19+2));
   });
   return `<path d="${d}" opacity="${.23+k*.055}" stroke="${k%3?'#ffa854':'#df5e39'}" stroke-width="${1+k%3}"/>`;
 });
 const lamps=['west','east'].map(side=>`<svg class="pendants ${side}" viewBox="0 0 205 355" overflow="visible">
   <path d="M-10 -6H237Q84 12 43 184L-10 217Z" fill="#651720"/>
   <path d="M-8 -10H257Q70 25 31 186L-8 208Z" fill="url(#ny-silk)" stroke="#e49a44" stroke-width="2"/>
   <path d="M-5 165Q58 18 193 -3M34 168Q60 63 174 27" fill="none" stroke="#ffca6c" opacity=".56" stroke-width="2"/>
   <g class="lantern far">${use('lantern',148,82,.57)}</g>
   <g class="lantern near">${use('lantern',45,185,1.12)}</g>
 </svg>`).join('');
 return `<svg class="panorama" viewBox="0 0 1600 960" preserveAspectRatio="none">
   <defs>
     <linearGradient id="ny-moon" x2=".3" y2="1"><stop stop-color="#ffefb3"/><stop offset=".75" stop-color="#f8a153"/><stop offset="1" stop-color="#b64a36"/></linearGradient>
     <linearGradient id="ny-water" x2="0" y2="1"><stop stop-color="#91383a"/><stop offset=".12" stop-color="#462432"/><stop offset=".44" stop-color="#0c2830"/><stop offset="1" stop-color="#051218"/></linearGradient>
     <linearGradient id="ny-silk"><stop stop-color="#430e25"/><stop offset=".3" stop-color="#ad2d25"/><stop offset=".52" stop-color="#6b1420"/><stop offset="1" stop-color="#c43122"/></linearGradient>
     <linearGradient id="ny-roof" x2=".15" y2="1"><stop stop-color="#361427"/><stop offset=".68" stop-color="#101c29"/><stop offset=".91" stop-color="#8e3928"/><stop offset="1" stop-color="#230c1e"/></linearGradient>
     <linearGradient id="ny-wall" x2="0" y2="1"><stop stop-color="#481327"/><stop offset="1" stop-color="#23182a"/></linearGradient>
     <radialGradient id="ny-bloom"><stop stop-color="#ffcc57" stop-opacity=".9"/><stop offset=".35" stop-color="#ff8527" stop-opacity=".53"/><stop offset="1" stop-color="#fc441f" stop-opacity="0"/></radialGradient>
     <radialGradient id="ny-glass" cx=".42" cy=".53" r=".56"><stop stop-color="#ffda5b"/><stop offset=".45" stop-color="#fa6325"/><stop offset=".87" stop-color="#b61820"/><stop offset="1" stop-color="#521529"/></radialGradient>
     <g id="ny-light">
       <circle r="23" fill="url(#ny-bloom)"/><rect x="-4" y="-7" width="8" height="14" rx="2" fill="#b84023"/>
       <ellipse rx="6" ry="5.8" fill="#ff8533"/><ellipse rx="3" ry="5" fill="#ffe18e"/><path d="M0 7v6" stroke="#ec6432" stroke-width="2"/>
     </g>
     <g id="ny-lantern">
       <circle r="121" fill="url(#ny-bloom)" opacity=".7"/>
       <path d="M0-390V-58M0 56V83" stroke="#e7a957" stroke-width="2.5"/>
       <path d="M0 74Q-7 74-8 113L-4 110-2 119 1 115 6 118 8 107Q7 74 0 74Z" fill="#da3824"/>
       <path d="M-3 113L-2 86M3 97L4 111" fill="none" stroke="#ffac4b"/>
       <circle cy="69" r="5" fill="#f9b036"/><circle cy="-66" r="5" fill="#b62c25" stroke="#fa9c53" stroke-width="1.6"/>
       <rect x="-22" y="-57" width="44" height="114" rx="5" fill="#491526" stroke="#e38f41" stroke-width="2"/>
       <path d="M-19-53H19M-19 53H19" stroke="#f2aa46" stroke-width="3"/>
       <rect x="-46" y="-47" width="92" height="94" rx="38" fill="url(#ny-glass)" stroke="#ffb24d" stroke-width="2"/>
       <path d="M-18-46C-47-31-47 31-18 46M-10-46C-25-17-25 17-10 46M0-46V46M10-46C25-17 25 17 10 46M18-46C47-31 47 31 18 46" fill="none" stroke="#a8291b" stroke-width="2.8" opacity=".74"/>
       <path d="M-35-35Q0-27 35-35M-36 35Q0 27 36 35M-30-40Q0-34 30-40M-30 40Q0 34 30 40" fill="none" stroke="#ffcc5f" stroke-width="1.6"/>
       <path d="M0-15L14 0 0 15-14 0Z" fill="#b72c1b" stroke="#ffdc6e" stroke-width="2"/><path d="M0-8L7 0 0 8-7 0Z" fill="#ffe279"/>
     </g>
     <g id="ny-cloud" fill="none" stroke="#ffbf6c" stroke-width="1.7" stroke-linecap="round">
       <path d="M-116 0H5C-4-34 32-45 43-24C65-44 92-24 84-7H147M-50 12H71Q103 12 102 26Q101 38 81 34H-30M-76 20H44M61 23H88M12-2C9-19 28-30 35-13Q38-3 26-5M48-9Q65-26 72-8M118 5H210M107 14H188"/>
     </g>
     <g id="ny-tier">
       <path d="M-54 1V-43H54V1Z" fill="url(#ny-wall)"/>
       ${repeat(9,i=>`<path d="M${i*11-46} -32v21" stroke="${i%4?'#ed7938':'#ffcb6d'}" stroke-width="7"/>`)}
       <path d="M-51-25H51M-51-20H51M-51-15H51" stroke="#712024" stroke-width="1.6"/>
       <path d="M-64-4H64M-66-10H66" stroke="#c47038" stroke-width="2.2"/>
       <path d="M-80-56Q-63-38-27-58L0-70 27-58Q63-38 80-56L70-39 46-33H-46L-70-39Z" fill="url(#ny-roof)"/>
       <path d="M-82-59Q-67-41-31-57L0-72 31-57Q67-41 82-59M-76-47Q-56-37 0-41Q56-37 76-47" fill="none" stroke="#ffc465" stroke-width="2"/>
       ${use('light',-65,-31,.74)}${use('light',65,-31,.74)}
     </g>
     <g id="ny-tower">
       <path d="M-73 0L-58-49H58L73 0Z" fill="#201321"/>
       ${use('tier',0,-37,1.17)}${use('tier',0,-95,.94)}${use('tier',0,-141,.71)}
       <path d="M0-187V-218M-21-196L-15-189H15L21-196" stroke="#f5a54c" stroke-width="2.6" fill="none"/>
       <path d="M1-215Q14-223 31-214L42-216 33-205Q22-199 13-205L1-203Z" fill="#d63726" stroke="#ed9144"/>
       <path d="M-13-4V-24Q0-42 13-24V-4Z" fill="#ff9751"/><circle cy="-19" r="37" fill="url(#ny-bloom)"/>
     </g>
     <g id="ny-house">
       <path d="M-43 4V-31H43V4Z" fill="#251423"/>
       ${repeat(6,i=>`<rect x="${i*13-37}" y="-23" width="8" height="14" fill="${i%5?'#fe9851':'#b9472a'}"/>`)}
       <path d="M-52-37Q-38-29-24-47H24Q38-29 52-37L43-25H-43Z" fill="#261f29" stroke="#a4452a" stroke-width="2"/>
     </g>
   </defs>
   <circle cx="1260" cy="222" r="252" fill="url(#ny-bloom)" opacity=".46"/>
   <circle cx="1260" cy="222" r="97" fill="url(#ny-moon)"/>
   <g stroke="#ffce83" fill="none"><circle cx="1260" cy="222" r="104"/><circle cx="1260" cy="222" r="113" stroke-dasharray="1 5" stroke-width="2"/></g>
   <g class="nightMist" opacity=".56">
     ${use('cloud',1137,225,.83)}${use('cloud',1402,287)}${use('cloud',180,299,1.11)}${use('cloud',425,147,.67)}
     ${use('cloud',556,368,.73)}${use('cloud',904,187,.6)}${use('cloud',764,241,.4)}${use('cloud',1051,353,.65)}
   </g>
   <path d="M0 372L121 432 177 379 209 371 248 329 283 373 322 394 364 436 408 413 434 414 498 368 518 385 540 388 622 462 661 433 677 438 725 419 757 453 803 472 896 410 922 443 958 414 988 428 1101 360 1137 385 1158 374 1212 423 1349 299 1407 366 1486 342 1600 412V562H0Z" fill="#602439" opacity=".78"/>
   <path d="M0 413L105 405 178 448 205 470 277 422 328 402 358 414 404 389 442 430 482 443 517 411 559 433 671 482 749 453 819 488 893 467 1019 431 1056 456 1102 421 1143 434 1194 380 1279 451 1309 447 1406 378 1494 414 1546 390 1600 415V551H0Z" fill="#231d31"/>
   ${bank}
   ${lights(23,381,244,63,11)}${lights(254,438,344,54,16)}${lights(603,479,390,38,17)}${lights(988,456,257,34,13)}${lights(1246,442,273,46,13)}
   ${towers.map(args=>use('tower',...args)).join('')}
   <path d="M0 543H1600V555H0Z" fill="#140e22" stroke="#ed8138" stroke-width="1.6"/>
   <path d="M0 549H1600" stroke="#ffab42" stroke-dasharray="4 11" stroke-width="4"/>
   <rect y="555" width="1600" height="405" fill="url(#ny-water)"/>
   <g stroke-linecap="round">${reflections}</g>
   <g fill="none" stroke="#986042" stroke-width="1.3" opacity=".45">
     ${repeat(10,i=>`<path d="M-80 ${684+i*12}q116 -54 224 0t224 0 224 0 224 0 224 0 224 0 224 0 224 0"/>`)}
   </g>
   <g opacity=".45">${use('cloud',119,807,1.35)}${use('cloud',392,889,.84)}${use('cloud',1178,882,1.12)}${use('cloud',1535,804,1.45)}</g>
 </svg><canvas></canvas>${lamps}`;
}

// 焰火沿半径减速、受重力下落，金屑随热气升起。限制画布像素和帧率，出牌时让出绘制时间。
function nightSparks(canvas,random){
 const ctx=canvas.getContext('2d');
 let w,h,raf=0,stamp=0,t=0,until=0,stage='';
 const motes=Array.from({length:85},()=>({
   x:random(),y:random(),phase:random()*6.28,speed:.017+random()*.058,r:.6+random()*1.55
 }));
 const shows=[];
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight;
   if(!w||!h)return;
   const ratio=Math.min(devicePixelRatio,2,Math.sqrt(1800000/(w*h)));
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
   ctx.scale(ratio,ratio);ctx.lineCap='round';
 }
 function fire(x,y,size,color,age=0){
   const rays=Array.from({length:48},(_,i)=>{
     const a=i*Math.PI/24,r=(i%2?.57:1)*(.81+random()*.25);
     return {x:Math.cos(a)*r,y:Math.sin(a)*r,life:1.55+.75*random()};
   });
   shows.push({x,y,size,color,rays,start:t-age});
 }
 function paint(show){
   const age=t-show.start,r=show.size*Math.min(w,h*.75),x=show.x*w,y=show.y*h;
   ctx.strokeStyle=show.color;
   if(age<0){
     const v=age/.6;
     ctx.globalAlpha=Math.max(0,.8+v*.8);
     ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y+v*v*r);ctx.lineTo(x,y+v*v*r+11);ctx.stroke();
     return;
   }
   const drift=s=>1-Math.exp(-s*2.2);
   const tail=Math.max(0,age-.32),a=drift(age),b=drift(tail),fall=age*age*r*.105;
   const halo=ctx.createRadialGradient(x,y,0,x,y,r);
   halo.addColorStop(0,show.color+'8c');halo.addColorStop(.42,show.color+'36');halo.addColorStop(1,show.color+'00');
   ctx.globalAlpha=Math.min(1,age*6)*Math.max(0,1-age);
   ctx.fillStyle=halo;ctx.fillRect(x-r,y-r,r*2,r*2);
   for(const ray of show.rays){
     const k=age/ray.life;
     if(k>=1)continue;
     const dx=ray.x*r,dy=ray.y*r,px=x+a*dx,py=y+a*dy+fall;
     const alpha=Math.min(1,age*7)*(1-k*k);
     ctx.globalAlpha=alpha*.83;
     ctx.lineWidth=1.9-k*1.45;ctx.beginPath();
     const tx=x+b*dx,ty=y+b*dy+tail*tail*r*.105;
     ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+px)/2,(ty+py)/2-1.8,px,py);ctx.stroke();
     ctx.beginPath();ctx.arc(px,py,2.3,0,2*Math.PI);
     ctx.fillStyle=show.color;ctx.globalAlpha=alpha*.23;ctx.fill();
     ctx.beginPath();ctx.arc(px,py,1.2,0,2*Math.PI);
     ctx.fillStyle='#fff6c0';ctx.globalAlpha=alpha;ctx.fill();
   }
 }
 function tick(now){
   raf=requestAnimationFrame(tick);
   if(now-stamp<31)return;
   t+=Math.min(now-stamp,66)/1000;stamp=now;
   if(!w||!h)return;
   ctx.clearRect(0,0,w,h);
   if(t>=until){
     const left=random()<.5,side=w>770?.105+random()*.16:.14+random()*.31;
     const top=w>770?.13+random()*.24:random()<.5?.13:.45;
     fire(left?side:1-side,top,.16+random()*.085,['#ff885c','#ffce67','#71f9df'][Math.floor(random()*3)],-.6);
     until=t+1.7+random()*1.6;
   }
   for(let i=shows.length-1;i>=0;i--){
     if(t-shows[i].start>2.3)shows.splice(i,1);
     else paint(shows[i]);
   }
   for(const m of motes){
     const x=m.x*w+Math.sin(t*1.09+m.phase)*15,y=(1-(m.y+t*m.speed)%1)*h;
     const glow=.5+.5*Math.sin(m.phase+t*1.95);
     ctx.globalAlpha=(.26+glow*.64)*Math.min(1,y/70,(h-y)/65);
     ctx.fillStyle=m.r>1.8?'#ff9846':'#ffe38a';
     ctx.beginPath();ctx.ellipse(x,y,m.r*(.3+glow*.4),m.r*1.25,.65,0,2*Math.PI);ctx.fill();
     if(m.r>1.85&&glow>.52){
       ctx.globalAlpha=(glow-.52)*.67;
       ctx.fillRect(x-4,y-.4,8,.8);ctx.fillRect(x-.4,y-5,.8,10);
     }
   }
 }
 window.addEventListener('resize',()=>{if(raf)resize()});
 return {play(on,nextStage){
   if(stage!==nextStage){
     stage=nextStage;t=0;shows.length=0;
     ctx?.clearRect(0,0,w||0,h||0);
   }
   if(!ctx||on===!!raf)return;
   if(!on){cancelAnimationFrame(raf);raf=0;return}
   if(canvas.clientWidth!==w||canvas.clientHeight!==h)resize();
   if(!t){
     const wide=w>770;
     fire(wide?.205:.38,wide?.21:.128,.2,'#ffb24c',.22);
     fire(wide?.87:.68,wide?.175:.445,.23,'#ffda78',-.18);
     fire(wide?.74:.89,wide?.32:.116,.175,'#ff845f',-.55);
     until=1.95;
   }
   stamp=performance.now()-35;
   tick(performance.now());
 }};
}
