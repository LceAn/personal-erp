import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFile, mkdir, open, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { applyLog, logDisplayAmount } from '../Web/model.js';
import { CHAT_CHANNELS, isQuickAccount } from '../Web/quick-entry.js';

import {API_GRANTS} from '../Web/api-catalog.js';

const digest=value=>createHash('sha256').update(String(value)).digest('hex');
const fail=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const ledgerID=user=>user.sharedLedger===true?'shared':user.id;
const hasLedgerAccess=(user,row)=>row.ledger===ledgerID(user)&&(user.sharedRole!=='read'||['chat-read','read'].includes(row.scope));
const publicToken=({id,name,accountID,accountIDs,ledger,scope,createdAt,expiresAt,channel='shortcuts',senderId,accountMode,captureMode,assistantRead,pausedAt})=>({id,name,accountID,ledger,scope,createdAt,expiresAt,channel,...(pausedAt?{pausedAt}:{}),...(channel==='mcp'?{captureMode}:senderId?{senderId,assistantRead:assistantRead===true,accountMode:accountMode||'bound',captureMode:captureMode||'confirm',accountIDs:accountIDs||(accountID?[accountID]:[])}:{})});
const eligible=account=>isQuickAccount(account,'expense');

// Separate from browser sessions and exported ledgers. No raw token is persisted.
export class IntegrationTokens {
  constructor(runtime){this.runtime=runtime;this.queue=Promise.resolve();this.ready=null;}
  async init(){
    if(!this.ready)this.ready=(async()=>{
      if(this.runtime.pool)await this.runtime.pool.execute(`CREATE TABLE IF NOT EXISTS erp_integration_token (
        id VARCHAR(64) PRIMARY KEY,user_id VARCHAR(64) NOT NULL,token_hash CHAR(64) NOT NULL UNIQUE,
        metadata_json LONGTEXT NOT NULL,INDEX idx_integration_owner(user_id)) CHARACTER SET utf8mb4`);
      else {
        this.file=join(this.runtime.directory,'integration-tokens.json');
        try{const parsed=JSON.parse(await readFile(this.file,'utf8'));if(!Array.isArray(parsed.tokens))throw new Error('invalid token store');this.tokens=parsed.tokens;}
        catch(e){if(e.code!=='ENOENT')throw e;this.tokens=[];}
      }
    })().catch(e=>{this.ready=null;throw e;});
    return this.ready;
  }
  async rows(){await this.init();if(this.runtime.pool){const [rows]=await this.runtime.pool.execute('SELECT metadata_json FROM erp_integration_token');return rows.map(r=>JSON.parse(r.metadata_json));}return this.tokens;}
  async save(rows){
    await mkdir(this.runtime.directory,{recursive:true});
    const tmp=this.file+'.tmp';const handle=await open(tmp,'w',0o600);
    try{await handle.writeFile(JSON.stringify({tokens:rows})+'\n');await handle.sync();}finally{await handle.close();}
    await rename(tmp,this.file);this.tokens=rows;
  }
  mutate(fn){const task=this.queue.then(async()=>{const rows=structuredClone(await this.rows());const result=await fn(rows);await this.save(rows);return result;});this.queue=task.catch(()=>{});return task;}
  async user(id){
    if(this.runtime.pool){const [rows]=await this.runtime.pool.execute('SELECT id,username,password_hash,disabled,shared_ledger,shared_role FROM erp_user WHERE id = ? LIMIT 1',[id]);const r=rows[0];return r?{id:r.id,username:r.username,passwordHash:r.password_hash,disabled:Boolean(r.disabled),sharedLedger:Boolean(r.shared_ledger),sharedRole:r.shared_role}:null;}
    return this.runtime.users.find(u=>u.id===id)||null;
  }
  async owner(id){const user=await this.user(id);if(!user||user.disabled)fail('账户不可用',403);return user;}
  async list(user){
    await this.init();
    let tokens;
    if(this.runtime.pool){
      const [rows]=await this.runtime.pool.execute('SELECT metadata_json FROM erp_integration_token WHERE user_id = ?',[user.id]);
      tokens=rows.map(row=>JSON.parse(row.metadata_json));
    }else tokens=(await this.rows()).filter(row=>row.userID===user.id);
    const authVersion=digest(user.passwordHash);
    return tokens.map(row=>{
      const token=publicToken(row);
      if(!hasLedgerAccess(user,row))token.invalidReason='ledger_changed';
      else if(row.authVersion!==authVersion)token.invalidReason='password_changed';
      return token;
    });
  }
  async create(user,input,state){
    if(!input||typeof input!=='object'||Array.isArray(input))fail('请求体必须是 JSON 对象');
    const scope=input.scope||'expense';if(![...Object.keys(API_GRANTS),'chat-read','expense','income-expense','mcp-capture','health-write'].includes(scope))fail('令牌类型无效');
    const channel=input.channel||'shortcuts';
    const health=channel==='apple-health';
    if(health!==(scope==='health-write'))fail('健康令牌只能提交每日健康汇总');
    const chat=typeof channel==='string'&&Object.hasOwn(CHAT_CHANNELS,channel);
    const mcp=channel==='mcp', api=channel==='api';
    if(api && !Object.hasOwn(API_GRANTS,scope) || !api && ['api-write','api-manage'].includes(scope))fail('此权限需要业务 API 渠道');
    if(mcp!==(scope==='mcp-capture')||!chat&&!mcp&&!api&&!health&&channel!=='shortcuts')fail('请选择有效的接入渠道及权限');
    if(chat&&scope==='read'||!chat&&scope==='chat-read')fail('请选择此渠道支持的权限');
    if(user.sharedRole==='read'&&!['read','chat-read'].includes(scope))fail('共享账本只读权限',403);
    const assistantRead=chat&&(scope==='chat-read'||input.assistantRead===true);
    const senderId=chat?String(input.senderId||'').trim():'';
    if(chat&&!/^[^\s\p{C}]{1,180}$/u.test(senderId))fail('请填写机器人收到的发送者 ID');
    const autonomous=mcp||chat&&(input.accountMode==='auto'||scope==='chat-read');
    const captureMode=autonomous?(input.captureMode||(mcp?'confirm':'auto')):undefined;
    if(autonomous&&!['auto','confirm'].includes(captureMode))fail('请选择有效的入账方式');
    // 只读令牌供 API 查询与 MCP 使用：不绑定账户，仅可读取自己的账本。
    const account=api||health||scope==='read'?null:state.accounts.find(r=>r.id===input.accountID);
    if(!api&&!health&&!autonomous&&scope!=='read'&&!eligible(account))fail('请选择人民币现金或信用卡账户');
    if(!autonomous&&scope==='income-expense'&&account.kind!=='cash')fail('收入请绑定现金账户');
    const additional=chat&&!autonomous?(input.accountIDs??[]):[];
    if(!Array.isArray(additional)||additional.length>20||additional.some(id=>typeof id!=='string'||!eligible(state.accounts.find(r=>r.id===id))))fail('请选择有效的人民币备选账户，最多 20 个');
    const accountIDs=chat&&!autonomous?[...new Set([account.id,...additional])]:undefined;
    const days=Number(input.days??90);if(!Number.isInteger(days)||days<1||days>365)fail('有效期需为 1 至 365 天');
    const name=String(input.name||(health?'Apple 健康':api?'业务 API 与 MCP':mcp?'MCP 记账':chat?CHAT_CHANNELS[channel]:'iPhone 快捷记账')).trim();if(!name||name.length>64)fail('令牌名称需为 1 至 64 字');
    const secret='erp_ingest_'+randomBytes(32).toString('base64url');
    const row={id:randomUUID(),userID:user.id,hash:digest(secret),authVersion:digest(user.passwordHash),name,accountID:autonomous?'':account?.id||'',accountIDs,accountMode:autonomous?'auto':undefined,captureMode,assistantRead,ledger:ledgerID(user),scope,channel,senderId,createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+days*86400000).toISOString()};
    await this.init();
    if(this.runtime.pool){
      const conn=await this.runtime.pool.getConnection();
      try{
        await conn.beginTransaction();
        await conn.execute('SELECT id FROM erp_user WHERE id = ? FOR UPDATE',[user.id]);
        const [stored]=await conn.execute('SELECT metadata_json FROM erp_integration_token WHERE user_id = ?',[user.id]);
        if(stored.map(r=>JSON.parse(r.metadata_json)).filter(r=>Date.parse(r.expiresAt)>Date.now()).length>=10)fail('最多保留 10 个有效令牌，请先撤销旧令牌');
        await conn.execute('INSERT INTO erp_integration_token (id,user_id,token_hash,metadata_json) VALUES (?,?,?,?)',[row.id,row.userID,row.hash,JSON.stringify(row)]);
        await conn.commit();
      }catch(e){await conn.rollback();throw e;}finally{conn.release();}
    }else await this.mutate(rows=>{if(rows.filter(r=>r.userID===user.id&&Date.parse(r.expiresAt)>Date.now()).length>=10)fail('最多保留 10 个有效令牌，请先撤销旧令牌');rows.push(row);});
    return {...publicToken(row),token:secret};
  }
  async revoke(userID,id){await this.init();if(this.runtime.pool){const [result]=await this.runtime.pool.execute('DELETE FROM erp_integration_token WHERE id = ? AND user_id = ?',[id,userID]);if(!result.affectedRows)fail('令牌不存在',404);return true;}return this.mutate(rows=>{const i=rows.findIndex(r=>r.id===id&&r.userID===userID);if(i<0)fail('令牌不存在',404);rows.splice(i,1);return true;});}
  async changeChat(user,id,action){
    if(!['pause','resume','rotate'].includes(action))fail('请选择有效的连接操作');
    const secret=action==='rotate'?'erp_ingest_'+randomBytes(32).toString('base64url'):'';
    const change=(row,tokens)=>{
      if(!row||!Object.hasOwn(CHAT_CHANNELS,row.channel))fail('机器人连接不存在',404);
      if(action==='pause')row.pausedAt=new Date().toISOString();
      if(action==='resume'){
        if(Date.parse(row.expiresAt)<=Date.now()||row.authVersion!==digest(user.passwordHash))fail('请先轮换已失效的令牌',409);
        delete row.pausedAt;
      }
      if(action==='rotate'){
        if(Date.parse(row.expiresAt)<=Date.now()&&tokens.filter(token=>Date.parse(token.expiresAt)>Date.now()).length>=10){
          fail('最多保留 10 个有效令牌，请先撤销一条',409);
        }
        if(!hasLedgerAccess(user,row))fail('账本权限已变更，请新建连接',403);
        row.hash=digest(secret);
        row.authVersion=digest(user.passwordHash);
        const lifetime=Math.max(86400000,Date.parse(row.expiresAt)-Date.parse(row.createdAt));
        row.createdAt=new Date().toISOString();
        row.expiresAt=new Date(Date.now()+Math.min(lifetime,365*86400000)).toISOString();
      }
      return {...publicToken(row),...(secret?{token:secret}:{})};
    };
    await this.init();
    if(!this.runtime.pool)return this.mutate(rows=>{
      const owned=rows.filter(row=>row.userID===user.id);
      return change(owned.find(row=>row.id===id),owned);
    });
    const conn=await this.runtime.pool.getConnection();
    try{
      await conn.beginTransaction();
      await conn.execute('SELECT id FROM erp_user WHERE id=? FOR UPDATE',[user.id]);
      const [rows]=await conn.execute('SELECT metadata_json FROM erp_integration_token WHERE user_id=? FOR UPDATE',[user.id]);
      const tokens=rows.map(record=>JSON.parse(record.metadata_json));
      const row=tokens.find(token=>token.id===id);
      const result=change(row,tokens);
      await conn.execute('UPDATE erp_integration_token SET token_hash=?,metadata_json=? WHERE id=? AND user_id=?',[row.hash,JSON.stringify(row),id,user.id]);
      await conn.commit();
      return result;
    }catch(error){await conn.rollback();throw error;}
    finally{conn.release();}
  }
  async chatConnection(user,id){
    await this.init();
    let row;
    if(this.runtime.pool){
      const [rows]=await this.runtime.pool.execute('SELECT metadata_json FROM erp_integration_token WHERE id=? AND user_id=?',[id,user.id]);
      row=rows[0]?JSON.parse(rows[0].metadata_json):null;
    }else row=(await this.rows()).find(token=>token.id===id&&token.userID===user.id);
    if(!row||!Object.hasOwn(CHAT_CHANNELS,row.channel))fail('机器人连接不存在',404);
    if(row.pausedAt||Date.parse(row.expiresAt)<=Date.now()||row.authVersion!==digest(user.passwordHash))fail('请先恢复连接或轮换令牌',409);
    if(!hasLedgerAccess(user,row))fail('账本权限已变更',403);
    return row;
  }
  async verify(secret,{scope=null}={}){
    if(!/^erp_ingest_[A-Za-z0-9_-]{43}$/.test(secret||''))fail('写入令牌无效或已过期',401);
    await this.init();let row;if(this.runtime.pool){const [rows]=await this.runtime.pool.execute('SELECT metadata_json FROM erp_integration_token WHERE token_hash = ? LIMIT 1',[digest(secret)]);row=rows[0]?JSON.parse(rows[0].metadata_json):null;}else row=(await this.rows()).find(r=>r.hash===digest(secret));if(!row||Date.parse(row.expiresAt)<=Date.now())fail('写入令牌无效或已过期',401);
    if(row.pausedAt)fail('机器人连接已暂停',403);
    const user=await this.owner(row.userID);
    if(row.authVersion!==digest(user.passwordHash))fail('密码已变更，请重新创建写入令牌',401);
    if(!hasLedgerAccess(user,row))fail('账本权限已变更，请重新创建令牌',403);
    if(scope&&row.scope!==scope)fail(scope==='read'?'该令牌不是只读令牌，不能用于查询':'令牌没有对应权限',403);
    return {row,user};
  }
}

export function ingestTransaction(state,input,token,{chatChannel,ai=false}={}){
  if(!input||typeof input!=='object'||Array.isArray(input))fail('请求体必须是 JSON 对象');
  const accountID=input.accountID??token.accountID;
  const allowed=chatChannel?(token.accountIDs||[token.accountID]):[token.accountID];
  if(!(chatChannel&&token.accountMode==='auto')&&!allowed.includes(accountID))fail('令牌只能写入绑定账户',403);
  const account=state.accounts.find(r=>r.id===accountID);if(!eligible(account))fail('绑定账户已不可用，请重新创建令牌');
  const kind=input.kind||'expense';if(!['income','expense'].includes(kind))fail('仅支持收入或支出');
  if(kind==='income'&&(token.scope!=='income-expense'||account.kind!=='cash'))fail('令牌没有收入写入权限',403);
  const amount=Number(input.amount);if(!/^\d+(\.\d{1,2})?$/.test(String(input.amount))||!Number.isFinite(amount)||amount<=0||amount>1e9)fail('金额需为大于 0、最多两位小数的人民币金额');
  const rawDate=String(input.occurredAt||'');if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(rawDate)||!Number.isFinite(Date.parse(rawDate)))fail('occurredAt 需为带时区的 ISO 8601 时间');
  const date=rawDate.slice(0,10);if(date<'1900-01-01'||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)fail('交易日期无效');
  const occurredAt=new Date(rawDate).toISOString();if(Date.parse(occurredAt)>Date.now()+300000)fail('未来记录请使用计划功能，不能作为已发生收支导入');
  const externalId=String(input.externalId||'').trim();if(!/^[A-Za-z0-9_.:-]{1,80}$/.test(externalId))fail('externalId 需为 1 至 80 位唯一标识，同一记录重试时保持不变');
  const source=input.source||'shortcuts';if(!['shortcuts','wechat','alipay'].includes(source))fail('source 仅支持 shortcuts、wechat、alipay');
  const transactionID=String(input.transactionID||'').trim();if(transactionID&&!/^[A-Za-z0-9_-]{1,100}$/.test(transactionID))fail('交易单号格式无效');
  const title=String(input.title||'').trim();if(!title||title.length>200)fail('请填写不超过 200 字的交易名称');
  const memo=String(input.memo||'').trim(),category=String(input.category||'其他').trim();if(memo.length>2000||category.length>24)fail('备注或分类过长');
  const key=['wechat','alipay'].includes(source)&&transactionID?`${source}:${transactionID}`:`capture:${externalId}`;
  const cardInstallmentTerms=chatChannel?input.cardInstallmentTerms:undefined;
  const hobby=chatChannel&&kind==='expense'&&input.hobbyID?{hobbyID:input.hobbyID,hobbyCostType:input.hobbyCostType}:{};
  const hash=digest(JSON.stringify({kind,amount,occurredAt,title,memo,category,accountID:account.id,key,cardInstallmentTerms,...hobby}));
  const receipts=state.integrationReceipts||[];const prior=receipts.find(r=>r.key===key);
  if(prior){if(prior.digest!==hash)fail('同一唯一标识的内容发生变化，请核对后使用新的标识',409);if(!state.logs.some(l=>l.id===prior.logID))fail('该记录已从账本删除，重试不会重新入账',409);return {state,result:{ok:true,duplicate:true,id:prior.logID}};}
  const existing=state.logs.find(l=>l.importKey===key);
  if(existing){if(existing.kind!==kind||Math.abs(logDisplayAmount(state,existing))!==amount||!existing.entries.some(e=>e.accountID===account.id))fail('该交易单号已存在，但金额、方向或账户不同，请在账本核对',409);return {state,result:{ok:true,duplicate:true,id:existing.id}};}
  const id='ingest-'+digest(key).slice(0,32);
  const tags=chatChannel?['消息记账',chatChannel==='web'?'网页对话':chatChannel==='mcp'?'MCP':CHAT_CHANNELS[chatChannel],...(ai?['AI记账']:[])]:['快捷导入',source];
  const next=applyLog(state,{id,kind,amount,occurredAt,accountID:account.id,title,memo,transactionCategory:category,incomeCategory:category,importKey:key,tags,cardInstallmentTerms,
    linkPurchase:source==='shortcuts'&&!hobby.hobbyID,...hobby,...(chatChannel?{purchaseText:input.purchaseText,purchaseHint:input.purchaseHint,purchaseMerchant:input.purchaseMerchant,counterparty:input.purchaseMerchant||''}:{})});
  if(!next.logs.some(l=>l.id===id))fail('未能创建记录',409);
  next.integrationReceipts=[...receipts,{key,digest:hash,logID:id,tokenID:token.id,at:new Date().toISOString()}];
  return {state:next,result:{ok:true,duplicate:false,id,kind,amount,occurredAt}};
}
