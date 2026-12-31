// Two original paper landscapes for the recap covers. Shared scenery uses
// local SVG primitives, including offline and in the reduced-motion view.
const forest=(x,y,n,size,slope)=>Array.from({length:n},(_,i)=>{
  const h=size*(.4+((i*17+3)%13)/19);
  return `<use href="#rv-pine" transform="translate(${x+i*size*.21} ${y-i*slope}) scale(${(h/40).toFixed(2)})"/>`;
}).join('');

// The PNG uses fixed print colors even when the app switches to dark mode.
export function reviewPalette(annual){
  return annual
    ?{sky:'#333954',haze:'#efc2aa',middle:'#4d4c63',lake:'#53536d',near:'#38394f',front:'#1c1f30'}
    :{sky:'#f8eae0',haze:'#ffe2b0',middle:'#766973',lake:'#b39081',near:'#574d59',front:'#393342'};
}

export function reviewLandscape(annual,card=false){
  const palette=reviewPalette(annual);
  const viewport=card?'x="0" y="300" width="1080" height="540" viewBox="100 0 480 240"':'class="rv-scene" viewBox="0 0 620 240"';
  const scene=`<svg ${viewport} fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="rv-sky" x2="0" y2="1">
        <stop stop-color="var(--rv-sky)"/><stop offset=".74" stop-color="var(--rv-haze)"/>
      </linearGradient>
      <linearGradient id="rv-sun" x2=".2" y2="1">
        <stop stop-color="#ffdb99"/><stop offset="1" stop-color="#ff7025"/>
      </linearGradient>
      <linearGradient id="rv-water" x2=".04" y2="1">
        <stop stop-color="var(--rv-haze)"/><stop offset="1" stop-color="var(--rv-lake)"/>
      </linearGradient>
      <radialGradient id="rv-halo"><stop stop-color="#ffa656" stop-opacity=".68"/><stop offset="1" stop-color="#ffa656" stop-opacity="0"/></radialGradient>
      <path id="rv-pine" d="M-1 0v-5l-9 1 6-9-5 1 6-10-4 1 5-10-2 1 4-10 4 10-2-1 5 10-4-1 6 10-5-1 6 9-9-1v5Z"/>
    </defs>
    <path fill="url(#rv-sky)" d="M0 0h620v240H0z"/>
    <ellipse cx="360" cy="127" rx="160" ry="127" fill="url(#rv-halo)"/>
    <circle cx="360" cy="104" r="48" fill="url(#rv-sun)"/>
    ${annual?`<g fill="#fff5df" opacity=".84">
      <path d="m245 36 1.2 4.7L251 42l-4.8 1.3L245 48l-1.2-4.7L239 42l4.8-1.3ZM516 21l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
      ${Array.from({length:42},(_,i)=>`<circle cx="${44+(i*137)%574}" cy="${5+(i*i*31)%74}" r="${i%3===0?1:.6}" opacity="${.45+i%5/10}"/>`).join('')}
      <path d="m410 41 56-29-54 30Z"/>
    </g>`: `<path stroke="#754431" stroke-width="1.7" stroke-linecap="round" d="M236 61q6-2 10 4 3-7 9-7M272 49q9-2 14 6 3-10 11-11M260 76q4-1 7 3 2-5 6-5"/>`}
    <path fill="#fff2e2" opacity=".38" d="M143 85q46-2 69-6 10-1 26 4l40 2Zm211 5 47-4 12-3q12-3 25 3l35 4zm-47 26 16-3 12 1 24 3Z"/>
    ${annual?`<path fill="#898993" d="M0 89l102-5 36-21 12 3 38-30 25 23 11 1 38 32 35 6 29 22 19-1 24 9 37-23 16-1 47-40 19 13 24-19 23 16 30 7 59-41v137H0Z"/>
    <path fill="#ece8e4" d="m106 82 32-19 12 3 38-30-7 20 5 8-17-1-15 15 2-9-9 6-9-8Zm82-46 25 23 11 1 38 32-36-20-16 2 4-6-11-6Zm241 63 40-35-6 15 4 2-13 1-18 15 3-7Zm57-20 26-21 23 16-16-5 9 14-18-14-12 14 2-8Z"/>
    <path fill="#555970" d="M0 133 121 75l27 13 25-4 71 26 16-2 70 33 50 4 32-17 66-20 25-14 19-1 29-17 18 4 51-40v129H0z"/>
    <path fill="#b2abb1" d="m108 92 13-17 27 13-19-3 11 12-21-15Zm422-4 21-12 18 4 51-40-19 27 5 4-18 2-19 15 2-5Z"/>`:
    `<path fill="#cba28b" d="M0 85q88-52 150 0t104 22q34-15 70 15t93-8q27-22 52-15t54-18q39-45 97-27v119H0Z"/>
    <path fill="#967e78" d="M0 91q44-53 127-11t109 39q38-7 66 12t89 4q32-26 63-23t89-28q49-23 77-22v119H0Z"/>`}
    <path fill="var(--rv-middle)" d="M0 66q69 5 123 37l44-4 38 17 38 4 72 35 46 5 64-20 20-1 46-20 42-5 87-47v126H0Z"/>
    <path fill="url(#rv-water)" d="M0 162h620v78H0z"/>
    <path stroke="#ffda9e" stroke-width="1.5" stroke-linecap="round" opacity=".9" d="M321 165h82m-65 4h46m-18 4h36m-69 1h16m-32 5h54m-32 4h45m-15 5h38m-77 2h27m-11 6h39m-57 5h23m9 4h27m-50 7h39m-64 6h36m25 4h33m-74 4h45"/>
    <path fill="var(--rv-near)" d="M0 118q96-18 196 15l89 35H0Zm388 50 102-29 59-6 71-35v69Z"/>
    <path fill="var(--rv-near)" opacity=".42" d="m284 169-107 14L0 176v-7Zm112 1 134 11 90-13Z"/>
    <g fill="var(--rv-near)">${forest(438,158,33,27,1.7)}${forest(98,127,26,22,-1.2)}</g>
    ${annual?`<path fill="#272834" d="m448 196 50-31 59-15 63-29v119H387Z"/>
    <g fill="#272834">${forest(514,172,12,46,3)}</g>
    <g transform="translate(447 127)">
      <path fill="#24202a" d="M0 43 23 17l24 2 24 21-4 1v20H5V43Z"/>
      <path fill="#653f35" d="m6 43 17-20 18 20v18H6Z"/>
      <path fill="#f6dfcb" d="M-2 43 22 15l30 1 22 24-32 2-19-21L3 44Z"/>
      <path stroke="#2b2530" stroke-width="5" d="M48 22V10"/>
      <path stroke="#f6dfcb" opacity=".58" stroke-width="2" stroke-linecap="round" d="M48 4q1-8 10-9t20-11"/>
      <path fill="#ffc168" d="M12 45h8v9h-8zm14 0h8v9h-8zm22-1h5v8h-5zm9 0h5v8h-5z"/>
    </g>`:`<g transform="translate(301 142)">
      <path fill="#fff8eb" d="M0 41h22V0Zm26-29v29h13Z"/>
      <path fill="#393637" d="M-5 43h50l-10 7H3Z"/><path fill="#fff6dc" opacity=".45" d="m2 52 35 1-15 23Z"/>
    </g>`}
    <path fill="var(--rv-front)" d="M0 146q65-10 123 25t92 31l92 38H0Zm365 94 89-31 72-19 94-38v88Z"/>
    <g fill="var(--rv-front)">${forest(88,190,10,55,-2.7)}${forest(519,191,10,61,3.3)}${forest(565,189,5,92,5)}</g>
    <path stroke="#fff" opacity=".28" stroke-linecap="round" d="M215 177h56m-13 12h27m-75-4h24m185-12h45m-92 54h23m16-27h34m-157 1h48"/>
  </svg>`;
  return card?scene.replace(/var\(--rv-(\w+)\)/g,(_,color)=>palette[color]):scene;
}
