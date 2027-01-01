import {account,bankProfileOf} from './model.js?v=20270101.12';
import {paymentAccountLabel,isBankCard} from './record-options.js?v=20270101.12';
import {faceNames,validPhoto,validFace,faceOption,faceOptions} from './card-art.js?v=20270101.12';

const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const scenes = {
  ridge:`<circle cx="341" cy="91" r="48" fill="#ffeda5"/><path fill="#94d7bc" d="M0 206 92 130 128 146 252 49 377 160 445 95 500 149V313H0Z"/><path fill="#4bb4a5" d="M0 145 66 106 239 220 366 126 485 163 500 150V313H0Z"/><path fill="#146d6d" d="M0 213 117 139 290 242 500 134V313H0Z"/><path fill="#0a424b" d="M0 227Q157 282 282 250T500 178V313H0Z"/><path stroke="#ffdca5" fill="none" d="m279 81 30 37 15-4 51 47M0 226Q157 280 282 249T500 177"/>`,
  tide:repeat(29,i=>`<path d="M-10 ${86+i*7} C130 ${350+i*4} 236 ${-104+i*11} 531 ${106+i*8}" stroke="${i%6===0?'#ffe1a6':'#9deafb'}" stroke-width="${i%6?1:2.5}" fill="none" opacity="${.45+i*.017}"/>`),
  orbit:`<circle cx="377" cy="117" r="88" fill="#aabcef"/><circle cx="369" cy="125" r="86" fill="#1b2556"/><circle cx="451" cy="221" r="6" fill="#fed999"/>${repeat(7,i=>`<ellipse cx="340" cy="135" rx="${145+i*14}" ry="${32+i*9}" fill="none" stroke="#c3d8ff" stroke-opacity=".52" transform="rotate(-32 340 135)"/>`)}${repeat(66,i=>`<circle cx="${(i*71)%500}" cy="${(i*i*13)%312}" fill="white" opacity=".68" r="${(i%3)*.63+.55}"/>`)}`,
  silk:repeat(24,i=>`<path d="M${i*14-20} 316 Q${216+i*7} 48 516 ${10+i*5}L507 ${30+i*6} Q${285+i*10} 100 ${i*16+20} 316Z" fill="#ffdc91" opacity=".08" stroke="#ffe3b4" stroke-width="2"/>`),
  lotus:`<g transform="translate(341 145)">${repeat(22,i=>`<path transform="rotate(${i*16.365})" d="M0 0 Q-110 -93 0 -184 Q102 -89 0 0Z" stroke="#ffedc5" fill="#ffbfbc" fill-opacity=".06" stroke-opacity=".74"/>`)}<circle r="14" fill="#ffe3aa"/></g>`,
  city:`<circle cx="360" cy="85" r="58" fill="#fcca82"/>${repeat(21,i=>`<rect x="${i*25}" y="${113+(i*47)%62}" width="23" height="122" fill="#162746"/>`)}<path fill="#112038" d="M267 245 284 70 304 52 312 245M350 245 365 138 367 37 369 138 386 245"/><g fill="#e69886"><circle cx="367" cy="133" r="18"/><circle cx="367" cy="82" r="10"/></g>${repeat(54,i=>`<path stroke="#ffd27c" opacity=".79" stroke-width="2" d="M${(i*71)%499} ${175+(i*i*9)%44}h6"/>`)}<path d="M0 229H500V313H0Z" fill="#152647"/>${repeat(23,i=>`<path stroke="#eca38d" opacity=".6" d="M${(i*107)%500} ${234+(i*i*12)%74}h${i*3}"/>`)}`
};

function printImage(card){
  const image=faceOption(card,card.cardFace)?.image || card.cardFace || card.cardFaceProduct;
  return validPhoto(image)?image:'';
}
export const isPrintedFace=card=>Boolean(printImage(card));

// The public product label belongs to the supplied artwork, never to an override.
export function productCaption(card) {
  const info=card.cardFace ? faceOption(card,card.cardFace) :
    validPhoto(card.cardFaceProduct) && card.cardFaceProductInfo;
  const label=typeof info?.label==='string' ? info.label.trim().slice(0,70) : '';
  return label ? label+(info.sample ? ' · 图中号码为样例' : '') : '';
}

function autoScene(card){
  const bank=bankProfileOf(card)?.id;
  if(/瑰me/i.test(card.name))return 'lotus';
  if(/无界/.test(card.name))return 'orbit';
  if(card.cardNetwork==='Mastercard')return 'city';
  return ({abc:'ridge',cmb:'lotus',icbc:'silk',boc:'silk',ccb:'tide',spdb:'city',hsbc:'orbit'})[bank] || 'tide';
}

export function faceHTML(card){
  const image=printImage(card);
  if(image){
    const info=card.cardFace ? faceOption(card,card.cardFace) : card.cardFaceProductInfo;
    const classes=(info?.portrait===true?' is-portrait':'')+(info?.sample===true?' is-sample':'');
    return `<img class="card-art is-product${classes}" alt="" loading="lazy" src="${image}">`;
  }
  const scene=Object.hasOwn(faceNames,card.cardFace)?card.cardFace:autoScene(card);
  return `<svg aria-hidden="true" viewBox="0 0 500 313" preserveAspectRatio="xMidYMid slice" class="card-art art-${scene}">${scenes[scene]}</svg>`;
}

async function photo(file){
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>8*1024*1024)
    throw Error('请选择 8 MB 以内的 JPG、PNG 或 WebP 卡面');
  const image=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas');
    canvas.width=640;canvas.height=400;
    const context=canvas.getContext('2d');
    const scale=Math.max(640/image.width,400/image.height);
    const width=image.width*scale,height=image.height*scale;
    context.drawImage(image,(640-width)/2,(400-height)/2,width,height);
    for(const quality of [.89,.78,.64]){
      const result=canvas.toDataURL('image/jpeg',quality);
      if(validPhoto(result))return result;
    }
    throw Error('图片细节过多，请使用较小的卡面图');
  }finally{image.close();}
}

export function createFacePicker({getState,commitRecord,onChange,themeOf}) {
  const dialog=document.getElementById('face-picker');
  const find=s=>dialog.querySelector(s);
  const list=find('.face-list'),preview=find('.face-preview'),file=find('#face-file');
  const error=find('[role=alert]'),save=find('[data-save-face]'),upload=find('[data-upload-face]'),caption=find('[data-product-caption]');
  let card,choice,sequence=0;
  function show(){
    const selected={...card,cardFace:choice};
    preview.innerHTML=faceHTML(selected);
    caption.textContent=productCaption(selected);
    caption.hidden=!caption.textContent;
    error.hidden=true;
    list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.face===choice)));
  }
  function open(id){
    card=account(getState(),id);
    if(!card || !isBankCard(card))return;
    sequence++;
    choice=validFace(card.cardFace,card)?card.cardFace:'';
    find('header p').textContent=paymentAccountLabel(card);
    const theme=themeOf(card);
    dialog.style.setProperty('--card-from',theme.from);
    dialog.style.setProperty('--card-to',theme.to);
    list.replaceChildren();
    const options=faceOptions(card).map(item=>[item.key,item.name.slice(0,12)]);
    for(const [key,name] of [['',validPhoto(card.cardFaceProduct)?'原卡面':'自动'], ...options, ...Object.entries(faceNames)]){
      const button=document.createElement('button');
      button.type='button';
      button.dataset.face=key;
      button.innerHTML='<span>'+faceHTML({...card,cardFace:key})+'</span>';
      button.append(name);
      button.onclick=()=>{sequence++;save.disabled=false;choice=key;show();};
      list.append(button);
    }
    save.disabled=upload.disabled=list.inert=false;
    show();dialog.showModal();
  }
  find('[data-close-face]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    sequence++;file.value='';card=null;choice='';
    list.replaceChildren();preview.replaceChildren();find('header p').textContent='';
    caption.textContent='';caption.hidden=true;
  });
  upload.onclick=()=>file.click();
  file.onchange=async()=>{
    const token=++sequence;
    save.disabled=true;
    try{
      const url=await photo(file.files[0]);
      if(token!==sequence)return;
      choice=url;show();
    }catch(e){if(token===sequence){error.textContent=e.message;error.hidden=false;}}
    finally{if(token===sequence){file.value='';save.disabled=false;}}
  };
  save.onclick=async()=>{
    const token=++sequence;
    save.disabled=upload.disabled=list.inert=true;
    try{
      await commitRecord({recordType:'paymentCardFace',accountID:card.id,face:choice});
      if(token===sequence)dialog.close();
      onChange();
    }catch(e){if(token===sequence){error.textContent=e.message;error.hidden=false;}}
    finally{if(token===sequence)save.disabled=upload.disabled=list.inert=false;}
  };
  return {open};
}
