// Presentation only. Domain values, the ledger time zone and currencies are independent of language.
export const LANGUAGE_KEY='jiadice.language';
export const languages=Object.freeze({'zh-CN':'简体中文',en:'English'});
export const safeLanguage=value=>Object.hasOwn(languages,value)?value:'zh-CN';
// Use the first supported browser preference only on an unconfigured welcome page.
export function preferredLanguage(locales=[]){
  for(const locale of locales){
    const primary=String(locale).toLowerCase().split(/[-_]/)[0];
    if(primary==='zh')return 'zh-CN';
    if(primary==='en')return 'en';
  }
  return 'zh-CN';
}
export const language=()=>safeLanguage(globalThis.document?.documentElement?.lang);
export const english=()=>language()==='en';
export const localText=(zh,en)=>english()?en:zh;
export function savedLanguage(){
  try{return safeLanguage(localStorage.getItem(LANGUAGE_KEY));}catch{return 'zh-CN';}
}
export function saveLanguage(value){
  try{localStorage.setItem(LANGUAGE_KEY,safeLanguage(value));return true;}catch{return false;}
}
