// Original postcard illustrations. Both sizes share the same landscape and landmark.
const scenes = {
  lake:    ['#9cd9d4','#fff3ca','#f8a15b','#99bbb3','#448f87','#1e6665','#114349','#79b9aa'],
  islands: ['#72c7ee','#fff1d3','#ffc569','#79b5cc','#388aa6','#176485','#124563','#42b3bb'],
  winter:  ['#82acdd','#fbe1df','#ffaea1','#99b1cc','#6688b4','#35577f','#1e365a','#c3deef'],
  village: ['#f0ada6','#ffe5b9','#ff8f5a','#d89b81','#ae6a5c','#783e3b','#472c35','#dcab81'],
  city:    ['#b39ddb','#ffd5bb','#ff9464','#b297b4','#83649e','#574673','#303054','#a59ac7'],
  capital: ['#f4b173','#ffdda2','#ffe7a1','#df9560','#bc5947','#793537','#422c34','#dd976c'],
  peaks:   ['#79bbd4','#fedfbd','#ffb467','#839eb1','#496f8b','#345263','#183948','#6daba6'],
  tropic:  ['#70c9bd','#ffeba3','#ffa851','#94b49c','#428b80','#1a6860','#0d4143','#66c5ae'],
};
export function travelScene(trip){
 if(!trip)return 'lake';
 const s=trip.destination||trip.title||'';
 if(/岛|舟山|大连|三亚|海口|青岛|厦门|威海|海滩|冲绳|海边/.test(s))return 'islands';
 if(/滑雪|东北|冬季|长春|哈尔滨|吉林|长白山|北海.?道|雪乡/.test(s))return 'winter';
 if(/上海|香港|纽约|深圳|东京|伦敦|重庆|广州|首尔|新加坡/.test(s))return 'city';
 if(/嘉兴|乌镇|丽江|古镇|西塘|凤凰|平遥|南浔|苏州/.test(s))return 'village';
 if(/西藏|山|林芝|拉萨|青海|阿尔卑斯|新疆|川西|云南|高原|稻城/.test(s))return 'peaks';
 if(/北京|故宫|西安|洛阳|开封|南京|京都|太原/.test(s))return 'capital';
 if(/马来|印尼|吉隆坡|泰国|东南亚|越南|菲律宾|曼谷|普吉|巴厘/.test(s))return 'tropic';
 return 'lake';
}
const pine=(x,y,h,color)=>`<path d="M0 0v-10l-26 3 17-29-12 4 15-27-9 4L0-100l15 44-8-3 14 26-11-3L27-8 4-10V0Z" transform="translate(${x} ${y}) scale(${h/100})" fill="${color}"/>`;
const palm=(x,y,size)=>`<path transform="translate(${x} ${y}) scale(${size})" d="M0 0Q-2-34 13-61Q-8-60-14-46Q-9-66 9-65Q-9-74-23-63Q-15-80 13-68Q7-80-7-82Q5-89 16-69Q27-89 42-81Q26-80 21-68Q40-78 52-62Q31-69 23-64Q42-60 38-41Q31-56 17-61Q3-39 6 0Z"/>`;
const boat=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="#fffbe8" d="M0-41L-16-5H0ZM3-30V-6H14Z"/><path fill="#bd4b35" d="M-19-3H18L11 2H-12Z"/><path fill="#fff" opacity=".8" d="M-30 4H28L-5 6Z"/></g>`;

function landmark(key,c){
 const [,,,far,mid,deep,ink]=c;
 if(key==='islands')return `<path fill="${deep}" d="M320 171l30-14 5-14 24-5 18-13 46-3 28 20 45-2 28 31Z"/>
 <path fill="#fff3d8" d="M393 130l7-72h20l7 72Z"/><path fill="#d5503a" d="M398 77h24l2 15h-28ZM395 109h30l1 14h-32Z"/>
 <path opacity=".15" fill="${ink}" d="M411 58h9l7 72h-16Z"/><path fill="${ink}" d="M395 60v-5h30v5Zm3-6V39h24v15Zm-3-16 14-11V18h2v9l14 11Zm12 33v-7h5v7Zm0 35v-9h5v9Zm-2 23v-8q4-6 9 0v8Z"/>
 <path fill="#ffcd74" d="M401 42h8v10h-8zm11 0h8v10h-8Z"/><path fill="#fff2ce" d="M428 110h27v15h-27Z"/><path fill="#ba4833" d="M424 111l9-12h18l9 12Z"/>`;
 if(key==='city'){
   const city=Array.from({length:33},(_,i)=>`<path fill="${i%3?mid:deep}" d="M${155+i*12} 157v-${12+i*47%50}h${12+i%4}V157Z"/>`).join('');
   return city+`<g fill="${deep}"><path d="M370 154l6-83 20-8 8 91ZM441 156l6-102 11-9 10 111Z"/><path fill="${ink}" d="M398 157Q426 99 414 38l15-6 6 125ZM351 156V85l9-8 4 79Z"/><path fill="${ink}" d="M306 153l10-40h5l-8 40Zm19-40h4l10 40h-7Zm-9 28V67h4l1-45h2l2 45h3v74Z"/><circle cx="322" cy="67" r="9"/><circle cx="322" cy="107" r="16"/><circle cx="322" cy="44" r="4"/></g><path stroke="#ffc999" stroke-width="3" d="M308 108h28m-21-40h14m50 12h13m26-26 6 56"/>`;
 }
 if(key==='village'){
   const houses=Array.from({length:6},(_,i)=>`<g transform="translate(${i*37+284} ${i%3*6+99})"><path fill="#fef0d5" d="M0 40V0h36v40Z"/><path fill="${ink}" d="M-6 3L12-12H28l14 15ZM5 9h8v10H5Zm15 0h7v10h-7Zm0 17h8v14h-8Z"/></g>`).join('');
   return houses+`<path fill="${deep}" d="M200 163Q320 74 459 148L540 132V166H380C379 108 284 108 284 166Z"/><path fill="none" stroke="${ink}" stroke-width="3" d="M205 152Q312 65 460 137"/>`;
 }
 if(key==='capital'||key==='lake'){
   const temple=key==='capital';
   const roof=Array.from({length:temple?3:6},(_,i)=>{
    const w=temple?35+12*i:14+i*2,y=i*(temple?21:12);
    return `<g transform="translate(0 ${y})"><path fill="${temple?'#a23429':deep}" d="M-${w*.64} 0h${w*1.28}v23h-${w*1.28}Z"/><path fill="#ffd797" d="M-4 3h3v8h-3Zm7 0h3v8H3Z"/><path fill="${ink}" d="M-${w} 0Q-9 1 0 -13Q9 1 ${w} 0L${w-4} 4H-${w-4}Z"/><path stroke="#e2a35f" stroke-width="1.8" d="M-${w} 0Q0 4 ${w} 0"/></g>`;
   }).join('');
   return `<path fill="${deep}" d="M245 151Q303 143 353 122L430 107Q457 115 482 98L553 145V152Z"/><g transform="translate(394 ${temple?71:52})"><path d="M0 0v-32" stroke="${ink}" stroke-width="2"/>${roof}</g>${Array.from({length:16},(_,i)=>pine(315+i*10,145-i,18+i*17%29+(i>10?19:0),deep)).join('')}`;
 }
 if(key==='tropic')return `<g fill="${deep}">${palm(361,152,.97)}${palm(415,150,1.35)}${palm(457,151,.93)}</g><g fill="${ink}">${palm(396,150,1.08)}</g>`;
 return Array.from({length:29},(_,i)=>pine(259+i*10,146,11+i*23%25+Math.max(0,(i-13)*3),i%2?mid:deep)).join('');
}

export function travelArt(trip,compact=false){
 const key=travelScene(trip),c=scenes[key], [sky,haze,sun,far,mid,deep,ink,water]=c;
 const snow=key==='winter'||key==='peaks';
 const horizon=key==='islands'||key==='tropic';
 const viewport=compact?(snow?'209 0 240 200':'230 0 240 200'):'0 0 540 200';
 // Gradients live on the wrapper, so repeated thumbnails have no document IDs.
 return `<span class="trip-art scene-${key}" aria-hidden="true" style="--sky:${sky};--haze:${haze}"><svg viewBox="${viewport}" preserveAspectRatio="${compact?'xMidYMid slice':'xMaxYMid slice'}" focusable="false">
 <circle cx="${snow?255:302}" cy="${snow?52:68}" r="${snow?33:39}" fill="${sun}"/><circle cx="${snow?255:302}" cy="${snow?52:68}" r="${snow?26:33}" fill="#fff1b6" opacity=".72"/>
 <path fill="#fffaf0" opacity=".68" d="M126 58q19-2 32-10t23-4q8-15 29-7 12 3 20 12l38 3ZM404 42q20-11 32-7 13-12 31-6 9-1 21 8l37 5ZM184 79q19-13 31-8 14-13 34-2l8 5 54 5Z"/>
 <path fill="${far}" d="M0 130L103 61 176 115 219 91 232 94 262 79 292 108 334 69 368 93 389 86 442 99 490 72 540 92V172H0Z" opacity="${horizon?.35:.73}"/>
 ${snow?`<path fill="${mid}" d="M0 159l152-61 54 20 66-48 22 12 62-59 32 30 14-8 96 87 59 23Z"/><path fill="#fff8ee" d="M235 97l37-27 22 12 62-59 32 30 14-8 59 54-60-36 10 20-32-15-23-45-19 50-11-8-27 34-29-20Z"/><path fill="${deep}" opacity=".5" d="M356 23l-4 46-15 31 23-17 8 19 30 12-21-37Z"/>`:''}
 <path fill="${mid}" opacity=".75" d="M0 131Q57 149 141 103T259 129L289 121Q323 93 351 120L384 128Q436 96 443 106L539 66V174H0Z"/>
 <path fill="${water}" d="M0 141H540V200H0Z"/><path fill="#fffbdc" opacity=".8" d="M0 141H540L340 143ZM238 146H348L302 149ZM269 154H340L310 156ZM276 160H339L282 162ZM248 170H317L274 172ZM344 166H408L382 169ZM206 180H314L245 182ZM313 188H411L357 190Z"/>
 <path fill="${deep}" d="M0 151L109 99Q146 100 192 130L255 151ZM284 154L362 139Q425 124 540 106V154Z"/>
 ${landmark(key,c)}
 <path fill="${ink}" d="M0 200V120Q106 121 164 161L244 181L170 191H306L339 200ZM540 200H331L373 184L407 180Q468 161 540 114Z"/>
 ${!horizon?Array.from({length:9},(_,i)=>pine(449+11*i,179-i*3,39+i*43%48,ink)).join(''):''}
 ${boat(258,167,.59)}${boat(319,183,.9)}
 <path d="M222 31q6-1 10 4 2-7 9-8m11 16q4-1 7 3 2-5 7-6m-75-18q4 0 8 4 3-7 9-7" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
 </svg></span>`;
}
