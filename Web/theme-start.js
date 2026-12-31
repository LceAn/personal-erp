// Runs before the stylesheets, including on the login page. Only the user's
// explicit preference is authoritative. Older builds cached the resolved color.
(() => {
  let mode = 'system', contrast = 'system';
  try {
    if(localStorage.getItem('jiadice.language')==='en')document.documentElement.lang='en';
    const saved = JSON.parse(localStorage.getItem('personal-erp.preferences.v1') || '{}');
    const value = saved?.theme;
    if (saved?.contrast === 'more' || saved?.contrast === 'standard') contrast = saved.contrast;
    if (value === 'light' || value === 'dark') mode = value;
  } catch { /* Restricted storage still follows the OS. */ }
  const dark = mode === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : mode === 'dark';
  const more = contrast === 'more' || (contrast === 'system' && window.matchMedia('(prefers-contrast: more)').matches);
  document.documentElement.dataset.contrast = more ? 'more' : 'standard';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#101115' : '#edeef2';
})();
