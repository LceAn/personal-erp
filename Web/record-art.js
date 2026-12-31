// Original illustrations for blank ledgers. The drawings contain no sample balances or personal data.
const shades={
  sand:['#e79738','#9e5325','#ffcf78'], blue:['#5e8edc','#31588c','#a7cdfa'],
  coral:['#e17660','#9c473c','#ffc6aa'], rose:['#dd6885','#92385c','#ffaac0'],
  jade:['#3ba48c','#196458','#8ddbc1'], iris:['#8270d1','#4e428f','#c7baf5'],
  ink:['#546779','#2e4055','#9db6cc']
};
const tones={
  docs:'sand',cover:'blue',health:'coral',meds:'jade',loan:'coral',gift:'rose',pet:'sand',
  sim:'jade',invest:'jade',recurring:'coral',receipts:'iris',books:'blue',film:'ink',game:'iris',
  inventory:'sand',components:'jade',garage:'blue',dusk:'iris',accounts:'coral',debit:'blue',
  virtual:'jade',perks:'iris',hobbies:'blue',habit:'blue',meal:'coral'
};
const paper='var(--rd-paper)',ink='var(--rd-ink)',accent='var(--rd-accent)',soft='var(--rd-pale)',shade='var(--rd-deep)';
const gold='#ffbd50',cream='#ffedc5',red='#ed735f',thin='var(--rd-stroke)';
const r=(x,y,w,h,radius,color=accent)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}"/>`;
const c=(x,y,s,color=accent)=>`<circle cx="${x}" cy="${y}" r="${s}" fill="${color}"/>`;
const path=(d,color=accent)=>`<path d="${d}" fill="${color}"/>`;
const line=(d,color=ink,width=4)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const group=(content,transform)=>`<g transform="${transform}">${content}</g>`;
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const tilt=(angle,content)=>group(content,`rotate(${angle} 130 90)`);
const place=(x,y,s,content)=>group(content,`translate(${x} ${y}) scale(${s})`);
const coin=(x,y,s=1)=>place(x,y,s,c(0,4,24,'#ba711e')+c(0,0,24,gold)+c(0,0,20,cream)+c(0,0,17,gold)+line('M-8-8 0 0 8-8M0 0v11M-7 1H7M-7 7H7','#ad651e',3));
const star=path('M0-14 4-5 14-4 7 3 9 13 0 8-9 13-7 3-14-4-4-5Z',cream);
const heart=path('M0 23C-61-14-17-47 0-22 17-47 61-14 0 23Z');
const check=line('m-11 0 8 8 16-17',paper,6);
const rings=(x,y)=>c(x,y,23,shade)+c(x,y-2,22,accent)+c(x,y-2,16,soft)+c(x,y-2,11,shade)+c(x-4,y-6,4,paper);
const cross=r(-6,-18,12,36,3,paper)+r(-18,-6,36,12,3,paper);
const phone=r(83,19,81,136,15,ink)+r(88,23,71,126,11,paper)+r(106,28,35,6,3,ink)+r(111,141,25,3,2,thin);
const chip=r(0,0,43,37,7,gold)+line('M13 1v9l-6 6H0m30-15v9L36 16h7M0 24h9l4 4v8m30-12h-8l-5 4v8M17 10h9v18h-9Z',cream,2.5);
const receipt=path('M83 28h93v123l-9-6-9 6-10-6-9 6-9-6-9 6-9-6-10 6-10-6-9 6Z',paper)+
  r(98,45,48,8,3,shade)+line('M98 70h60M98 84h52m-52 14h57',thin,5)+line('M130 118h27',accent,6);
const pass=r(52,46,156,96,13,shade)+r(52,41,156,96,13)+path('M120 137 200 44q8 3 8 11v68q0 14-14 14Z',soft)+
  place(70,66,.65,chip)+line('M75 114h14m12 0h14m12 0h14m12 0h14',paper,5);
const drawings={
  docs:()=>r(43,57,175,91,11,shade)+r(46,45,73,40,9,shade)+tilt(9,r(79,29,120,99,5,soft))+
    tilt(-6,r(63,24,132,105,5,paper)+line('M72 35h114v83H72Z',gold,2)+line('M85 52h59',shade,6)+line('M85 71h78m-78 12h63',thin))+
    path('M43 91q-3-9 8-9h62l16 13h89q9 0 6 10l-10 40q-1 7-10 7H63q-10 0-12-9Z')+
    path('M44 93q-3-6 4-6h62l15 13h98l-1 6h-102l-15-13Z',soft)+r(65,116,49,18,4,paper)+r(72,123,32,4,2,soft)+
    path('m170 108-14 46 16-7 7 11 8-37 11 35 8-10 14 3-21-48Z',red)+
    c(185,100,31,'#bd6626')+c(185,97,31,gold)+c(185,97,26,cream)+c(185,97,21,'#eba132')+place(185,97,1.1,star),
  cover:()=>tilt(-9,r(56,37,122,104,8,soft)+r(52,32,122,104,8,paper)+r(70,50,55,9,4,ink)+line('M70 76h84M70 91h68M70 106h56',thin,6))+
    path('M174 51q19 15 49 17-3 69-49 87-46-18-49-87 30-2 49-17Z',shade)+
    path('M174 45q19 15 49 17-3 69-49 87-46-18-49-87 30-2 49-17Z')+
    path('M174 54q-17 12-41 15 2 51 41 71Z',soft)+place(175,95,1.35,check),
  health:()=>line('M103 58V41q0-9 10-9h36q9 0 9 9v17',shade,11)+r(45,57,170,94,16,shade)+r(45,51,170,94,16)+
    path('M45 90V65q0-14 14-14h142q14 0 14 14v25Z',soft)+r(68,80,12,24,3,paper)+r(179,80,12,24,3,paper)+
    c(130,99,35,paper)+c(130,99,30,accent)+place(130,99,1.08,cross),
  meds:()=>tilt(-7,r(65,33,87,117,19,shade)+r(65,31,81,115,18)+r(65,64,87,57,1,paper)+
    r(63,22,91,25,6,soft)+repeat(10,i=>r(71+8*i,24,3,20,1,accent))+c(108,92,21)+place(108,92,.78,cross))+
    tilt(13,r(145,54,59,96,7,thin)+r(143,51,59,96,7,paper)+repeat(6,i=>c(159+i%2*26,70+Math.floor(i/2)*29,10,soft)+c(157+i%2*26,68+Math.floor(i/2)*29,8,cream)))+
    group(r(0,0,57,23,12,cream)+path('M27 0h18a11.5 11.5 0 0 1 0 23H27Z',red),'translate(155 142) rotate(-14)'),
  loan:()=>r(57,74,121,72,4,soft)+r(57,77,84,69,3,paper)+path('M57 76 99 35l42 41Z',paper)+
    path('M99 30h74l45 50h-74Z',shade)+line('m43 81 56-51 52 51',accent,12)+r(70,92,35,54,5,shade)+c(96,120,3,gold)+
    r(113,92,18,29,2,accent)+r(153,95,14,20,2,shade)+r(176,95,14,20,2,shade)+r(48,143,157,7,3,ink)+coin(190,127,1.23)+coin(150,140,.72),
  gift:()=>r(54,66,151,81,12,shade)+path('M55 72 124 26q7-5 14 0l66 46Z',shade)+r(75,45,110,84,5,paper)+
    place(130,78,.9,heart)+path('M54 70 132 121 205 70v67q0 12-13 12H67q-13 0-13-12Z')+
    path('M56 143 123 96q8-6 15 0l65 47q-1 6-9 6H65q-8 0-9-6',soft)+c(130,116,14,shade)+place(130,116,.7,star),
  pet:()=>path('M66 97Q54 51 63 26q21 2 42 20 22-5 46 0 21-20 42-20 10 24-2 71Z')+
    path('m69 39 28 15-27 21Zm115 0-26 15 27 21Z','#ed8978')+
    path('M59 99Q59 46 126 43q68 1 69 56 2 47-69 47-67 0-67-47Z',soft)+
    path('m106 45 5 22 3-23m10 0 5 26 3-26m10 0 3 22 6-20',shade)+c(102,88,6,ink)+c(151,88,6,ink)+
    c(114,111,19,cream)+c(139,111,19,cream)+path('M119 99h15l-7 8Z',shade)+line('M127 105q-3 11-12 6m12-6q3 11 12 6M56 94l29 6m-27 12 27-4m111-14-29 6m25 12-25-4',ink,3)+
    path('M87 137q39 11 80 0v10q-39 10-80 0Z',red)+c(127,149,10,gold)+c(127,152,3,shade),
  sim:()=>tilt(-10,phone+line('M103 63h38m-38 14h32m-32 14h18',thin,5))+
    tilt(13,path('M141 44h42l25 25v59q0 9-9 9h-58q-9 0-9-9V53q0-9 9-9Z',shade)+
    path('M144 40h42l25 25v59q0 9-9 9h-58q-9 0-9-9V49q0-9 9-9Z')+place(152,77,1,chip)+line('M151 54h21',soft,5)),
  invest:()=>r(52,26,155,119,16,soft)+r(49,21,155,119,16,paper)+line('M66 116h119M67 89h115M67 63h115',thin,2)+
    r(77,89,19,27,5,soft)+r(107,74,19,42,5)+r(137,81,19,35,5,soft)+r(167,57,19,59,5)+
    line('m69 78 44-24 31 8 41-29m-18 2 18-2-4 17',shade,5)+coin(79,133,1.03)+coin(119,144,.7),
  recurring:()=>r(54,38,146,115,14,shade)+r(54,33,146,115,14,paper)+path('M54 67V47q0-14 14-14h118q14 0 14 14v20Z')+
    repeat(4,i=>r(72+i*34,21,10,26,5,ink))+repeat(12,i=>r(73+i%5*24,79+Math.floor(i/5)*20,14,12,3,i===6?accent:thin))+
    c(181,121,39,shade)+line('M162 117a20 20 0 0 1 37-6m-11 1 11-1 1-11m0 26a20 20 0 0 1-37 6m11-1-11 1-1 11',paper,5),
  receipts:()=>tilt(-11,r(69,33,111,111,5,soft))+tilt(6,receipt)+c(175,111,31,soft)+line('m197 133 21 22',shade,12)+
    c(175,111,25,paper)+place(175,111,1,line('m-12 0 8 9 17-19',shade,5)),
  books:()=>repeat(3,i=>{
    const y=111-i*39,x=[45,67,54][i],w=[158,144,136][i];
    const color=[shade,accent,red][i];
    return r(x,y,w,40,8,color)+r(x+12,y+6,w-8,28,7,paper)+line(`M${x+30} ${y+20}h${w-45}`,thin,3)+r(x,y,18,40,5,color);
  })+path('M151 46h22v48l-11-9-11 9Z',gold),
  film:()=>r(55,60,153,92,9,shade)+r(55,58,153,25,3,ink)+
    repeat(5,i=>path(`M${72+i*29} 58h13l-14 25h-13Z`,paper))+
    group(r(51,41,159,24,4,ink)+repeat(5,i=>path(`M${57+i*29} 41h14l14 24h-14Z`,paper)),'rotate(-14 51 64)')+
    line('M73 105h54M73 124h35',soft,5)+c(171,116,28,red)+path('M165 103v26l20-13Z',paper),
  game:()=>line('M130 71V46c0-26 36 4 36-28',shade,6)+
    path('M130 59c-44-20-70-12-80 24-20 76 4 97 44 50h72c41 50 65 24 43-50-9-35-35-45-79-24Z',shade)+
    path('M130 53c-44-20-70-12-80 24-20 76 4 97 44 50h72c41 50 65 24 43-50-9-35-35-45-79-24Z')+
    r(75,63,12,43,3,paper)+r(60,78,42,12,3,paper)+c(180,69,8,gold)+c(196,85,8,red)+c(180,100,8,paper)+c(164,85,8,soft)+
    c(112,109,14,shade)+c(146,109,14,shade)+c(112,106,10,soft)+c(146,106,10,soft)+line('M119 74h19',paper,5),
  inventory:()=>path('M56 61 128 26l77 33-77 35Z',soft)+path('M56 61v68l72 32V94Z')+path('M128 94v67l77-34V59Z',shade)+
    path('m82 48 19-9 76 33v29l-18 8V80Z',cream)+path('M69 88v26l31 14v-26Z',paper)+line('m76 99 17 8m-17 0 9 5',ink,3)+
    line('m187 120 8-4',cream,3)+line('M128 94v66',soft,2),
  components:()=>tilt(-10,r(63,25,132,132,13,shade)+r(61,21,132,132,13)+
    line('M64 62h16l10 12h18M66 129h14l23-27m14-79v28m53-27-24 21v17m6 44 17 14h20M132 152v-20',soft,4)+
    repeat(4,i=>c(i%2?180:74,i>1?140:33,6,gold))+repeat(5,i=>r(103+i*12,47,5,78,1,cream)+r(92,59+i*12,78,5,1,cream))+
    r(97,52,66,68,5,ink)+r(105,60,50,51,4,shade)+r(113,68,34,35,4,soft)+c(119,74,3,shade)),
  garage:()=>line('M76 112 60 44m125 68 15-68',shade,9)+r(44,106,172,43,13,shade)+r(44,99,172,38,13,paper)+
    r(56,113,55,9,4,thin)+repeat(4,i=>c(139+i*17,118,4,i===3?gold:accent))+
    line('M83 41q47-40 94 0M99 57q31-25 62 0M114 72q16-13 32 0',accent,9)+c(130,85,6,shade),
  dusk:()=>c(123,85,71,soft)+c(165,54,23,cream)+
    path('M26 139 93 57l47 62 36-42 59 62Z')+
    path('M86 147 146 49l74 98Z',shade)+path('m120 92 26-43 28 38-18-6-10 10-10-7Z',paper)+
    line('M146 48V14',ink,3)+path('M148 12v23l34-13Z',red)+line('M46 151h177',soft,4),
  virtual:()=>tilt(-9,phone+place(124,66,.74,check)+r(104,100,43,7,3,soft)+r(104,114,34,6,3,thin))+
    r(137,44,75,55,16)+path('M155 89v27l25-22Z')+repeat(3,i=>c(156+i*18,71,5,paper))+coin(180,133,.94),
  accounts:()=>r(47,51,154,96,13,shade)+tilt(-12,r(69,32,114,70,6,soft)+c(127,63,23))+
    tilt(9,r(73,47,113,62,5,cream)+r(83,58,36,6,2,gold))+
    r(47,67,157,87,12)+line('M62 79h126M62 140h126',soft,2)+r(149,93,66,36,16,shade)+c(167,111,8,gold),
  debit:()=>tilt(12,r(61,28,143,88,13,ink))+tilt(-7,pass),
  perks:()=>tilt(12,r(53,40,155,94,11,soft))+tilt(-9,
    path('M53 48h156v30c-21 0-21 26 0 26v33H53v-33c20 0 20-26 0-26Z')+
    repeat(5,i=>r(157,53+i*17,4,10,1,soft))+place(106,93,1.7,star)+line('M174 70h17m-17 49h17',paper,4)),
  hobbies:()=>tilt(-7,r(56,56,148,87,14,shade)+r(56,50,148,87,14)+r(94,36,70,31,7)+r(68,39,21,11,3,ink)+
    c(135,94,48,paper)+place(135,94,1.72,rings(0,0))+r(174,61,18,8,3,cream)+line('M72 80v31',shade,6)),
  habit:()=>r(50,65,160,32,16,soft)+line('M89 93q41-30 82 0',shade,11)+
    repeat(2,i=>r(52+i*87,55,68,61,24,ink)+r(60+i*87,63,52,45,20,accent)+line(`M${68+87*i} 86l12-12`,paper,5))+
    line('M46 134q14-10 28 0t28 0 28 0 28 0 28 0 28 0',accent,7),
  meal:()=>line('M165 117 211 28M158 112l25-92',shade,7)+c(127,87,60,paper)+
    c(87,78,26,paper)+c(168,80,24,paper)+c(111,48,16,'#63b37c')+c(89,64,16,'#3e9962')+
    c(146,65,30,cream)+c(146,65,17,gold)+r(96,130,72,24,8,shade)+path('M48 83h164q-8 63-82 63T48 83Z')+
    r(44,79,172,12,6,soft)+line('M72 105q8 18 30 22',soft,6)
};

export function starterArt(tone){
  const key=Object.hasOwn(drawings,tone)?tone:'docs';
  const [accent,shade,soft]=shades[tones[key]];
  return `<div class="rd-sketch" data-scene="${key}" aria-hidden="true">
    <svg viewBox="0 0 260 178" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="none" stroke-linecap="round" stroke-linejoin="round"
      style="--rd-accent:${accent};--rd-deep:${shade};--rd-pale:${soft}">
      <ellipse cx="130" cy="151" rx="102" ry="10" fill="var(--rd-deep)" opacity=".13"/>
      <g class="rd-object">${drawings[key]()}</g>
    </svg>
  </div>`;
}
