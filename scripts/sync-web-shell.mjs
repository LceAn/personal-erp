// Run after changing PRODUCT.build. --check is read-only and suitable for CI.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {PRODUCT} from '../Web/product-config.js';
const dir=new URL('../Web/',import.meta.url),check=process.argv.includes('--check');
if(!/^\d{8}\.\d+$/.test(PRODUCT.build))throw new Error('PRODUCT.build must use YYYYMMDD.sequence');
// Release and build numbers are independent. Public mirrors may pin VERSION.
const root=new URL('../',dir);
async function optional(name){
  try{return (await readFile(new URL(name,root),'utf8')).trim();}
  catch(error){if(error.code!=='ENOENT')throw error;return '';}
}
const release=PRODUCT.version;
const semver=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
if(!semver.test(release))throw new Error('Web 版本号应为 主版本.次版本.修订号');
if(PRODUCT.releasedAt.replaceAll('-','')!==PRODUCT.build.split('.')[0])throw new Error('发布日期与构建日期不一致');
const publicPin=await optional('VERSION');
if(publicPin){
  if(publicPin!==release)throw new Error('公开版本号与 VERSION 文件不一致');
}else{
  const {CHANGELOG}=await import('../Web/changelog.js');
  const [current,previous]=CHANGELOG;
  if(current?.version!==release||current.date!==PRODUCT.releasedAt)throw new Error('站内更新记录与 Web 版本号或日期不一致');
  if(previous){
    const older=previous.version.split('.').map(Number);
    const delta=release.split('.').map((n,i)=>Number(n)-older[i]).find(n=>n!==0);
    if(!delta||delta<0)throw new Error('本次版本号必须高于上一次发布');
  }
  const notes=await optional('CHANGELOG.md');
  if(notes&&notes.match(/^## \[[^\]]+\].*$/m)?.[0]!=='## ['+release+'] - '+PRODUCT.releasedAt)throw new Error('仓库更新记录与 Web 版本不一致');
  const readmePath=new URL('README.md',root);
  const readme=await optional('README.md'),title='Web '+release+'（构建 '+PRODUCT.build+'）。';
  const versionLine=/^Web \d+\.\d+\.\d+（构建 \d{8}\.\d+）。$/m;
  if(versionLine.test(readme)&&!readme.includes(title)){
    if(check)throw new Error('README 版本未同步，请运行 npm run sync:web-shell');
    await writeFile(readmePath,(await readFile(readmePath,'utf8')).replace(versionLine,title));
  }
}
const files=(await readdir(dir)).filter(name=>/\.(js|css|html)$/.test(name));
const assets=files.filter(name=>/\.(js|css)$/.test(name)&&name!=='service-worker.js').sort();
const shell=[...assets.map(name=>`./${name}?v=${PRODUCT.build}`),`./character-portrait.webp?v=${PRODUCT.build}`,`./character-equipment.webp?v=${PRODUCT.build}`,'./','./index.html','./app-icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
const changed=[];
for(const name of files){
  const path=new URL(name,dir),before=await readFile(path,'utf8');
  let after=before.replace(/\?v=\d{8}\.\d+/g,`?v=${PRODUCT.build}`);
  // 新增模块也必须带同一个构建号，避免同一模块加载两份，离线刷新漏掉依赖。
  if(name.endsWith('.js'))after=after.replace(/(\b(?:from\s*|import\s*(?:\(\s*)?)['"]\.\/[\w.-]+\.js)(?=['"])/g,`$1?v=${PRODUCT.build}`);
  if(name==='service-worker.js'){
    after=after.replace(/^(?:const APP_VERSION[^\n]*\n)?const CACHE_NAME[^\n]*/,`const APP_VERSION = "${PRODUCT.build}";\nconst CACHE_NAME = "personal-erp-shell-" + APP_VERSION;`);
    after=after.replace(/const APP_SHELL = \[[^;]*\];/,`const APP_SHELL = ${JSON.stringify(shell)};`);
    after=after.replace(/type: "SW_UPDATED", version: "[^"]+"/,'type: "SW_UPDATED", version: APP_VERSION');
  }
  if(after!==before){changed.push(name);if(!check)await writeFile(path,after);}
}
if(check&&changed.length)throw new Error(`Web version or cache graph is out of sync: ${changed.join(', ')}. Run npm run sync:web-shell.`);
console.log(JSON.stringify({build:PRODUCT.build,scriptsAndStyles:assets.length,mode:check?'checked':'updated',changed:changed.length,webRoot:fileURLToPath(dir)}));
