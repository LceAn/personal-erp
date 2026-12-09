// Run after changing PRODUCT.build. --check is read-only and suitable for CI.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {PRODUCT} from '../Web/product-config.js';
const dir=new URL('../Web/',import.meta.url),check=process.argv.includes('--check');
if(!/^\d{8}\.\d+$/.test(PRODUCT.build))throw new Error('PRODUCT.build must use YYYYMMDD.sequence');
const files=(await readdir(dir)).filter(name=>/\.(js|css|html)$/.test(name));
const assets=files.filter(name=>/\.(js|css)$/.test(name)&&name!=='service-worker.js').sort();
const shell=[...assets.map(name=>`./${name}?v=${PRODUCT.build}`),`./character-portrait.webp?v=${PRODUCT.build}`,`./character-equipment.webp?v=${PRODUCT.build}`,`./achievement-medals.webp?v=${PRODUCT.build}`,'./','./index.html','./app-icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
const changed=[];
for(const name of files){
  const path=new URL(name,dir),before=await readFile(path,'utf8');
  let after=before.replace(/\?v=\d{8}\.\d+/g,`?v=${PRODUCT.build}`);
  if(name==='service-worker.js'){
    after=after.replace(/^(?:const APP_VERSION[^\n]*\n)?const CACHE_NAME[^\n]*/,`const APP_VERSION = "${PRODUCT.build}";\nconst CACHE_NAME = "personal-erp-shell-" + APP_VERSION;`);
    after=after.replace(/const APP_SHELL = \[[^;]*\];/,`const APP_SHELL = ${JSON.stringify(shell)};`);
    after=after.replace(/type: "SW_UPDATED", version: "[^"]+"/,'type: "SW_UPDATED", version: APP_VERSION');
  }
  if(after!==before){changed.push(name);if(!check)await writeFile(path,after);}
}
if(check&&changed.length)throw new Error(`Web version or cache graph is out of sync: ${changed.join(', ')}. Run npm run sync:web-shell.`);
console.log(JSON.stringify({build:PRODUCT.build,scriptsAndStyles:assets.length,mode:check?'checked':'updated',changed:changed.length,webRoot:fileURLToPath(dir)}));
