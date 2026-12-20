// 家底册 · 本机连接器，Node.js 22+，仅在明确配对后安装到当前 Mac 用户。
import {createHash} from 'node:crypto';
import {access,copyFile,lstat,mkdir,open,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline/promises';

const sha=b=>createHash('sha256').update(b).digest('hex');
const home=homedir(),dir=join(home,'Library/Application Support/JiadiceDrive');
const drive=join(home,'Library/Mobile Documents/com`apple`CloudDocs');
const config=join(dir,'device.json'),main=join(dir,'sync.mjs');
const label='cn.jiadice.drive',plist=join(home,'Library/LaunchAgents',label+'.plist');
const self=fileURLToPath(import.meta.url);
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function endpoint(site){
  const url=new URL(site);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('请使用 HTTPS 地址');
  return url.origin+'/api/cloud/device';
}
async function rpc({site,token},payload){
  const r=await fetch(endpoint(site),{method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
    headers:{'content-type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload)});
  const result=await r.json();
  if(!r.ok)throw Error(result.error||'请检查连接');
  return result;
}
async function folder(parent,child){
  const path=join(parent,child);
  try{await mkdir(path,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
  if(!(await lstat(path)).isDirectory())throw Error('专用目录不可用');
  return path;
}
export async function syncDevice(device,base=drive,call=rpc){
  const send=data=>call(device,data);
  const job=await send({action:'status'});
  if(!job.collect&&!job.backup)return;
  let problem='',root;
  try{
    if(!/^[a-f0-9]{8}$/.test(device.folder))throw Error('配对数据无效');
    await access(base,constants.W_OK);
    root=await folder(base,'家底册-'+device.folder);
  }catch{await send({action:'report',problem:'drive'});return;}
  if(job.backup)try{
    const target=await folder(root,'账本备份');
    const {content,digest,name}=await send({action:'backup'});
    if(!/^Jiadice-[a-z0-9TZ-]+\.json$/i.test(name)||sha(content)!==digest||!Array.isArray(JSON.parse(content).logs))throw Error('备份未通过校验');
    const tmp=join(target,'.'+name+'.partial'),dest=join(target,name);
    await writeFile(tmp,content,{mode:0o600,flag:'wx'});
    await rename(tmp,dest);
    if(sha(await readFile(dest))!==digest)throw Error('写入校验失败');
    await send({action:'ack',digest,name});
  }catch{problem='backup';}
  if(job.collect)try{
    const inbox=await folder(root,'账单收件箱');
    let sent=0;
    device.seen??=[];
    for(const file of await readdir(inbox,{withFileTypes:true})){
      const name=file.name;
      if(!file.isFile()||name.startsWith('.')||name.startsWith(String.fromCharCode(126))||!/\.(csv|xlsx)$/i.test(name))continue;
      const handle=await open(join(inbox,name),constants.O_RDONLY|constants.O_NOFOLLOW);
      try{
        const info=await handle.stat();
        if(!info.isFile()||!info.size||info.size>12*1024*1024){problem||='file';continue;}
        if(Date.now()-info.mtimeMs<5000)continue;
        const bytes=await handle.readFile();
        if((await handle.stat()).mtimeMs!==info.mtimeMs)continue;
        const digest=sha(bytes);
        if(device.seen.includes(digest))continue;
        await send({action:'upload',name,data:bytes.toString('base64')});
        device.seen.push(digest);
        if(++sent===5)break;
      }finally{await handle.close();}
    }
  }catch{problem||='file';}
  await send({action:'report',problem});
}
async function save(data){
  await writeFile(config+'.tmp',JSON.stringify(data),{mode:0o600});
  await rename(config+'.tmp',config);
}
async function run(){
  if(process.platform!=='darwin'||Number(process.versions.node.split('.')[0])<22)throw Error('请在 macOS 使用 Node.js 22 以上版本。');
  const user='gui/'+process.getuid(),cmd=process.argv[2];
  if(cmd==='remove'){
    try{execFileSync('/bin/launchctl',['bootout',user+'/'+label]);}catch{}
    for(const file of [config,plist,main])await rm(file,{force:true});
    console.log('已移除本机连接器。请在家底册解除配对。云盘文件已保留。');return;
  }
  if(cmd==='sync'){
    const device=JSON.parse(await readFile(config,'utf8'));
    await syncDevice(device);await save(device);return;
  }
  const site=new URL(process.argv[3]||'http://localhost:4173').origin;
  endpoint(site);await access(drive,constants.W_OK);
  await mkdir(dir,{recursive:true,mode:0o700});
  await mkdir(join(home,'Library/LaunchAgents'),{recursive:true});
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const code=await rl.question('仅在信任此服务器时继续 '+site+'，输入一次性配对码并回车：');
  rl.close();
  if(!code.trim())return;
  const info=await rpc({site},{action:'pair',code:code.trim()});
  await save({site,token:info.token,folder:info.folder});
  if(self!==main)await copyFile(self,main);
  await writeFile(plist,`<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>${xml(main)}</string><string>sync</string></array>
<key>RunAtLoad</key><true/><key>StartInterval</key><integer>300</integer></dict></plist>`,{mode:0o600});
  try{execFileSync('/bin/launchctl',['bootout',user+'/'+label],{stdio:'ignore'});}catch{}
  execFileSync('/bin/launchctl',['bootstrap',user,plist]);
  console.log('已配对，每 5 分钟检查任务。请返回网页刷新并选择所需服务。');
}
if(self===process.argv[1])run().catch(e=>{console.error(e.message);process.exitCode=1;});
