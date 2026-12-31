import {english} from './locale.js?v=20261231.9';
import {labels} from './english.js?v=20261231.9';
import {formatEnglish} from './english-patterns.js?v=20261231.9';

const hasHan=/[\u3400-\u9fff]/u;
export function toEnglish(value){
  if(typeof value!=='string'||!hasHan.test(value))return value;
  const key=value.trim();
  const normalized=key.replace(/\s+/gu,' ');
  const result=Object.hasOwn(labels,normalized)?labels[normalized]:formatEnglish(normalized,labels);
  return result&&result!==key?value.replace(key,()=>result):value;
}
export const t=value=>english()?toEnglish(value):value;
