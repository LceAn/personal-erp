// Decorative outlines for the upper corner of an inventory card. The larger
// viewBox lets details read at card size without reusing the compact row icon.
const drawings = {
  laptop: `
    <path d="M27 64V21a5 5 0 0 1 5-5h64a5 5 0 0 1 5 5v43l13 11a4 4 0 0 1-3 7H17a4 4 0 0 1-3-7z"/>
    <path d="M27 64h74M33 23h62v35H33zM18 75h92m-57-6h22m-21 7 3 3h14l3-3"/>
    <path opacity=".55" d="m42 50 19-19m-7 19 11-11"/>
  `,
  desktop: `
    <rect x="12" y="21" width="67" height="45" rx="4"/><path d="M17 26h57v31H17zM43 66v12m8-12v12m-17 1h26"/>
    <rect x="87" y="14" width="26" height="66" rx="4"/><path d="M92 21h16M92 28h16M94 69h.1m5 0h.1"/>
    <circle cx="100" cy="57" r="6"/><path opacity=".55" d="m26 48 15-15m-5 15 7-7M14 84h100"/>
  `,
  device: `
    <rect x="17" y="16" width="94" height="53" rx="5"/><path d="M23 22h82v39H23zM60 69v12m8-12v12m-21 1h34"/>
    <path opacity=".55" d="m33 52 23-22M47 52l11-11M15 85h98"/>
  `,
  memory: `
    <path d="M14 35h100v25h-8v5H76l-3-5h-6l-3 5H22v-5h-8z"/>
    <path d="M24 41h13v11H24zm17 0h13v11H41zm17 0h13v11H58zm17 0h13v11H75zm17 0h13v11H92z"/>
    <path d="M24 59v5m5-5v5m5-5v5m5-5v5m5-5v5m5-5v5m5-5v5m5-5v5m20-5v5m5-5v5m5-5v5m5-5v5m5-5v5m5-5v5"/>
    <path opacity=".55" d="M24 28h74m-62 45h58"/>
  `,
  solidDrive: `
    <rect x="13" y="35" width="102" height="25" rx="4"/><circle cx="22" cy="47.5" r="3"/>
    <path d="M32 41h18v13H32zm24 0h19v13H56zm25 2h10v9H81zm19-8v25m5-21v4m0 4v4m0 4v3m5-19v4m0 4v4m0 4v3"/>
    <path opacity=".55" d="M50 46h6m19 0h6m-56 1h7m-11 20h86"/>
  `,
  hardDrive: `
    <rect x="32" y="10" width="64" height="74" rx="7"/><circle cx="62" cy="39" r="19"/><circle cx="62" cy="39" r="6"/>
    <path d="M40 19h.1M88 19h.1M40 75h.1M88 75h.1M53 74h22m8-10-14-9m17 6L72 48"/>
    <circle cx="84" cy="64" r="4"/><path opacity=".55" d="M26 88h76m-49-61a15 15 0 0 0-6 13"/>
  `,
  graphics: `
    <path d="M19 32h89a4 4 0 0 1 4 4v25a4 4 0 0 1-4 4H19zM19 38H9v-9m3 10v29h7m20-3v6h23v-6m6 0v6h22v-6"/>
    <circle cx="47" cy="48.5" r="11"/><circle cx="82" cy="48.5" r="11"/>
    <path d="M47 45v7m-3.5-3.5h7m31.5-3.5v7m-3.5-3.5h7m14-7h6m-6 5h6m-6 5h6"/>
    <path opacity=".55" d="M22 26h83m-77 53h73"/>
  `,
  board: `
    <rect x="26" y="13" width="76" height="68" rx="5"/><rect x="40" y="26" width="26" height="23" rx="2"/>
    <path d="M71 24v27m5-27v27m5-27v27m5-27v27M39 56h53m-53 8h42m-42 8h26M32 23v28m58 20h6"/>
    <path opacity=".55" d="M46 31h14v13H46zM20 86h88m-14-66h.1"/>
  `,
  chip: `
    <rect x="38" y="22" width="52" height="52" rx="5"/><rect x="48" y="32" width="32" height="32" rx="3"/>
    <path d="M47 15v7m11-7v7m12-7v7m11-7v7M47 74v7m11-7v7m12-7v7m11-7v7M31 31h7m-7 11h7m-7 12h7m-7 11h7m52-34h7m-7 11h7m-7 12h7m-7 11h7"/>
    <path opacity=".55" d="M55 48h18m-9-9v18"/>
  `,
  server: `
    <rect x="33" y="14" width="62" height="61" rx="6"/><path d="M39 22h50v44H39zM46 27h7v33h-7zm11 0h7v33h-7zm11 0h7v33h-7zm11 0h5v33h-5z"/>
    <path d="M43 70h.1m5 0h.1m5 0h.1m-16 5v5h9v-5m35 0v5h9v-5"/>
    <path opacity=".55" d="M27 84h74m-49-29h.1m10 0h.1m10 0h.1m10 0h.1"/>
  `,
  router: `
    <rect x="21" y="53" width="86" height="20" rx="5"/><path d="M33 53V25m62 28V25M29 63h.1m5 0h.1m5 0h.1m43 1h14M30 73v4m68-4v4"/>
    <path opacity=".65" d="M48 31a23 23 0 0 1 32 0m-26 6a14 14 0 0 1 20 0m-14 6a6 6 0 0 1 8 0"/>
  `,
  keyboard: `
    <rect x="15" y="31" width="98" height="33" rx="5"/>
    <path d="M23 39h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h9M23 47h8m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h6m3 0h7M23 55h10m4 0h9m4 0h31m4 0h9m4 0h6"/>
    <path opacity=".55" d="M23 71h82"/>
  `,
  mouse: `<rect x="43" y="15" width="42" height="65" rx="20"/><path d="M64 15v27m-21 0h42m-24-17h6v11h-6z"/><path opacity=".55" d="M51 52v8a13 13 0 0 0 13 13"/>`,
  phone: `<rect x="42" y="11" width="44" height="74" rx="8"/><path d="M47 20h34v55H47zm10-5h14m-15 64h16"/><circle cx="53" cy="26" r="2"/><path opacity=".55" d="m54 62 20-20m-12 20 12-12"/>`,
  tablet: `<rect x="20" y="16" width="88" height="61" rx="6"/><path d="M26 22h76v49H26zm38-3h.1m-7 55h14"/><path opacity=".55" d="m39 61 31-29M53 61l16-16"/>`,
  watch: `<path d="m50 30 4-17h20l4 17m-28 36 4 17h20l4-17"/><rect x="44" y="30" width="40" height="36" rx="10"/><path d="M84 43h5v9h-5M64 38v11l7 5"/><path opacity=".55" d="M55 19h18m-18 57h18"/>`,
  camera: `
    <path d="M21 32h24l6-11h24l7 11h24a5 5 0 0 1 5 5v31a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5V37a5 5 0 0 1 5-5zm6-5h11m52 13h9"/>
    <circle cx="64" cy="52" r="17"/><circle cx="64" cy="52" r="10"/><path opacity=".55" d="M25 45v18m33-13a7 7 0 0 1 6-5"/>
  `,
  headphones: `
    <path d="M34 54V45a30 30 0 0 1 60 0v9m-54-5v-4a24 24 0 0 1 48 0v4"/>
    <rect x="30" y="51" width="15" height="23" rx="6"/><rect x="83" y="51" width="15" height="23" rx="6"/>
    <path opacity=".55" d="M37 57v11m54-11v11m-46 12h38"/>
  `,
  speaker: `
    <rect x="43" y="13" width="42" height="69" rx="6"/><circle cx="64" cy="30" r="6"/><circle cx="64" cy="57" r="13"/><circle cx="64" cy="57" r="5"/>
    <path opacity=".55" d="M37 88h54M32 40a17 17 0 0 0 0 20m64-20a17 17 0 0 1 0 20"/>
  `,
  game: `<path d="M39 32h50c11 0 17 11 19 26s-6 18-16 10l-10-8H46l-10 8c-10 8-18 5-16-10s8-26 19-26zM38 43v15m-7-7h14m41-7h.1m6 6h.1m-12 0h.1m6 6h.1M58 45h12"/>`,
  accessory: `<path d="M24 35h29v20H24zm29 4h11v12H53M16 39h8m-8 13h8m40-7h28a10 10 0 0 1 0 20H75m0-5v10h-9V60z"/><path opacity=".55" d="M31 42h11m-11 6h11"/>`,
  book: `<path d="M18 29c15-3 30 0 46 10 16-10 31-13 46-10v41c-16-3-31 0-46 8-15-8-30-11-46-8zM64 39v39M26 39c10 0 20 2 30 7m-30 3c10 0 20 2 30 7m16-10c10-5 20-7 30-7m-30 17c10-5 20-7 30-7"/>`,
  car: `<path d="M24 55l9-21a5 5 0 0 1 5-3h52a5 5 0 0 1 5 3l9 21m-80 0h80a5 5 0 0 1 5 5v12H19V60a5 5 0 0 1 5-5zm3 17v7h12v-7m50 0v7h12v-7M29 63h12m46 0h12m-48 2h26M36 48h56"/>`,
  home: `<rect x="26" y="20" width="76" height="55" rx="4"/><path d="M26 44h76m-76 16h76m-66 15v7m56-7v7M59 33h10m-10 19h10m-10 15h10"/>`,
  target: `<circle cx="62" cy="48" r="28"/><circle cx="62" cy="48" r="18"/><circle cx="62" cy="48" r="8"/><path d="m62 48 32-32m-6 2v6h6"/>`,
  box: `<path d="m30 32 34-15 34 15v37L64 84 30 69zm0 0 34 15 34-15m-34 15v37M47 24l34 15v14"/><path opacity=".55" d="m38 62 14 7"/>`,
};

const themes = {
  hardware: ['memory','solidDrive','hardDrive','chip','board','graphics','server','router'],
  media: ['camera','headphones','speaker','game'],
};

export function inventoryArt(icon) {
  const key = Object.hasOwn(drawings,icon) ? icon : 'box';
  const tone = Object.keys(themes).find(theme => themes[theme].includes(key)) || 'default';
  return `<span class="inventory-art" data-inventory-icon="${key}" data-art-tone="${tone}" aria-hidden="true">
    <svg viewBox="0 0 128 94" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" focusable="false">${drawings[key]}</svg>
  </span>`;
}
