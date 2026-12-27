'use strict';
// 原帧始终静置在 SVG 裁剪窗里。运动的酒器、印记和道具有自己独立的层。
function banquetArt(){
 const urls=new Map(),stock=window.SGSTILLS||{};
 let id=0;
 function picture(key,cls=''){
   const item=stock[key];
   if(!item)return '';
   const {d,add,orig}=item;
   const detail={SG006:[366,16,326,345],SG006ask:[340,12,342,369],SG002:[388,0,497,453],SG001:[220,2,460,444],SG036:[309,0,513,469],SG026:[211,0,419,436],SG164:[249,52,541,497]};
   const box=!cls&&detail[key]||item.box;
   if(!urls.has(key)){
     const raw=atob(item.url.split(',')[1]),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     urls.set(key,URL.createObjectURL(new Blob([bytes],{type:item.url.split(';')[0].slice(5)})));
   }
   const clip='mask'+(++id);
   const crop='<clipPath id="'+clip+'Box"><rect x="'+box[0]+'" y="'+box[1]+'" width="'+box[2]+'" height="'+box[3]+'"/></clipPath>';
   return '<svg aria-hidden="true" data-picture="'+key+'" class="print '+cls+'" viewBox="'+box.join(' ')+'" preserveAspectRatio="xMidYMax meet"><defs>'+crop+'<clipPath id="'+clip+'"><path clip-rule="evenodd" d="'+d+'"/>'+(add?'<path d="'+add+'"/>':'')+'</clipPath></defs><g clip-path="url(#'+clip+'Box)"><image width="'+orig[0]+'" height="'+orig[1]+'" href="'+urls.get(key)+'" preserveAspectRatio="none" clip-path="url(#'+clip+')"/></g></svg>';
 }
 const shapes={
  rice:'<ellipse cx="49" cy="80" rx="43" ry="7" fill="#301706" opacity=".4"/><path d="M10 53Q11 25 25 23L27 15Q47 9 68 15L70 23Q86 29 89 52L82 60 12 60Z" fill="#64291d"/><ellipse cx="48" cy="17" rx="21" ry="5" fill="#a9532e" stroke="#ffd998"/><path d="M18 38Q22 30 31 27M69 27Q77 34 77 40M11 47Q51 33 87 47" fill="none" stroke="#c78550"/><path d="M7 52Q50 38 91 52L91 58Q53 70 7 58Z" fill="#c46933" stroke="#ffc87e"/><ellipse cx="48" cy="57" rx="42" ry="6.4" fill="#351614"/>',
  fork:'<path d="M43 90V53L17 40 12 18 10 4 22 22 24 34 43 39 43 11 48 2 54 11 54 39 74 34 76 21 87 3 84 22 80 40 53 53 53 90Z" fill="#d9dcc6"/><path d="M48 5L48 46 51 40M19 26L21 37 37 44M60 44L77 37 81 23" fill="none" stroke="#8f8b6d"/><path d="M41 56H55V94H41Z" fill="#763623"/><path d="M40 52H56V62H40Z" fill="#e8b974"/>',
  sword:'<path d="M43 70L41 18 48 1 55 18 53 70Z" fill="#faffef"/><path d="M48 5L51 18V68L47 68Z" fill="#87a7a4" stroke="none"/><path d="M43 70H53V94H43Z" fill="#8e3428"/><path d="M26 66H70L64 74H52L48 78 44 74H30Z" fill="#efbc69"/><path d="M42 89H54V96H42Z" fill="#e8ac42"/>',
  flag:'<path d="M19 8L23 3 28 8V92H19Z" fill="#ab834e"/><path d="M28 11Q48 2 65 13L89 15 78 35 88 53 59 49Q37 41 28 52Z" fill="#b43822" stroke="#f9bd71"/><path d="M34 18Q46 11 61 19L78 20 72 34 77 45 58 41Q41 35 34 42Z" stroke="#fab965" fill="none" stroke-width="1.5"/><text x="52" y="36" font-size="21" font-family="serif" text-anchor="middle" stroke="none" fill="#fff4d5">关</text>',
  scroll:'<path d="M16 20H81V76H16Z" fill="#f5dc9d"/><path d="M11 12H23V85H11ZM73 12H85V85H73Z" fill="#966035"/><path d="M9 14H25V21H9ZM71 14H87V21H71ZM9 75H25V82H9ZM71 75H87V82H71Z" fill="#f6c875"/><path d="M33 30V59M44 30V66M56 30V46M64 30V55" stroke="#875239" fill="none"/><path d="M52 54H65V67H52Z" fill="#ad3c23"/>',
  plum:'<path d="M49 58Q61 17 80 14Q60 18 40 38" fill="none" stroke="#6f5327" stroke-width="5"/><path d="M60 23Q15 32 12 8Q39 5 60 23Z" fill="#388657"/><circle cx="30" cy="49" r="22" fill="#bfcf5a"/><circle cx="67" cy="54" r="21" fill="#8ab040"/><circle cx="45" cy="68" r="20" fill="#d3d364"/><path d="M17 45Q18 38 25 36M36 62Q39 56 43 57M62 45L68 41" fill="none" stroke="#fff4bd" stroke-width="4"/>',
  arrow:'<path d="M9 44H68L65 36 94 48 65 60 68 52H9Z" fill="#e7d9b9"/><path d="M3 33H21L33 46H14ZM3 63H21L33 50H14Z" fill="#b24229"/>',
  fire:'<path d="M21 82Q0 64 21 31L31 46Q50 31 39 3Q67 16 65 45L79 29Q101 65 74 84Q52 100 21 82Z" fill="#e94b18" stroke="#ffc564"/><path d="M29 75Q25 67 36 52L44 65 53 37Q76 62 68 74Q54 95 29 75Z" fill="#ffd65c" stroke="#fee18c"/>',
  bowl:'<ellipse cx="48" cy="74" rx="25" ry="6" fill="#a26a37"/><path d="M7 36Q12 70 48 72Q83 70 89 36Z" fill="#dfab66"/><ellipse cx="48" cy="36" rx="41" ry="16" fill="#fff1ca"/><ellipse cx="48" cy="37" rx="35" ry="12" fill="#f1b749" stroke="#b57d47"/><path d="M16 54Q43 71 81 54" fill="none" stroke="#64331d" stroke-width="4"/>',
  brush:'<path d="M19 69Q14 82 3 91Q37 90 42 71L33 61Z" fill="#17221c"/><path d="M24 64L79 6Q91 1 90 17L38 74Z" fill="#b46d34"/><path d="M29 57L42 68 47 62 34 51Z" fill="#efd18b"/>',
  fan:'<path d="M47 86L2 36Q8 12 44 10Q80 11 94 35L51 86Z" fill="#e6cb8c"/><path d="M49 84L15 24M49 84L32 16M49 84L48 12M49 84L68 16M49 84L84 27" fill="none" stroke="#bd8b58" stroke-width="2"/><path d="M47 86L2 36M51 86L94 35" stroke="#684025" stroke-width="6"/><circle cx="49" cy="85" r="5" fill="#e2953d"/>',
  scale:'<path d="M46 80V19H50V80M23 84H73M9 25H87" fill="none" stroke="#efc686" stroke-width="6"/><path d="M17 25L2 57H31ZM79 25L64 57H94Z" fill="none" stroke="#f5d597"/><path d="M2 57H31Q17 77 2 57ZM64 57H94Q79 77 64 57Z" fill="#cd944a"/><circle cx="48" cy="22" r="8" fill="#ac3226"/>',
  horse:'<path d="M21 87Q46 64 34 44L18 58 4 47 25 20 23 6 35 12 48 4 46 12Q80 19 87 75L74 85Z" fill="#b56838" stroke="#f0c88d"/><circle cx="30" cy="26" r="2" fill="#1c2c24"/><path d="M47 14L72 38 78 66M9 44L17 50 42 37" fill="none" stroke="#492d22" stroke-width="4"/>',
  seal:'<path d="M14 13H82V82H14Z" fill="#a42e1d" stroke="#ffdc9c" stroke-width="4"/><path d="M20 19H76V76H20Z" fill="none" stroke="#ffdc9c" stroke-width="2"/><text x="48" y="64" text-anchor="middle" font-family="serif" font-size="48" fill="#ffefc8" stroke="none">令</text>'
 };
 shapes.stove='<path d="M20 53H76L80 84L70 89H26L16 84Z" fill="#406953" stroke="#e9ba70"/><path d="M30 84Q28 71 42 65L45 75Q56 60 50 54Q76 75 62 84Z" fill="#ec632b"/><path d="M42 85Q37 80 48 74L53 79L55 72Q62 82 55 85Z" fill="#ffeb9d" stroke="none"/><path d="M9 28Q48 14 87 28Q85 60 48 60Q11 59 9 28" fill="#b87335"/><ellipse cx="48" cy="28" rx="38" ry="11" fill="#efb450" stroke="#ffedaa"/><path d="M23 25L30 20 45 26L37 34ZM51 28L62 18L74 23L68 34Z" fill="#a3441e"/>';
 shapes.desk='<path d="M10 38L19 63L84 33L76 10Z" fill="#87522d"/><path d="M13 37L73 14L77 23L15 46Z" fill="#e8aa56"/><path d="M21 61L28 58L39 82L31 86ZM70 37L79 33L90 58L82 61Z" fill="#b97534"/>';
 const tool={table:'desk',cover:'rice',fork:'fork',flag:'flag',letter:'scroll',sour:'plum',sword:'sword',median:'sword',bare:'sword',pain:'sword',seal:'sword',middle:'arrow',listen:'sword',doctor:'plum',edit:'brush',paper:'scroll',oath:'brush',book:'fire',fire:'fire',water:'fire',mild:'scale',half:'horse',wind:'fan',swap:'fan',eat:'bowl',love:'bowl',wine:'bowl',zhao:'bowl',big:'bowl',deer:'stove',honey:'bowl',spring:'scroll',guess:'flag',joke:'bowl',back:'scroll',bird:'fan',far:'flag',create:'brush',shark:'fan',heart:'bowl',duck:'plum',marry:'scale',calm:'fan',assist:'scroll'};
 function prop(op,cls=''){
   const which=tool[op]||op;
   return '<svg class="prop '+cls+'" aria-hidden="true" viewBox="0 0 96 96" fill-rule="evenodd" stroke="#4b2b19" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">'+(shapes[which]||shapes.seal)+'</svg>';
 }
 function print(x,cls=''){
   if(!x)return '';
   // null 是清单中尚未到达的图片。没有列入清单的牌始终使用道具图标。
   const pending=stock[x.id]===null?' data-await-picture="'+x.id+'"':'';
   return '<span aria-hidden="true" class="plate '+cls+'"'+pending+'>'+(picture(x.id)||prop(x.op))+'</span>';
 }
 return {picture,print,prop,has:key=>!!stock[key]};
}

