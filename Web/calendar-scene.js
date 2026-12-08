// A single scalable landscape. The sky, water and distant hills share the
// calendar palette, so the same drawing also works in night mode and offline.
export const calendarScene = `<svg class="calendar-scene" viewBox="0 0 480 144" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="cal-sky" x2="0" y2="1">
      <stop stop-color="var(--sky)"/><stop offset=".67" stop-color="var(--horizon)"/>
    </linearGradient>
    <linearGradient id="cal-lake" x2="0" y2="1">
      <stop stop-color="var(--horizon)"/><stop offset="1" stop-color="var(--lake)"/>
    </linearGradient>
    <linearGradient id="cal-mist" x2="0" y2="1">
      <stop stop-color="var(--ridge)"/><stop offset="1" stop-color="var(--horizon)"/>
    </linearGradient>
    <radialGradient id="cal-glow">
      <stop stop-color="var(--sun)" stop-opacity=".84"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/>
    </radialGradient>
    <g id="cal-fir">
      <path d="M0 0l-2 7 1-.4-3.2 6.1 1.8-.6-4 6.3 2.7-.6-5.1 6.9 3-.7-5.2 6.9L0 29l10.5 2-5-7 2.8.8-4.8-7 2.7.7-3.7-6.7 1.9.8-3-6.1 1 .4Z"/>
      <path d="M-.6 20h1.2l.6 15h-2.4Z"/>
    </g>
    <g id="cal-grove">
      <use href="#cal-fir" transform="translate(0 12) scale(.7)"/>
      <use href="#cal-fir" transform="translate(8 4) scale(.95)"/>
      <use href="#cal-fir" transform="translate(17 16) scale(.65)"/>
      <use href="#cal-fir" transform="translate(26 0) scale(1.1)"/>
      <use href="#cal-fir" transform="translate(34 10) scale(.82)"/>
    </g>
  </defs>
  <path fill="url(#cal-sky)" d="M0 0h480v144H0z"/>
  <circle fill="url(#cal-glow)" cx="324" cy="62" r="111"/>
  <circle fill="var(--sun)" cx="324" cy="56" r="23"/>
  <g fill="var(--light)" opacity=".64">
    <path d="M166 39q35-1 48-5 8-2 16 0t42 4l-69 2zM343 23q34-4 46-3l18 3zM293 64l57-3 27 2-48 2z"/>
  </g>
  <path fill="url(#cal-mist)" d="M0 59l42-16 36 14 25-4 13 2 21-7 19 5 21-9 10 3 6-2 26 14 9-1 23 9 20 2 10-4 19 3 7-2 19 4 28-13 13 4 24-10 14 2 39-16 36 6v67H0Z"/>
  <path fill="var(--ridge)" opacity=".58" d="M0 43l68 17 18-4 19 7 14-3 21 4 9-4 23 1 33 12 24-3 17 8 39 6 56-11 11 2 17-7 17 2 44-16 50-5v49H0Z"/>
  <path fill="url(#cal-lake)" d="M0 93h480v51H0z"/>
  <path fill="var(--middle)" d="M0 67l74-14 24 10 12-1 23 9 14-1 49 10 9 5 31 1 34 8H0zM314 94l36-8 22-3 30-13 13 1 20-7 20 1 25-11v41z"/>
  <path fill="var(--near)" d="M0 65l44 8 27-5 33 8 8 4 47 9 19 6 38 3 19 4H0zM355 100l24-4 16-5 21-2 14-6 18 2 32-10v28z"/>
  <g fill="var(--near)">
    <use href="#cal-grove" transform="translate(384 83) scale(.32)"/>
    <use href="#cal-grove" transform="translate(397 78) scale(.47)"/>
    <use href="#cal-grove" transform="translate(415 71) scale(.55)"/>
    <use href="#cal-grove" transform="translate(432 66) scale(.66)"/>
  </g>
  <g fill="none" stroke="var(--light)" stroke-linecap="round" opacity=".84">
    <path d="M185 97h72m39 0h38m-30 3h34m-30 4h48m-55 3h33m-119 1h46m-73 12h70m13-6h26m11-2h36m-32 4h12m4 4h22m-51 4h31m17-12h54m-138 22h58m-71-6h25"/>
    <path d="M308 101h16m-6 8h28m-30 10h15m-19 10h37" stroke-width="2"/>
  </g>
  <g fill="none" stroke="var(--pine)" stroke-width="1.6" stroke-linecap="round">
    <path d="M252 35q5-1 9 4 2-6 8-7m5 15q4 0 6 3 2-4 5-5m-52-1q4 0 6 3 2-4 5-4"/>
  </g>
  <g fill="var(--pine)">
    <path d="M267 113h26l-5 3h-17Z"/><path d="M279 111V91q-3 12-10 20Z" fill="var(--light)"/><path d="M281 111V96l9 15Z" fill="var(--sail)"/>
    <path d="M326 144l25-5 23-2 17-6 24-4 21-10 19-9 25-3v39Z"/>
    <use href="#cal-grove" transform="translate(388 111) scale(.65)"/>
    <use href="#cal-grove" transform="translate(409 91) scale(1)"/>
    <use href="#cal-grove" transform="translate(433 57) scale(1.64)"/>
    <use href="#cal-fir" transform="translate(465 36) scale(2.34)"/>
  </g>
</svg>`;
