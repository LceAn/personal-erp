import {t,toEnglish} from './ui-copy.js?v=20270101.12';
// One read model for the document list, the inspector and the export review.
import {ARCHIVE_CREDENTIALS, DOCUMENT_TYPES} from './life-model.js?v=20270101.12';
import {addFinanceDays,financeDay} from './recurrence.js?v=20270101.12';
import {csvCell} from './record-tools.js?v=20270101.12';

export const credential=row=>ARCHIVE_CREDENTIALS.includes(row.docType);
export const typeLabel=row=>Object.hasOwn(DOCUMENT_TYPES,row.docType)?DOCUMENT_TYPES[row.docType]:'其他';
export const archiveYear=row=>String(row.eventYear||row.issuedAt?.slice?.(0,4)||'').trim();
export const reminderDays=row=>Math.min(180,Math.max(1,Math.floor(Number(row.remindBefore))||30));
export const archiveOrders={newest:'年份从新到旧',oldest:'年份从旧到新',expiry:'临近到期优先',name:'按名称排序'};
export const archiveTabs=['all','stored','missing','due','archived'];

export function validity(row,today=financeDay()){
  const end=String(row.expiresAt||'');
  const days=(Date.parse(end)-Date.parse(today))/86400000;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isInteger(days)||new Date(end).toISOString().slice(0,10)!==end)return {due:false,label:row.longTerm?'长期有效':''};
  const lead=reminderDays(row),active=row.status!=='archived';
  return {days,lead,start:addFinanceDays(end,-lead),due:active&&days<=Math.max(90,lead),
    reminding:active&&days>=0&&days<=lead,
    label:days<0?'已过期':days===0?'今天到期':days===1?'明天到期':days<=Math.max(90,lead)?`剩 ${days} 天`:'有效期内'};
}
export function evidenceLabel(row,n){
  if(n==null)return '原件状态未知';
  if(n)return `${n} 份原件`;
  return ({timeline:'文字记录',original:'待上传',check:'待核实'})[row.evidence]||'未附原件';
}

export function initialCatalog({defaultFilter='all',order='newest',layout='list',preview=true}={}){
  return {tab:archiveTabs.includes(defaultFilter)?defaultFilter:'all',
    type:defaultFilter==='identity'||Object.hasOwn(DOCUMENT_TYPES,defaultFilter)?defaultFilter:'all',
    year:'all',query:'',order:defaultFilter==='due'?'expiry':Object.hasOwn(archiveOrders,order)?order:'newest',
    layout:layout==='grid'?'grid':'list',preview:preview!==false,id:'',page:0};
}
const compare=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'}).compare;
const fold=text=>String(text??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
const yearOf=row=>archiveYear(row)||'unknown';
const dateOf=row=>archiveYear(row)+(row.issuedAt?.slice?.(4)||'');
const dated=(a,b,ascending)=>a&&b?compare(a,b)*(ascending?1:-1):a?-1:b?1:0;
export function catalog(documents,filters={},vault={}){
  const f={...initialCatalog(),...filters},today=vault.today||financeDay();
  const all=documents||[],active=all.filter(row=>row.status!=='archived');
  const available=vault.ready!==false;
  const attachments=id=>vault.files?.get(id)||[];
  const count=row=>available?attachments(row.id).length:null;
  const due=row=>validity(row,today).due;
  const archived=all.filter(r=>r.status==='archived');
  const stored=available?active.filter(count):[],missing=available?active.filter(r=>!count(r)):[];
  const groups={all:active,stored,missing,due:active.filter(due),archived};
  const tab=Object.hasOwn(groups,f.tab)?f.tab:'all';
  const pool=tab==='archived'?archived:active;
  const types=new Set(pool.map(r=>r.docType)),years=[...new Set(pool.map(yearOf))].sort((a,b)=>dated(a==='unknown'?'':a,b==='unknown'?'':b,false));
  const words=f.query.trim().split(/\s+/u).filter(Boolean).map(fold);
  const sort=f.order;
  const rows=groups[tab].filter(row=>{
    if(f.type!=='all'&&(f.type==='identity'?credential(row):row.docType!==f.type))return false;
    if(f.year!=='all'&&yearOf(row)!==f.year)return false;
    if(!words.length)return true;
    const text=[row.title,typeLabel(row),toEnglish(typeLabel(row)),row.docType,row.issuer,row.result,row.number,row.notes,archiveYear(row),row.issuedAt,row.expiresAt,
      ...(available?attachments(row.id).map(file=>file.name):[])].map(fold).join('\n');
    return words.every(word=>text.includes(word));
  }).sort((a,b)=>{
    if(sort==='name')return compare(a.title,b.title);
    if(sort==='expiry')return dated(a.expiresAt,b.expiresAt,true)||dated(dateOf(a),dateOf(b),false);
    return dated(dateOf(a),dateOf(b),sort==='oldest');
  });
  const current=rows.find(row=>row.id===f.id)||rows[0];
  const originals=current&&available?attachments(current.id):[];
  const page=Math.max(0,Math.min(f.page,originals.length-1));
  return {all,tab,groups,types,years,rows,current,originals,page,count,sort,today,available,
    totalFiles:stored.reduce((sum,row)=>sum+count(row),0)};
}

// Deliberately whitelist fields. Free-form notes, identifiers and original filenames are private.
export function resumeText(rows){
  const line=value=>String(value??'').replace(/\s+/g,' ').trim();
  return rows.map(row=>[archiveYear(row),row.title,row.result,row.issuer].map(line).filter(Boolean).join(' · ')).join('\n');
}
export function catalogCSV(rows,count){
  const lines=[['名称','类型','年份','奖项 / 等级 / 职务','签发机构','签发日期','到期日期','原件数','存档情况','状态'].map(t)];
  for(const row of rows){
    const n=count(row);
    lines.push([row.title,t(typeLabel(row)),archiveYear(row),row.result,row.issuer,row.issuedAt,
      row.expiresAt||(row.longTerm?t('长期有效'):''),n??'',t(evidenceLabel(row,n)),t(row.status==='archived'?'已归档':'在册')]);
  }
  return '\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function exportInfo(rows,vault={}){
  if(!vault.ready||!vault.files)return {files:null,bytes:null,missing:null,reason:'连接原件服务后可下载压缩包'};
  const files=rows.flatMap(r=>vault.files.get(r.id)||[]);
  const bytes=files.reduce((sum,f)=>sum+Number(f.size||0),0);
  const missing=rows.filter(r=>!vault.files.get(r.id)?.length).length;
  const reason=!files.length?'所选档案尚无原件，可导出清单':
    rows.length>500?'单次最多打包 500 份档案，请分批下载':bytes>160*1024*1024?'原件合计超过 160 MB，请分批下载':'';
  return {files:files.length,bytes,missing,reason};
}
