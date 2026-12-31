// 本地、可复现的几何封面。与远程海报叠放，离线或图片失效时内容仍然完整。
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const palette=[
  ['#162a43','#315a74','#7cc5cc','#ffdb8d'],['#311e38','#803957','#ef8c75','#ffe29b'],
  ['#0d2f31','#26675c','#8cc7a7','#f2ce81'],['#242040','#554679','#bd9ac5','#f3dbc0'],
  ['#3b231b','#894632','#df8e57','#ffe79c'],['#1d2f42','#415778','#8dadec','#ffb88e'],
  ['#2a263b','#555379','#7cbbde','#f3a5a5'],['#2c2b23','#6c6941','#ccbc74','#ffdab0']
];
const seedOf=str=>{
  let n=7129;
  for(const c of str)n=(Math.imul(n,137)+c.codePointAt(0))>>>0;
  return (n^(n>>>13))>>>0;
};

const halo=`<circle cx="156" cy="92" r="56" fill="none" stroke="var(--ca-light)" stroke-width=".8" opacity=".4"/>`;
const stars=`<path fill="var(--ca-light)" d="m44 74 1 5 5 1-5 1-1 5-1-5-5-1 5-1Zm151-46 1 5 5 1-5 1-1 5-1-5-5-1 5-1ZM89 11l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/><circle cx="65" cy="42" r="1.6"/><circle cx="173" cy="13" r="1.3"/><circle cx="217" cy="74" r="2"/>`;
const shots=[
  // 山岭
  halo+`<circle cx="156" cy="92" r="42"/><path fill="var(--ca-color)" d="M0 127 50 97l22 16 34-34 65 59 52-54 17 12v104H0Z"/><path d="m79 106 27-27 34 31-35-18-4 9-6-3Z" opacity=".75"/><path fill="var(--ca-mid)" d="m0 143 50-19 60 19 88-42 42 14v85H0Z"/><path fill="var(--ca-base)" d="m0 127 72 38L240 122v78H0Z"/><path fill="none" stroke="var(--ca-color)" d="m240 146-72 20 51-3-136 37" opacity=".7"/>`,
  // 行星
  stars+`<g transform="rotate(-25 135 105)"><circle cx="135" cy="105" r="62" fill="var(--ca-color)"/><path d="M125 44a62 62 0 0 1 34 118c40-20 45-100-34-118" /><ellipse fill="none" stroke="var(--ca-mid)" stroke-width="10" cx="135" cy="105" rx="117" ry="19" stroke-dasharray="239 260"/><ellipse fill="none" stroke="var(--ca-light)" stroke-width="2" cx="135" cy="105" rx="112" ry="15"/><circle cx="28" cy="82" r="8"/></g>`,
  // 窗与光
  `<path d="M84 191V97a64 64 0 0 1 128 0v94Z" fill="var(--ca-mid)"/><path d="M105 191V96a47 47 0 0 1 94 0v95Z" fill="var(--ca-color)"/><circle cx="169" cy="97" r="22"/><path d="m105 122 94-17v86h-94Z" fill="var(--ca-mid)"/><path fill="var(--ca-base)" d="M0 179h104v-15h13v-15h13v-15h69v66H0Z"/><path d="M199 134 40 200H0l130-66Z" opacity=".9"/><path fill="none" stroke="var(--ca-base)" stroke-width="4" d="M96 149h76m-117 17h79m-126 17h83"/>`,
  // 海面
  stars+`<circle cx="150" cy="89" r="43"/><path fill="var(--ca-mid)" d="m0 99 130 4 110-6v103H0Z"/><path fill="var(--ca-color)" d="m0 137 108-12 50 5 82-14v84H0Z"/><path d="M147 116v-44l-28 44Zm5 1V91l16 26Zm-36 3h54l-6 5h-40Z" fill="var(--ca-base)"/><path stroke="var(--ca-light)" stroke-width="2" d="M130 136h30m-45 8h36m-42 8h17m-110 0h46m120-14h48m-179 30h50m4 0h12"/><path fill="var(--ca-base)" d="M0 90q36 57 160 110H0Z"/>`,
  // 夜景
  stars+`<circle cx="161" cy="84" r="33" /><path fill="var(--ca-color)" d="M0 200V99h32v16h55V83h19v41h25v-21h46V73h26v-9h11v58h26v78Z"/><path fill="var(--ca-mid)" d="M0 200v-54h61V79h30v63h51V95h21l5 10v54l72-39v80Z"/><path fill="var(--ca-base)" d="M0 200v-61h79v30l43-29h40v-16h54v15h24v61Z"/><path fill="none" stroke="var(--ca-light)" stroke-dasharray="3 4" stroke-width="4" d="M70 85v42m12-23v33m68-36v30m9-24v22m13 8h39m-18 10h17M32 157h28"/>`,
  // 日食
  stars+`<circle cx="151" cy="87" r="60" fill="var(--ca-color)"/><circle cx="153" cy="84" r="54"/><circle cx="141" cy="75" r="52" fill="var(--ca-base)"/><g fill="none" stroke="var(--ca-light)" opacity=".8"><circle cx="150" cy="87" r="73"/><circle cx="150" cy="87" r="78"/><path d="m0 183 240-75M78 200l162-78"/></g><path fill="var(--ca-base)" d="m0 197 240-81v84H0Z"/>`,
  // 峡谷
  `<path fill="var(--ca-color)" d="m0 92 65 26 93-37 82 27v92H0Z"/><circle cx="158" cy="69" r="35"/><path fill="var(--ca-mid)" d="M0 81q50 9 83 44t157-24v99H0Z"/><path d="M0 200q200-59 128-84 80 30-66 84Z" opacity=".95"/><path fill="var(--ca-base)" d="m0 67 49 26 55 75L0 183Zm240-23-36 73-76 83h112Z"/><path d="M128 61q10-5 16 3 8-7 15-4m10-19q5-2 9 2 4-5 8-3" fill="none" stroke="var(--ca-base)" stroke-width="2"/>`,
  // 节拍
  stars+`<g transform="rotate(17 153 101)"><circle cx="153" cy="101" r="76" fill="var(--ca-mid)"/><g fill="none" stroke="var(--ca-color)" stroke-width="1.3"><circle cx="153" cy="101" r="68"/><circle cx="153" cy="101" r="63"/><circle cx="153" cy="101" r="51"/><circle cx="153" cy="101" r="44"/></g><circle cx="153" cy="101" r="33"/><circle cx="153" cy="101" r="9" fill="var(--ca-base)"/><path d="M220 26v78l-26 24" fill="none" stroke="var(--ca-light)" stroke-width="5"/></g>`,
];
export function collectionArt(title,format,caption=''){
  const text=String(title||'').trim();
  const seed=seedOf(text+format);
  const values=palette[(seed>>>6)%palette.length];
  const art=shots[(seed>>>2)%shots.length];
  const limit=format==='film'?22:14;
  const label=[...text].slice(0,limit).join('')+([...text].length>limit?'…':'');
  const style=values.map((color,index)=>'--ca-'+['base','mid','color','light'][index]+':'+color).join(';');
  return `<span class="collection-art ca-${format}" style="${style}" aria-hidden="true">
    <svg viewBox="0 0 240 200" fill="var(--ca-light)" preserveAspectRatio="xMidYMid meet">${art}</svg>
    ${format==='book'?'':`<span class="ca-type"><span>${esc(caption)}</span><strong>${esc(label)}</strong></span>`}
  </span>`;
}
