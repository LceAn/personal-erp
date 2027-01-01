import {reviewLandscape,reviewPalette} from './review-art.js?v=20270101.12';
import {PRODUCT} from './product-config.js?v=20270101.12';
import {reviewData,reviewMarkdownText} from './review.js?v=20270101.12';

// A keepsake contains only calendar labels and aggregate counts. Never use
// names, ledger amounts, transaction labels, or the user's notes in the SVG.
export function reviewCard(d){
  const yearly=d.period==='year',hasLogs=d.summary.logCount>0;
  if(d.period==='week'||d.future||(!hasLogs&&!d.moments.length))return null;
  const {sky,front}=reviewPalette(yearly);
  const ink=yearly?'#fff8ef':'#392b2c',light=yearly?'#ffca92':'#ffb987';
  const title=yearly?'年度回顾':'月度回顾';
  const date=yearly?String(d.year):d.year+' 年 '+Number(d.month.slice(5))+' 月';
  const range=d.start.replaceAll('-','.')+'   —   '+d.cutoff.replaceAll('-','.');
  const metrics=hasLogs?[
    [d.activeDays,'记账天数'],[d.summary.logCount,'流水笔数'],
    d.moments.length?[d.moments.length,'生活片段']:[d.longestRun,'最长连续天数']
  ]:[[d.moments.length,'生活片段'],[new Set(d.moments.map(m=>m.day)).size,'有记录的天数']];
  const counts=d.buckets.map(b=>hasLogs?b.logCount:d.moments.filter(m=>m.day.startsWith(b.key)).length);
  const peak=Math.max(1,...counts);
  const lead=hasLogs&&d.moments.length&&d.longestRun>1?'最长连续记账 '+d.longestRun+' 天':'';
  const caption=(yearly?'每月':'每日')+(hasLogs?'记账笔数':'生活片段');
  const alt=date+' '+title+'，'+metrics.map(([n,label])=>label+' '+n).join('，')+(lead?'，'+lead:'');
  const figures=metrics.map(([n,label],i)=>{
    const x=540+(i-(metrics.length-1)/2)*(metrics.length===3?320:434);
    const size=Math.min(104,Math.floor(435/String(n).length));
    return `<text x="${x}" y="1001" font-size="${size}" font-weight="650">${n}</text>
      <text x="${x}" y="1066" font-size="34" opacity=".85">${label}</text>`;
  }).join('');
  const strip=counts.map((n,i)=>{
    const step=930/counts.length,w=step*(yearly ? 0.48 : 0.56),h=n?Math.max(12,115*n/peak):6;
    const x=75+step*(i+.5),r=d.buckets[i];
    const tick=yearly||i===0||((i+1)%5===0&&i<counts.length-3)||i===counts.length-1;
    return `<g opacity="${r.key>d.cutoff ? 0.21 : n ? 1 : 0.5}">
      <rect x="${x-w/2}" y="${1330-h}" width="${w}" height="${h}" rx="${Math.min(h/2,7)}" fill="${n?light:'#aba7b2'}"/>
      ${tick?`<text x="${x}" y="1377" font-size="27">${i+1}</text>`:''}
    </g>`;
  }).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="0 0 1080 1440"
    font-family="system-ui, PingFang SC, Microsoft YaHei, sans-serif">
    <defs><linearGradient id="paper" x2="0" y2="1">
      <stop stop-color="${yearly?'#1c1f30':'#fff5e8'}"/><stop offset="1" stop-color="${sky}"/>
    </linearGradient></defs>
    <path d="M0 0h1080v1440H0z" fill="${front}"/>
    <path d="M0 0h1080v301H0z" fill="url(#paper)"/>
    ${reviewLandscape(yearly,true)}
    <g fill="${ink}">
      <path d="M77 66q0-7 8-7h27q7 0 7 7v35H84q-7 0-7-7zM88 60v41M96 72h15" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <text x="137" y="94" font-size="36" font-weight="600" letter-spacing="4">${PRODUCT.name}</text>
      <text x="1006" y="92" text-anchor="end" font-size="30" letter-spacing="2">${range}</text>
      <text x="68" y="265" font-size="${yearly?153:106}" font-weight="670" letter-spacing="-3">${date}</text>
      <text x="1008" y="256" text-anchor="end" font-size="60" font-weight="530" letter-spacing="4">${title}</text>
    </g>
    <g fill="#fff9f3" text-anchor="middle">
      ${figures}
      <path d="M76 1126h928" stroke="#ffffff" stroke-opacity=".24" stroke-width="2"/>
      <text x="76" y="1184" text-anchor="start" font-size="32">${caption}</text>
      <text x="1004" y="1184" text-anchor="end" font-size="30" opacity=".82">${lead}</text>
      ${strip}
    </g>
  </svg>`;
  return {svg,alt};
}

// Rasterize locally. The standalone SVG has no remote fonts or linked photos.
export async function reviewCardPNG(image){
  await image.decode();
  const canvas=image.ownerDocument.createElement('canvas');
  canvas.width=image.naturalWidth;
  canvas.height=image.naturalHeight;
  canvas.getContext('2d').drawImage(image,0,0);
  const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!file)throw Error('无法生成纪念卡');
  return file;
}

export function createReviewExport(dialog,platform){
  const image=dialog.querySelector('img');
  const status=dialog.querySelector('[role=status]');
  const saveText=report=>platform.downloadFile({
    content:reviewMarkdownText(report),type:'text/markdown;charset=utf-8',name:report.key.replace(':','-')+'-回顾.md'
  });
  let current=null;
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    current=null;
    image.removeAttribute('src');
    image.alt='';
  });
  dialog.addEventListener('click',async event=>{
    if(event.target===dialog||event.target.closest('[data-close-review-export]'))return dialog.close();
    const card=event.target.closest('[data-save-review-card]');
    if(!card&&!event.target.closest('[data-save-review-markdown]'))return;
    const report=current;
    try{
      if(card){
        card.disabled=true;
        const content=await reviewCardPNG(image);
        if(!dialog.open||report!==current)return;
        platform.downloadFile({content,type:'image/png',name:report.key.replace(':','-')+'-纪念卡.png'});
      }else saveText(report);
      dialog.close();
    }catch(error){
      status.textContent=card?'无法保存图片，请试试导出完整回顾。':error.message;
    }finally{if(card)card.disabled=false;}
  });
  return (state,input)=>{
    const report=reviewData(state,input);
    const card=reviewCard(report);
    if(!card)return saveText(report);
    current=report;
    image.alt=card.alt;
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(card.svg);
    dialog.querySelector('h2').textContent='导出'+report.label;
    status.textContent='';
    dialog.showModal();
  };
}
