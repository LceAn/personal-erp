// An original ledger illustration. The front cover uses the same paper-and-ring motif as the app icon.
export function welcomeArt(){
  const days=Array.from({length:28},(_,i)=>{
    const x=317+i%7*22,y=110+Math.floor(i/7)*19;
    return `<rect x="${x}" y="${y}" width="14" height="13" rx="4" fill="${i===11?'#fa9854':i===18?'#70b79d':'#e6eae8'}"/>`;
  }).join('');
  const rings=Array.from({length:6},(_,i)=>`<g transform="translate(0 ${i*39})">
    <circle cx="125" cy="151" r="10" fill="#073f38" stroke="#a2dbb2" stroke-opacity=".3" stroke-width="2"/>
    <path d="M120 155C75 164 68 139 104 132" stroke="#12322c" stroke-opacity=".48" stroke-width="13" fill="none"/>
    <path d="M123 151C77 159 69 135 102 129" stroke="url(#entry-brass)" stroke-width="12" fill="none" stroke-linecap="round"/>
  </g>`).join('');
  return `<svg class="entry-book" viewBox="0 0 560 470" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="none">
    <defs>
      <linearGradient id="entry-case" x1="122" y1="87" x2="338" y2="398" gradientUnits="userSpaceOnUse">
        <stop stop-color="#44b493"/><stop offset=".48" stop-color="#167964"/><stop offset="1" stop-color="#075443"/>
      </linearGradient>
      <linearGradient id="entry-edge" x2="0" y2="1">
        <stop stop-color="#408b72"/><stop offset="1" stop-color="#073e37"/>
      </linearGradient>
      <linearGradient id="entry-face" x2=".8" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#f2f1e9"/>
      </linearGradient>
      <linearGradient id="entry-gold" x1=".2" y1="0" x2=".83" y2="1">
        <stop stop-color="#fff2a6"/><stop offset=".43" stop-color="#f9c260"/><stop offset="1" stop-color="#e88b33"/>
      </linearGradient>
      <linearGradient id="entry-brass" x1=".05" y1=".8" x2=".8" y2=".1">
        <stop stop-color="#bc7322"/><stop offset=".28" stop-color="#ffcf7d"/><stop offset=".39" stop-color="#fff6cb"/><stop offset=".75" stop-color="#e8aa43"/><stop offset="1" stop-color="#ffe093"/>
      </linearGradient>
      <linearGradient id="entry-card" x2="1" y2="1">
        <stop stop-color="#515e6b"/><stop offset=".5" stop-color="#233745"/><stop offset="1" stop-color="#0d2029"/>
      </linearGradient>
      <linearGradient id="entry-band" x2=".92" y2=".9">
        <stop stop-color="#fff" stop-opacity=".17"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="entry-paper" x1="0" y1=".5" x2="0" y2="1">
        <stop stop-color="#f4ebd3"/><stop offset="1" stop-color="#ddc8a7"/>
      </linearGradient>
      <filter id="entry-shadow" x="-.5" y="-.5" width="2" height="2">
        <feDropShadow dx="0" dy="24" stdDeviation="19" flood-color="#173c32" flood-opacity=".22"/>
        <feDropShadow dx="1" dy="5" stdDeviation="5" flood-color="#132f2b" flood-opacity=".11"/>
      </filter>
      <filter id="entry-soft" x="-.7" y="-.7" width="2.4" height="2.4">
        <feDropShadow dx="2" dy="8" stdDeviation="7" flood-color="#0f3226" flood-opacity=".22"/>
      </filter>
      <clipPath id="entry-card-clip"><rect x="278" y="242" width="224" height="138" rx="17"/></clipPath>
    </defs>
    <g class="entry-orbit" stroke="currentColor" stroke-width="1">
      <circle cx="274" cy="229" r="176"/><circle cx="274" cy="229" r="207"/><circle cx="274" cy="229" r="238" stroke-dasharray="2 8"/>
    </g>
    <g transform="rotate(-13 220 237)" filter="url(#entry-shadow)">
      <rect x="100" y="98" width="257" height="311" rx="24" fill="url(#entry-edge)"/>
      <rect x="109" y="87" width="243" height="308" rx="19" fill="url(#entry-paper)"/>
      <path d="M352 185v186q0 19-17 19H123m226-185v166q0 14-15 14H123" stroke="#fffef3" stroke-width="1.5" opacity=".85"/>
      <path d="M301 378v50l-16-11-15 11v-50" fill="#e99044"/>
      <rect x="99" y="74" width="251" height="308" rx="23" fill="#114e42"/>
      <rect x="98" y="69" width="252" height="308" rx="23" fill="url(#entry-case)" stroke="#7cbda1" stroke-width="1.6"/>
      <rect x="108" y="79" width="232" height="288" rx="16" stroke="#c1f0d8" stroke-width="1.5" stroke-opacity=".4" stroke-dasharray="3 4"/>
      <path d="M148 71v303" stroke="#073f31" stroke-opacity=".35" stroke-width="3"/>
      <path d="M150 72v300" stroke="#bce8cb" stroke-opacity=".2" stroke-width="2"/>
      ${rings}
      <g transform="translate(76 15) scale(.62)" opacity=".93">
        <path d="M182 245 268 171 353 245V365H182Z" stroke="url(#entry-brass)" stroke-width="8" stroke-linejoin="round"/>
        <path d="M204 290h32v47h-32zm48-33h32v80h-32zm48-34h31v114h-31z" fill="url(#entry-brass)"/>
      </g>
      <path d="M199 268h82m-61 13h40" stroke="#fcd78d" stroke-width="4" opacity=".85" stroke-linecap="round"/>
    </g>
    <g class="entry-float-calendar">
      <g transform="rotate(11 390 132)" filter="url(#entry-shadow)">
        <rect x="298" y="53" width="183" height="144" rx="19" fill="#c4c9c1"/>
        <rect x="298" y="47" width="183" height="145" rx="19" fill="url(#entry-face)" stroke="#fff" stroke-width="2"/>
        <path d="M298 92V66q0-19 19-19h145q19 0 19 19v26Z" fill="#f59460"/>
        <path d="M316 48h145q19 0 19 18v2" stroke="#ffbf8b" stroke-width="2"/>
        <circle cx="330" cy="66" r="7.5" fill="#ac542e"/><circle cx="447" cy="66" r="7.5" fill="#ac542e"/>
        <path d="M330 64V39m117 25V39" stroke-linecap="round" stroke-width="10" stroke="#334249"/>
        <path d="M328 62V40m117 22V40" stroke-linecap="round" stroke-width="3" stroke="#85928f"/>
        ${days}
      </g>
    </g>
    <g transform="rotate(8 378 300)" filter="url(#entry-shadow)">
      <rect x="278" y="247" width="224" height="138" rx="17" fill="#111922"/>
      <rect x="278" y="242" width="224" height="138" rx="17" fill="url(#entry-card)" stroke="#8798a3"/>
      <g clip-path="url(#entry-card-clip)">
        <path d="M440 231h80v163H357Z" fill="url(#entry-band)"/>
        ${Array.from({length:13},(_,i)=>`<ellipse cx="474" cy="381" rx="${40+i*8}" ry="${38+i*8}" stroke="#dcece8" stroke-opacity=".13"/>`).join('')}
      </g>
      <rect x="303" y="284" width="38" height="30" rx="6" fill="url(#entry-brass)"/>
      <path d="M303 295h10l4-4v-7m24 11h-10l-4-4v-7m-24 21h10l4 4v5m24-9h-10l-4 4v5M317 292h10v14h-10Z" stroke="#8a5b22" stroke-opacity=".67"/>
      <g stroke="#d6e7e7" stroke-width="3" stroke-linecap="round">
        <path d="M353 295q4 4 0 8m5-12q7 8 0 16m5-20q10 12 0 24"/>
        <path d="M304 352h25m11 0h25m11 0h25" stroke-width="6" opacity=".55"/>
      </g>
      <circle cx="450" cy="269" r="13" fill="#ef7851"/><circle cx="465" cy="269" r="13" fill="#ffbe57" fill-opacity=".94"/>
    </g>
    <g class="entry-float-coin"><g transform="rotate(-13 295 368)" filter="url(#entry-soft)">
      <circle cx="286" cy="370" r="52" fill="#ad5919"/>
      <circle cx="289" cy="366" r="52" fill="url(#entry-brass)"/>
      <circle cx="289" cy="366" r="45" fill="#cf7628"/>
      <circle cx="289" cy="368" r="43" fill="url(#entry-gold)" stroke="#ffffcb"/>
      <path d="m271 348 18 19 18-19m-18 19v24m-16-22h32m-32 11h32" stroke-linejoin="round" stroke-linecap="round" stroke-width="6" stroke="#a86225"/>
      <path d="m271 346 18 19 18-19m-18 19v24m-16-22h32m-32 11h32" stroke-linejoin="round" stroke-linecap="round" stroke-width="5" stroke="#fff0ac"/>
    </g></g>
    <path d="M67 57q2 14 16 16-14 2-16 16-2-14-16-16Q65 71 67 57ZM512 183q1 11 12 13-11 1-12 13-2-12-13-13 11-2 13-13Z" fill="#f2af54"/>
  </svg>`;
}
