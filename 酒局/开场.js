'use strict';

// 开场是一张有前后景的酒桌。人物沿用桌上的立绘，只复制人物组，保留全页唯一的渐变和纹样。
function banquetIntro({$,media,reduced}){
 const box=$('intro'),scene=$('introScene'),sound=$('introSound'),skip=$('introSkip');
 const opening=media.voices.courtesy,toast=media.voices.big;
 const first=570,second=first+(opening?.ms||1570)+190;
 const land=second+1260,duration=Math.max(land+1350,second+(toast?.ms||1680)+850);
 let frame=0,then=0,complete,spoken=false,parts,head,arm,small,marks,drops;
 const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 function draw(){
   scene.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 680" overflow="visible">
   <defs>
    <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#0b2729"/><stop offset=".36" stop-color="#4b7770"/><stop offset=".68" stop-color="#e8ab6a"/><stop offset="1" stop-color="#99563c"/></linearGradient>
    <linearGradient id="halo" x2=".15" y2="1"><stop stop-color="#ffedb2"/><stop offset=".47" stop-color="#ffcd77"/><stop offset="1" stop-color="#d45731"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#ffb750" stop-opacity=".62"/><stop offset="1" stop-color="#ff903f" stop-opacity="0"/></radialGradient>
    <linearGradient id="cloudInk" x2="0" y2="1"><stop stop-color="#275c59"/><stop offset="1" stop-color="#0c3332"/></linearGradient>
    <linearGradient id="scroll" x2="0" y2="1"><stop stop-color="#082322" stop-opacity="0"/><stop offset=".19" stop-color="#092420" stop-opacity=".83"/><stop offset=".75" stop-color="#081f1d"/><stop offset="1" stop-color="#091d1c"/></linearGradient>
    <linearGradient id="lacquer" x2=".93" y2=".27"><stop stop-color="#5c1b19"/><stop offset=".22" stop-color="#b52d1b"/><stop offset=".48" stop-color="#e15827"/><stop offset=".76" stop-color="#a12415"/><stop offset="1" stop-color="#4e1616"/></linearGradient>
    <linearGradient id="goldLeaf" x2="0" y2="1"><stop stop-color="#fff4be"/><stop offset=".51" stop-color="#ffdc8a"/><stop offset="1" stop-color="#e69b48"/></linearGradient>
    <g id="tower">
      <path d="M-42 0V-31H-30V-55H-18V-77H18V-55H30V-31H42V0ZM-1-86V-111H1V-86Z"/>
      <path d="M-68-43Q-59-33-35-39L0-57L35-39Q61-33 68-43Q62-31 50-28H-50Q-62-31-68-43M-47-65Q-43-56-27-60L0-79L27-60Q43-56 47-65Q44-54 36-52H-36Q-44-54-47-65M-34-85Q-19-74 0-100Q19-74 34-85Q28-75 22-73H-22Q-28-75-34-85"/>
      <path d="M-26-24V-18M-18-24V-18M-9-24V-18M2-24V-18M16-24V-18M25-24V-18M-15-48V-43M-8-48V-43M7-48V-43M15-48V-43M-4-70V-66M5-70V-66" stroke="#ffcc77" stroke-width="3"/>
    </g>
    <g id="lantern">
      <circle r="60" fill="url(#glow)"/><path d="M0-325V-23M0 24V47" stroke="#e9ac65" stroke-width="2"/>
      <rect x="-11" y="-24" width="22" height="48" rx="2" fill="#301d19" stroke="#e7b96f"/>
      <ellipse rx="19" ry="21" fill="url(#lacquer)" stroke="#ffb255" stroke-width="1.7"/>
      <path d="M-7-20Q-19 1-7 19M7-20Q19 1 7 19M0-19V19" fill="none" stroke="#ffcf71" stroke-width="1.4"/>
      <path d="M-9-19H9M-9 19H9" stroke="#ffd56b" stroke-width="2"/>
      <path d="M0 29Q-4 31-4 49L-1 46L1 50L4 48Q4 33 0 29" fill="#cc4527"/>
      <circle cy="28" r="2.6" fill="#ffcd64"/>
    </g>
    <path id="swallow" d="M-12 0Q-6-3 0 3Q7-3 15-3Q5 0 0 7Q-5 2-12 0"/>
    <g id="brassCloud" fill="none" stroke="#f3cd88" stroke-width="1.5" stroke-linecap="round">
      <path d="M-60 9H60Q77 9 77-3A11 11 0 0 0 56-8Q47-30 30-18Q20-13 21-5H0A7 7 0 1 0 0 9"/>
      <path d="M-20 1H30Q26-13 39-13Q50-13 49-2H40M33 16H116M66 23H94"/>
    </g>
   </defs>
   <rect x="-1800" y="-540" width="4000" height="500" fill="#0b2729"/>
   <rect x="-1800" y="-40" width="4000" height="500" fill="url(#dusk)"/>
   <circle cx="195" cy="245" r="254" fill="url(#glow)"/>
   <g data-part="sun">
    <circle cx="195" cy="242" r="146" fill="url(#halo)"/>
    <circle cx="195" cy="242" r="152" fill="none" stroke="#f8d892" stroke-width="1"/>
    <circle cx="195" cy="242" r="158" fill="none" stroke="#efc780" stroke-opacity=".43" stroke-dasharray="1 4"/>
   </g>
   <g data-part="mist">
     <use href="#brassCloud" transform="translate(-5 199) scale(1.04)" opacity=".76"/>
     <use href="#brassCloud" transform="translate(415 174) scale(-.96 .96)" opacity=".84"/>
     <use href="#brassCloud" transform="translate(-215 133) scale(1.4)" opacity=".34"/>
     <use href="#brassCloud" transform="translate(560 238) scale(1.4)" opacity=".46"/>
     <path d="M-390 228H102M-136 162H67M253 146H474M282 222H526M244 213H329" fill="none" stroke="#ffdeb1" opacity=".28" stroke-width="2"/>
   </g>
   <g fill="#3b6158" data-part="birds">
     <use href="#swallow" x="252" y="105"/><use href="#swallow" transform="translate(271 126) scale(.73)"/>
     <use href="#swallow" transform="translate(221 93) scale(.52)"/>
   </g>
   <path fill="#47746b" opacity=".82" d="M-1800 135H-530L-270 282L-173 231L-155 224L-139 202L-124 210L-110 203L-80 237L-30 246L-7 262L45 233L64 247L77 244L101 266L184 306L268 264L298 269L346 232L369 244L398 221L408 228L421 217L439 207L460 186L489 216L505 213L608 267L900 145H2200V412H-1800Z"/>
   <path fill="#ffa36a" opacity=".6" d="M-400 318Q-189 270 10 303Q79 327 191 286Q301 267 468 286L813 316V351H-400Z"/>
   <g fill="url(#cloudInk)">
    <path d="M-1800 275L-540 201L-422 256L-338 212L-291 226L-250 245L-207 261L-167 297L-100 267L-81 281L-70 295L-49 285L-5 311L17 298L63 284L129 350L180 337L298 313L334 301L356 310L408 274L441 276L463 244L491 260L534 301L579 288L685 217L755 237L1940 223V420H-1800Z"/>
   </g>
   <g fill="#123934"><use href="#tower" transform="translate(369 327) scale(.72)"/><use href="#tower" transform="translate(-26 346) scale(.93)"/><use href="#tower" transform="translate(-173 312) scale(.46)"/><use href="#tower" transform="translate(534 324) scale(.8)"/></g>
   <path d="M-1800 301H-395L-145 345L-44 317L11 331L41 337L121 375L249 363L371 317L451 312L616 355L990 324H2190V507H-1800Z" fill="#0a2c2b"/>
   <g data-part="lampL"><use href="#lantern" transform="translate(32 75) scale(.91)"/></g>
   <g data-part="lampR"><use href="#lantern" transform="translate(359 126) scale(.74)"/></g>
   <path d="M17 454L24 402L322 382L369 454Z" fill="#0d4438" stroke="#092120" stroke-width="4"/>
   <g transform="translate(-16 114) scale(2.19)"><g data-part="hero"></g></g>
   <g data-part="name" transform="translate(32 159)">
    <g transform="rotate(-4)" fill="#ac301e"><rect x="-13" y="-32" width="26" height="64" rx="4" stroke="#ffda82" stroke-width="1.5"/><rect x="-10.5" y="-29" width="21" height="58" rx="2" fill="none" stroke="#f4a256"/>
    <text font-family="var(--serif)" font-weight="bold" font-size="17" text-anchor="middle" fill="#ffebba"><tspan x="0" y="-9">关</tspan><tspan x="0" y="8">云</tspan><tspan x="0" y="25">长</tspan></text></g>
   </g>
   <path d="M-2000 443H2190V635H-2000" fill="#542c20"/><path d="M-2000 443H2190M-1600 464H1515" stroke="#c98851" stroke-width="2.7"/>
   <path d="M-395 454H650M0 478H77M310 472H792M0 498H440" stroke="#e9a655" opacity=".6"/>
   <rect x="-1800" y="438" width="4000" height="260" fill="url(#scroll)"/>
   <ellipse data-part="shadow" cx="195" cy="468" rx="147" ry="17" fill="#031413"/>
   <g data-part="bowl">
    <g stroke="#30241f" stroke-width="4" stroke-linejoin="round">
     <path d="M151 440L147 463Q195 479 243 463L239 440Z" fill="url(#lacquer)"/>
     <path d="M146 456Q195 470 244 456L245 464Q195 481 145 464Z" fill="url(#metal)" stroke-width="2.5"/>
     <path d="M65 371Q83 459 195 457Q307 459 325 371Z" fill="url(#lacquer)"/>
     <path d="M78 398Q195 437 312 398L302 413Q201 449 87 413Z" fill="#193d36" stroke-width="2"/>
     <path d="M81 397Q195 435 309 397M87 414Q195 451 303 414" fill="none" stroke="#f3bd62" stroke-width="3"/>
     <path d="M64 365Q47 364 50 375Q56 392 105 397Q200 417 287 397Q331 391 340 375Q343 364 326 365Z" fill="url(#metal)"/>
     <ellipse cx="195" cy="366" rx="145" ry="31" fill="url(#goldLeaf)"/>
     <ellipse cx="195" cy="366" rx="129" ry="23" fill="#7f2a1d" stroke-width="2.5"/>
    </g>
    <ellipse cx="195" cy="370" rx="122" ry="18" fill="#ef9b37"/>
    <ellipse data-part="ripple" cx="195" cy="369" rx="96" ry="13" stroke="#ffe490" fill="none" stroke-width="2.2"/>
    <path d="M106 369Q159 346 276 361Q194 354 138 367M206 380L268 373L254 378Z" fill="#ffe7a2"/>
    <path d="M102 409L112 408L114 416L124 412L126 421L137 415L140 423L151 418L154 427L164 421L168 429M288 409L278 408L276 416L266 412L264 421L253 415L250 423L239 418L236 427L226 421L222 429" fill="none" stroke="#f7c76b" stroke-width="2.7" stroke-linejoin="round"/>
    <path d="M195 399L221 423L195 447L169 423Z" fill="#133f39" stroke="#ffd27a" stroke-width="3"/>
    <path d="M195 409L209 423L195 437L181 423Z" fill="url(#goldLeaf)"/><path d="M195 417L201 423L195 429L189 423Z" fill="#bb2e19"/>
   </g>
   <g data-part="splash" fill="#ffc95e" stroke="#fff0bc" stroke-width="1.25">
    <path d="M115 367Q74 352 73 326Q80 339 93 336Q98 334 94 320Q132 366 152 367ZM277 367Q314 351 321 318Q306 333 300 330Q292 329 302 314Q267 351 252 353Q245 355 240 349L238 363Z"/>
   </g>
   <g data-part="drops">${sequence(18,i=>`<ellipse rx="${1.8+i%4}" ry="${2.8+i%5}" fill="${i%3?'#ffcd62':'#fff0bc'}"/>`)}</g>
   <g data-part="speech" text-anchor="middle">
    <text x="195" y="546" fill="#fff0bd" font-size="28" font-weight="bold" letter-spacing="1.5" font-family="var(--serif)">我是不会客气的。</text>
    <path d="M84 568H172M218 568H306" stroke="#c79a5c"/>
    <path d="M187 568L195 564L203 568L195 572Z" fill="#eab666"/>
   </g>
   <g data-part="call" fill="#ffecb1" font-family="var(--serif)" text-anchor="middle" font-size="52" font-weight="bold"><text x="195" y="555">来！</text></g>
   ${lettering()}
   </svg>`;
   parts=Object.fromEntries([...scene.querySelectorAll('[data-part]')].map(el=>[el.dataset.part,el]));
   const model=$('portrait').querySelector(':scope > g').cloneNode(true);
   head=model.querySelector('#heroHead');arm=model.querySelector('#toastArm');
   head.removeAttribute('id');arm.removeAttribute('id');
   small=arm.ownerDocument.createElementNS('http://www.w3.org/2000/svg','g');
   // 酒爵在掌心后方，取出时保留手指和袖口。
   for(const node of [...arm.children].slice(1,5))small.append(node);
   arm.insertBefore(small,arm.children[1]);
   parts.hero.append(model);
   marks=[...parts.title.children].map(el=>({el,origin:el.getAttribute('transform')}));
   drops=[...parts.drops.children];
 }
 // 手写的三个落款字，用路径保留移动设备上的笔形。
 function lettering(){
   return `<g data-part="title" fill="url(#goldLeaf)" stroke-linejoin="round">
    <g transform="translate(28 495) rotate(-6 51 46)">
     <path d="M3 27Q17 26 32 20L38 24L33 29L3 36L0 30ZM18 3Q25 3 31 9L28 14L24 80Q24 89 16 94L4 78L13 81Q16 81 16 74L21 12Z"/>
     <path d="M1 54Q19 50 40 37Q31 51 5 64L1 62ZM54 0L65 4L61 11L76 8L85 14L80 17L64 34L56 34L69 15L57 18Q44 34 32 34Q45 24 54 0Z"/>
     <path d="M36 32L45 34L80 28L89 34L85 39L82 56L74 58L76 36L46 40L44 59L36 61ZM28 58Q55 54 93 49L99 55L91 57L30 65Z"/>
     <path d="M56 38L68 40L65 47Q59 82 24 94Q52 76 56 38ZM62 58Q71 70 101 81L86 90Q68 76 61 62Z"/>
    </g>
    <g transform="translate(136 494) rotate(3 50 50)">
     <path d="M2 38Q27 36 79 24L91 25L99 32Q69 32 9 46L2 42ZM46 1Q55 1 63 11L59 17Q52 68 31 82Q18 91 1 96Q36 76 43 45Q51 11 46 1ZM55 39Q65 59 103 78L88 89Q62 70 52 44Z"/>
    </g>
    <g transform="translate(240 488) rotate(-5 51 47)">
     <path d="M13 19L70 8L78 13L69 16L17 25ZM4 34L82 17L90 23L84 25L9 40ZM37 2L43 0L50 5Q51 34 80 45L88 31L89 55Q80 64 61 48Q43 34 37 2Z"/>
     <path d="M68 25L78 30Q49 51 12 55Q51 43 68 25ZM60 0L73 2L70 9L60 7Z"/>
     <path d="M13 57L22 59L70 51L79 58L73 82L64 83L69 59L23 66L25 84L17 86ZM31 63L40 60L40 84L33 85ZM49 60L57 58L55 83L47 83Z"/>
     <path d="M0 86Q47 79 93 77L101 85Q47 85 7 94Z"/>
    </g>
    <g transform="translate(342 492) rotate(11)"><path d="M8 6Q13-1 23 4L22 15L13 53L8 62L5 56ZM4 72L13 71L17 78L9 88L0 83Z" fill="#ff6331"/></g>
   </g>`;
 }
 const clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>1-(1-x)**3;
 const move=(el,x,y)=>el.setAttribute('transform','translate('+x+' '+y+')');
 const alpha=(el,k)=>el.setAttribute('opacity',clamp(k));
 const around=(el,x,y,k)=>el.setAttribute('transform',`translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`);
 function paint(t){
   const p=parts,still=reduced(),r=(a,b)=>still?Number(t>=a):clamp((t-a)/(b-a));
   const came=ease(r(0,640)),lift=r(first-90,first+570),pour=r(second-100,second+350);
   const gone=r(second+395,second+720),drop=r(land-422,land);
   const hit=t-land,settle=still||hit<0?0:Math.sin(hit*.033)*Math.exp(-hit/113);
   const swell=still?0:Math.sin(t*.0029);
   scene.style.opacity=Math.min(ease(r(0,360)),1-r(duration-235,duration));
   $('introTime').style.transform='scaleX('+t/duration+')';
   around(p.sun,195,242,.88+.12*came);
   move(p.birds,still?0:t*.012-20,-came*14);move(p.mist,still?0:21-t*.008,0);
   p.lampL.setAttribute('transform',`rotate(${swell*3} 32 0)`);
   p.lampR.setAttribute('transform',`rotate(${-swell*3.7} 359 0)`);
   move(p.hero,settle*2,(1-came)*36+settle*4+swell*1.2);
   const nod=still?0:Math.sin(lift*6.28)*5+Math.sin(pour*3.14)*-6+settle*4;
   head.setAttribute('transform',`rotate(${nod+1.5*swell} 89 94)`);
   p.hero.dataset.face=t<first+70?'stern':t<second?'smile':t<land?'raised':'smile';
   const angle=still?0:-lift*9-pour*16+gone*37;
   arm.setAttribute('transform',`rotate(${angle} 134 138)`);
   small.setAttribute('transform',`translate(${gone*113} ${-gone*93+gone*gone*85}) rotate(${gone*132} 149 94)`);
   alpha(small,1-gone*gone);alpha(p.name,came);
   alpha(p.speech,r(first-185,first+45)*(1-r(second-205,second-60)));
   move(p.speech,0,(1-ease(r(first-185,first+85)))*13);
   alpha(p.call,r(second-70,second+60)*(1-r(second+400,second+622)));
   around(p.call,195,535,.76+ease(r(second-70,second+123))*.24);

   // 大盏从镜头前落桌。下落位移随时间的平方增长，触桌后酒花沿抛物线溅出。
   alpha(p.shadow,drop*.82);alpha(p.bowl,r(land-422,land-263));
   const scale=1.24-.24*drop,fall=92*(drop*drop-1),slide=(1-drop)**2*327;
   p.bowl.setAttribute('transform',`translate(${195+slide} ${465+fall}) rotate(${(1-drop)*-8}) scale(${scale+settle*.035} ${scale-settle*.067}) translate(-195 -465)`);
   around(p.ripple,195,369,.76+((t<land||still)?0:.38*(hit%669)/669));
   const rise=r(land,land+160),fade=r(land+115,land+471);
   alpha(p.splash,still?0:rise-fade);around(p.splash,195,368,.73+rise*.27);
   if(!still&&hit>=0&&hit<=960){
     alpha(p.drops,1);
     drops.forEach((el,i)=>{
       const u=clamp(hit/(456+i%5*103)),dir=i%2?1:-1;
       const x=195+dir*(59+(i*33)%64+u*(27+i*7%56)),y=367-u*(1-u)*(204+(i*85)%326);
       move(el,x,y);alpha(el,1-u**3);
     });
   }else alpha(p.drops,0);
   for(let i=0;i<marks.length;i++){
     const start=second+[600,967,1240,1330][i],f=ease(r(start,start+180));
     const {el,origin}=marks[i],cx=i===3?12:50;
     alpha(el,f);
     el.setAttribute('transform',origin+` translate(${cx} 48) scale(${1.48-.48*f}) translate(${-cx} -48)`);
   }
 }
 function tick(now){
   if(!box.open)return;
   const t=now-then;
   if(t>=duration){finish();return}
   for(const cue of cues){
     if(cue.played||cue.at>t)continue;
     cue.played=true;
     if(cue.text)$('introLine').textContent=cue.text;
     if(!spoken||t-cue.at>400)continue;
     if(cue.line)media.playVoice(cue.line);
     else media.sfx(cue.sound);
   }
   paint(t);frame=requestAnimationFrame(tick);
 }
 let cues=[];
 function roll(audible){
   cancelAnimationFrame(frame);
   spoken=audible;
   sound.hidden=spoken||!media.enabled||!media.voiceLevel||!media.volume;
   box.classList.toggle('soundInvite',!sound.hidden);
   $('introLine').textContent='';
   cues=[
     {at:240,sound:'glass'},
     {at:first,line:'courtesy',text:'我是不会客气的。'},
     {at:second,line:'big',text:'来，换大盏！'},
     {at:second+401,sound:'sweep'},
     {at:land,sound:'thud'},
     {at:land+80,sound:'pour'}
   ];
   // 没有用户手势时先播字幕。点按后从第一句开始，不会半截才出声。
   const now=performance.now();then=now-(audible?225:0);tick(now);
 }
 function finish(resume=true){
   if(!box.open)return;
   cancelAnimationFrame(frame);
   if(spoken)media.stopVoice();
   box.close();
   const callback=complete;complete=null;
   if(resume)callback?.();
 }
 function start(done){
   if(box.open)finish(false);
   if(!parts)draw();
   complete=done;
   box.showModal();roll(media.unlocked);
   (sound.hidden?skip:sound).focus({preventScroll:true});
 }
 box.addEventListener('cancel',e=>{e.preventDefault();finish()});
 box.addEventListener('click',e=>{
   e.preventDefault();e.stopPropagation();media.unlock();
   if(e.target.closest('#introSkip'))finish();
   else if(!sound.hidden){roll(true);skip.focus({preventScroll:true})}
 });
 return {start,finish};
}
