import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {mkdir,readFile,rename,rm,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';

const fail=(message,statusCode=422)=>Object.assign(new Error(message),{statusCode});
export function normalizeCardNumber(value){
  if(typeof value!=='string')return '';
  const digits=value.normalize('NFKC').replace(/[\s-]/gu,'');
  return /^\d{13,19}$/.test(digits)?digits:'';
}

export function cardVaultOrigin(request,configured){
  const origin=request.headers.origin;
  if(configured&&origin===configured){
    return request.headers.host===new URL(configured).host&&request.headers['x-forwarded-proto']==='https'&&
      [undefined,'same-origin'].includes(request.headers['sec-fetch-site']);
  }
  try{
    const url=new URL(origin);
    return url.origin===origin&&url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&
      [undefined,'same-origin'].includes(request.headers['sec-fetch-site'])&&request.headers.host===url.host&&
      ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket.remoteAddress);
  }catch{return false;}
}

export class CardVault{
  constructor(directory){this.directory=join(directory,'card-vault');}
  async key(){
    if(!this.keyPromise)this.keyPromise=(async()=>{
      await mkdir(this.directory,{recursive:true,mode:0o700});
      const file=join(this.directory,'.key');
      try{await writeFile(file,randomBytes(32),{mode:0o600,flag:'wx'});}catch(err){if(err.code!=='EEXIST')throw err;}
      const key=await readFile(file);
      if(key.length!==32)throw Error('卡号保险库密钥不可读取');
      return key;
    })().catch(err=>{this.keyPromise=null;throw err;});
    return this.keyPromise;
  }
  path(owner,accountID){
    const hash=createHash('sha256').update(JSON.stringify([owner,accountID])).digest('hex');
    return join(this.directory,hash+'.enc');
  }
  async has(owner,accountID){
    try{return (await stat(this.path(owner,accountID))).isFile();}
    catch(error){if(error.code==='ENOENT')return false;throw error;}
  }
  async save(owner,accountID,number){
    const digits=normalizeCardNumber(number);
    if(!digits)throw fail('请输入 13 至 19 位完整卡号。');
    const key=await this.key(),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(Buffer.from(JSON.stringify([owner,accountID])));
    const encrypted=Buffer.concat([cipher.update(digits,'utf8'),cipher.final()]);
    const path=this.path(owner,accountID), temp=path+'.'+randomBytes(6).toString('hex')+'.tmp';
    try{await writeFile(temp,Buffer.concat([iv,cipher.getAuthTag(),encrypted]),{mode:0o600,flag:'wx'});await rename(temp,path);}
    finally{await rm(temp,{force:true});}
  }
  async read(owner,accountID){
    let stored;
    try{stored=await readFile(this.path(owner,accountID));}catch(err){if(err.code==='ENOENT')return '';throw err;}
    const decipher=createDecipheriv('aes-256-gcm',await this.key(),stored.subarray(0,12));
    decipher.setAAD(Buffer.from(JSON.stringify([owner,accountID])));
    decipher.setAuthTag(stored.subarray(12,28));
    return Buffer.concat([decipher.update(stored.subarray(28)),decipher.final()]).toString('utf8');
  }
}

export function normalizedVaultOrigin(value){
  if(!value)return '';
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('ERP_CARD_VAULT_ORIGIN 应为 HTTPS 来源地址');
  return url.origin;
}
