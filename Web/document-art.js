import {uiIcon} from './icons.js?v=20270101.12';

const paths={
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  clip:'m20 11-8 8a6 6 0 0 1-8.5-8.5l8-8a4 4 0 0 1 5.66 5.66l-8 8a2 2 0 0 1-2.83-2.83L14 6',
  prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  rotate:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',check:'m5 13 4 4 10-11',
  hidden:'m3 3 18 18M10 5.3 12 5c5.5 0 10 7 10 7s-1 1.5-3.2 3.6M6 6.6C3.6 8.4 2 12 2 12s4.5 7 10 7q2.5 0 4.5-1.5M9 9a4 4 0 0 0 6 6',
  sort:'M4 6h10M4 12h7M4 18h4M18 5v14m-4-4 4 4 4-4',
  folder:'M3 18V6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10h18',
  restore:'M4 5v6h6M4 11a8 8 0 1 1 2 7M12 8v5l3 2',
  newWindow:'M13 4h7v7m0-7L10 14M9 5H4v15h15v-5'
};
export function icon(name){
  return !Object.hasOwn(paths,name)?uiIcon(name):`<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

// Small die-cut illustrations. No global SVG ids, even with several hundred entries.
const star='<path fill="#fff1bb" d="m24 11 2 4.3 4.8.6-3.5 3.3.9 4.8-4.2-2.3-4.2 2.3.9-4.8-3.5-3.3 4.8-.6Z"/>';
const drawings={
  competition:`<path stroke="#df8a27" stroke-width="3.6" d="M13 11H5c.6 10 4 14 13 15m17-15h8c-.6 10-4 14-13 15"/>
    <path fill="#d77c1d" d="M21 25h6v9l5 2v4H16v-4l5-2Z"/><rect x="12" y="37" width="24" height="6" rx="2" fill="#a9531b"/>
    <path fill="#eca030" d="M11 7h26c-.4 12-3 23-13 23S11.4 19 11 7"/><path fill="#ffc95a" d="M11 7h22c-1 15-6 21-14 21-6-3-8-13-8-21"/>
    <rect x="9" y="5" width="30" height="4" rx="2" fill="#ffe299"/><path fill="#e0871b" d="m24 11 2 4 5 .8-3.5 3.1.9 5-4.4-2.4-4.4 2.4.9-5-3.5-3.1 5-.8Z"/>`,
  qualification:`<rect x="7" y="5" width="33" height="38" rx="5" fill="#2c62b8"/><rect x="10" y="7" width="28" height="34" rx="3" fill="#edf7ff"/>
    <rect x="6" y="5" width="31" height="35" rx="4" fill="#518feb"/><path d="M11 6v33" stroke="#99c4ff" stroke-width="1.6"/>
    <path d="M17 14h14m-14 5h10" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path fill="#184f9e" d="M28 30h11v15l-5.5-3.5L28 45Z"/>
    <circle cx="33.5" cy="30" r="9" fill="#f7b33b" stroke="#ffdc87" stroke-width="2"/><g transform="translate(9.5,12.2)">${star}</g>`,
  honor:`<path d="m14 22-6 20 8-3 4 6 5-20 4 20 4-6 8 3-7-20" fill="#b73b54"/>
    <path fill="#ec6877" d="m24 2 5 3 6 1 2 6 4 5-3 6-1 6-6 2-7 4-7-4-6-2-1-6-3-6 4-5 2-6 6-1Z"/>
    <circle cx="24" cy="18" r="11" fill="#ca3f52" stroke="#ffb9af" stroke-width="2"/>${star}`,
  appointment:`<rect x="5" y="11" width="38" height="30" rx="4" fill="#218076"/><rect x="10" y="5" width="28" height="29" rx="3" fill="#a4dccc"/>
    <path d="M16 12h16m-16 5h11" stroke="#308c80" stroke-width="2.5" stroke-linecap="round"/><path fill="#39a996" d="m5 15 19 13 19-13v22q0 4-4 4H9q-4 0-4-4Z"/>
    <path fill="#237c71" d="M7 40 24 26l17 14Z"/><circle cx="24" cy="28" r="6" fill="#ffcd76"/>`,
  passport:`<rect x="8" y="6" width="34" height="38" rx="5" fill="#934344"/><rect x="9" y="7" width="31" height="35" rx="3" fill="#ffe3b5"/><rect x="6" y="4" width="33" height="37" rx="4" fill="#bb5453"/><g stroke="#ffdfa2" stroke-width="2"><circle cx="23" cy="19" r="9"/><ellipse cx="23" cy="19" rx="4" ry="9"/><path d="M14 19h18M16 34h14"/></g>`,
  idcard:`<rect x="3" y="9" width="42" height="30" rx="5" fill="#5483b3"/><path fill="#85b8e6" d="M3 15q0-6 6-6h30q6 0 6 6v3H3Z"/>
    <circle cx="15" cy="24" r="4.5" fill="#d8efff"/><path fill="#d8efff" d="M8 34c0-8 14-8 14 0Z"/><path d="M26 24h12m-12 6h8" stroke="#d8efff" stroke-width="2.5" stroke-linecap="round"/>`,
  other:`<path fill="#8675cd" d="M8 9q0-5 5-5h14l12 12v23q0 5-5 5H13q-5 0-5-5Z"/><path fill="#c7bbf4" d="M27 4v9q0 3 3 3h9Z"/>
    <path d="M15 21h16m-16 6h16m-16 6h10" stroke="#f3efff" stroke-width="2.6" stroke-linecap="round"/>`
};
export function artKey(type){
  if(['license','vehicle'].includes(type))return 'idcard';
  if(type==='visa')return 'passport';
  return Object.hasOwn(drawings,type)?type:'other';
}
export function art(type){
  const key=artKey(type);
  return `<span class="da-art" data-art="${key}"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke-linejoin="round">${drawings[key]}</svg></span>`;
}
