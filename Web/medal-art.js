// Original line drawings on a 24-unit grid. Each goal has its own die.
// Gradients and dies live once in the SVG library, so filtering never redraws the library.
export const MEDAL_DIES = {
  'habit.first': 'M5 18l1-4L16 4a2.8 2.8 0 0 1 4 4L10 18l-5 1zM14 6l4 4M4 22h16',
  'habit.streak7': 'M4 7q0-2 2-2h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2zM8 3v4M16 3v4M4 10h16M10 13h5l-3 5',
  'habit.streak30': 'M12 2C14 8 7 9 9 13c-2-1-3-3-3-4-5 6 0 13 6 13 9 0 12-11 0-20ZM9 21q-2-3 3-8 5 5 3 8',
  'habit.thousand': 'M5 6h14q2 0 2 2v12H3V8q0-2 2-2ZM7 3h10M7 10v6m4-6h6m-6 3h6m-6 3h4',
  'habit.memo': 'M18 10V5q0-2-2-2H6q-2 0-2 2v14q0 2 2 2h5M8 8h6m-6 4h4m1 5 3 3 6-7',
  'cashflow.saving': 'M4 11q2-5 10-5l4-2v4q2 1 2 4h2v4l-4 1-1 3h-3l-1-2H9l-1 2H5l-1-4q-2-2 0-5ZM2 10l1 2m5-2h4m4 2h.1',
  'cashflow.saving3': 'M4 12v8m6-12v12m6-17v17M3 20h18M18 3l3 3',
  'cashflow.budget': 'M19 8V5q0-2-2-2L5 6Q3 7 3 9v9q0 2 2 2h14q2 0 2-2V10q0-2-2-2H4m17 4h-5a2 2 0 0 0 0 4h5',
  'cashflow.noOver': 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
  'cashflow.buffer3': 'M2 13a10 10 0 0 1 20 0q-2.5-3-5 0-2.5-3-5 0-2.5-3-5 0-2.5-3-5 0ZM12 2v1m0 10v6a2 2 0 0 1-4 0',
  'asset.positive': 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v10m-5-5h10',
  'asset.net100k': 'M3 20h6v-5h6v-5h6V4h-6M4 13l9-9H7m6 0v5',
  'asset.net500k': 'M2 19 9 5l4 8 3-5 6 11zM6 11l3 2 2-3M9 5V2h5',
  'asset.debt50': 'M4 20 18 6M7 17Q4 11 12 5q4-3 10-3-1 15-15 15ZM10 14v-4m3 1h4',
  'asset.spread': 'M10 4a8.5 8.5 0 1 0 10 10H10zM14 2v8h8a9 9 0 0 0-8-8Z',
  'invest.first': 'M12 21V11Q4 12 3 4q8 0 9 7 0-9 9-9-1 9-9 9M5 21h14',
  'invest.ten': 'M3 8h18v12H3zm5 0V5q0-2 2-2h4q2 0 2 2v3M3 12l9 2 9-2m-9 1v3',
  'invest.priced': 'M3 12h5l3-8 4 16 2-8h4M5 7l1-1m12 12 1-1',
  'life.hobby1': 'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6z',
  'life.hobby3': 'M12 20Q3 14 12 3q9 11 0 17ZM9 19Q2 18 2 9l4 1m9 9q7-1 7-10l-4 1',
  'life.pass': 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2M7 12l2 2 3-4',
  'life.skill': 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM4 3v3m-1.5-1.5h3m14 13v3M18 19h3',
  'life.gear': 'M5 10a7 7 0 0 1 14 0v10H5ZM9 4q3-4 6 0M9 10h6m-7 5q0-1 1-1h6q1 0 1 1v5H8Z',
  'life.possessions': 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l8 5v4',
  'life.media': 'M3 6h18v15H3zm0 0 2-4h17l-1 4m-7 0 2-4M8 6l2-4m0 9 5 3-5 3Z',
  'life.trip': 'M3 13l8-4V5q1-5 3 0v4l7 4v2l-7-1-1 4 3 2v1l-4-1-4 1v-1l3-2-1-4-7 1Z',
  'life.books': 'M3 5q5-2 9 2 4-4 9-2v14q-4-2-9 1-4-3-9-1zM12 7v13M6 9l3 1m-3 3 3 1',
  'life.films': 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 21h10M11 8h2m-2 8h2m-6-4h2m6 0h2',
  'life.games': 'M8 7h8q4 0 5 6l1 5q-1 5-7-1H9q-6 6-7 1l1-5q1-6 5-6ZM6 12h4m-2-2v4m7-1h.1m2-2h.1M12 7V3',
  'life.vision': 'M3 19 10 4l5 5 6 1-17 10ZM5 15l3 3m7-16v3m4 1 2-2m-6 12v4m-2-2h4',
  'family.insurance': 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM9 11h6m-3-3v6',
  'family.social': 'M2 11 12 3l10 8M5 10v10h14V10m-10 10v-7h6v7',
  'family.payroll': 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 7l3 3 3-3m-6 4h6m-6 3h6m-3-4v6',
  'family.vehicle': 'M3 13 6 6h12l3 7v5H3ZM4 12h16M6 18v2m12-2v2m-11-5h1m8 0h1',
  'family.pets': 'M12 11q-3 0-6 5c-2 5 2 6 6 4 4 2 8 1 6-4q-3-5-6-5ZM4 9l1 2m14 0 1-2M9 4v2m6-2v2',
  'family.health': 'M4 12c-5-7 4-12 8-5 4-7 13-2 8 5l-8 9-5-5M2 13h5l2-3 3 5 2-4h4',
  'family.giving': 'M12 11l-4-4c-3-4 2-6 4-3 2-3 7-1 4 3ZM3 15h3l4-2h5q3 2 0 3h-4m5 0 4-2q3 0 1 2l-8 5-8-2H3',
  'data.accounts': 'M4 7h16v13H4zM8 4h9M4 11h16m-12 5h3',
  'data.year': 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 6v6l4 2M12 2v1m0 18v1M2 12h1m18 0h1',
  'data.categories': 'M3 4h7v7H3zm0 11h7v6H3zm11 0h7v6h-7zm3-12 4 4-4 4-4-4Z',
  'data.valuation': 'M3 8h6m-6 4h4m-4 4h4m5 3a7 7 0 1 1 8-4m1 0h-4m4 0v-4m-7-3v4l2 1',
  'data.docs': 'M18 13V5q0-2-2-2H5v17h6M9 7h5m-5 4h3m2 4a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0m1 3v4l2-1 2 1v-4',
  'data.network': 'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM6 16v-4h12v4m-6-8v4',
  'data.review': 'M7 6H2V1m0 5a10 10 0 1 1 1 11m6-5 3 3 5-6',
};

const metals = {
  bronze: ['#99522a','#ffd7a1','#fff0d8','#d88651','#ffce99','#a85430'],
  silver: ['#63738e','#d6e5f2','#fff','#98aabc','#fcffff','#74879f'],
  gold: ['#a0660d','#ffdc70','#fffdd4','#e49518','#ffeb95','#a96913'],
};
const enamel = {
  sunset: ['#ffb54e','#f46430','#b22e25','#781c1a'],
  marine: ['#80dbff','#428df0','#2546b3','#102666'],
  jade: ['#82e6c5','#1dbda3','#037769','#064039'],
  violet: ['#c4acff','#9371f4','#5942c0','#2a136f'],
  rose: ['#ffacc2','#ed6688','#b02557','#740c32'],
  ink: ['#90a9c6','#49678b','#263b56','#102641'],
  sea: ['#89e7ff','#2ba6c2','#096995','#073558'],
  honey: ['#ffdd6b','#ffa81c','#ce6207','#80380c'],
};
const series = {
  habit: ['sunset','sea','rose','honey','marine'],
  cashflow: ['jade','marine','honey','sea','violet'],
  asset: ['sea','marine','violet','jade','sunset'],
  invest: ['jade','ink','rose'],
  life: ['rose','violet','sunset','honey','ink','sea','marine','jade','sunset','violet','marine','rose'],
  family: ['marine','honey','jade','ink','sunset','rose','violet'],
  data: ['marine','sea','violet','jade','honey','ink','sunset'],
};
const palette = new Map(Object.keys(MEDAL_DIES).map((id,i,ids) => {
  const group = id.split('.')[0];
  const index = i - ids.findIndex(key => key.startsWith(group + '.'));
  return [id, series[group][index]];
}));
const stars = {bronze:1,silver:2,gold:3};
const spark = 'M0 -5Q.8 -1 4.6 0Q.8 1 0 5Q-.8 1-4.6 0Q-.8-1 0-5';
const linear = (id,colors) => `<linearGradient id="${id}" x1=".16" y1="0" x2=".84" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

function medallion({id,tier}, root) {
  const die = MEDAL_DIES[id];
  if (!die) return '';
  const [shade, ,mirror] = metals[tier];
  const tone = palette.get(id);
  const dark = enamel[tone][3];
  const number = stars[tier];
  const metal = `url(#${root}-${tier})`;
  const slug = `${root}-${id.replace('.', '-')}`;
  return `<g id="${slug}" stroke="none">
    <circle cx="64" cy="67" r="57" fill="${shade}"/>
    <circle cx="64" cy="64" r="57" fill="${metal}" stroke="${shade}" stroke-width=".8"/>
    <circle cx="64" cy="64" r="54" stroke="${mirror}" stroke-width="1" fill="none"/>
    <circle cx="64" cy="65" r="51" fill="${shade}"/>
    <circle cx="64" cy="64" r="49.5" fill="url(#${root}-${tone})"/>
    <circle cx="64" cy="64" r="46" fill="none" stroke="${mirror}" stroke-opacity=".55" stroke-width=".9" stroke-dasharray=".8 4.7" stroke-linecap="round"/>
    <circle cx="64" cy="64" r="41" fill="${metal}"/>
    <circle cx="64" cy="64" r="39" fill="url(#${root}-${tone})" stroke="${dark}"/>
    <path d="M29 53A37 37 0 0 1 96 45Q73 32 29 59Z" fill="#fff" opacity=".19"/>
    <g transform="translate(34 31) scale(2.5)" stroke-width="2.05" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${die}" stroke="${dark}" transform="translate(0 1)" opacity=".72"/>
      <path d="${die}" stroke="url(#${root}-porcelain)"/>
    </g>
    <path d="M36 81Q64 104 92 81Q88 96 64 101 40 96 36 81Z" fill="${dark}" opacity=".35"/>
    ${Array.from({length:number},(_,n)=>`<path d="${spark}" transform="translate(${64+(n-(number-1)/2)*11} ${number===3&&n!==1?92:94})" fill="${mirror}"/>`).join('')}
    <g fill="${metal}" stroke="${shade}" stroke-width=".6"><path d="M9 64l6-7 6 7-6 7zM107 64l6-7 6 7-6 7z"/></g>
    <path d="M20 30A56 56 0 0 1 80 11" stroke="#fff" opacity=".56" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="${spark}" fill="#fff" transform="translate(31 21) scale(1.6)"/>
  </g>`;
}

export function medalLibrary(items, root = 'aw') {
  return `<svg aria-hidden="true" class="ac-library" width="0" height="0" focusable="false"><defs>
    ${Object.entries({...metals,...enamel,porcelain:['#fff','#fff','#fff9eb','#ffe6bb']}).map(([name,colors]) => linear(root+'-'+name,colors)).join('')}
    ${items.map(item=>medallion(item,root)).join('')}
  </defs></svg>`;
}

export function medalHTML(item, root = 'aw') {
  if (!item || !Object.hasOwn(MEDAL_DIES, item.id)) return '';
  return `<svg class="ac-medal" data-metal="${item.unlocked?'polished':'unlit'}" data-tier="${item.tier}" aria-hidden="true" focusable="false" viewBox="0 0 128 128"><use href="#${root}-${item.id.replace('.', '-')}"/></svg>`;
}
