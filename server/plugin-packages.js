import {readFileSync} from 'node:fs';
import {pluginError} from './plugin-http.js';

// A package is data. Never import modules, evaluate expressions, or resolve
// files, destinations or credentials supplied by a package.
const format='jiadice.plugin/v1';
const operations=['value','count','sum','avg','min','max'];
const bad = message => { throw pluginError(message); };
function shape(value, allowed) {
  if (!value || typeof value!=='object' || Array.isArray(value)) bad('插件包中的对象格式有误。');
  if (Object.keys(value).some(key=>!allowed.includes(key))) bad('插件包含有不支持的字段。请勿放入脚本、网址配置或令牌。');
}
function str(value,max) {
  if (typeof value!=='string' || !value.trim() || value.length>max || /[\x00-\x1f]/.test(value))
    bad('插件文字不能为空、包含控制字符或超过 '+max+' 个字符。');
  return value.trim();
}
function array(value, max) {
  if (!Array.isArray(value) || !value.length || value.length>max) bad('请提供 1 至 '+max+' 个条目。');
  return value;
}
function path(value) {
  if (value==='$') return value;
  const parts=str(value,160).split('.');
  if (parts.length>12 || parts.some(p=>!p || ['__proto__','prototype','constructor'].includes(p) || !/^[\p{L}\p{N}_-]+$/u.test(p)))
    bad('字段路径请使用点号分隔，数组序号从 0 开始。');
  return parts.join('.');
}
function numeric(value,max) {
  if (!Number.isInteger(value) || value<1 || value>max) bad('请输入 1 到 '+max+' 之间的整数。');
  return value;
}
function reportSchema(raw) {
  shape(raw,['metrics','groups','table']);
  const metrics=array(raw.metrics,12).map(m=>{
    shape(m,['label','path','op','field','unit']);
    const op=m.op??'value';
    if (!operations.includes(op)) bad('不支持的统计方法。');
    const item={label:str(m.label,32),path:path(m.path),op};
    if (m.unit) item.unit=str(m.unit,16);
    if (m.field) item.field=path(m.field);
    return item;
  });
  const result={metrics};
  for (const key of ['groups','table']) {
    const item=raw[key];
    if (item===undefined) continue;
    const groups=key==='groups';
    shape(item,['path','title','limit',groups?'field':'columns']);
    const block={title:str(item.title,40),path:path(item.path),limit:numeric(item.limit??8,groups?12:50)};
    if (groups) block.field=path(item.field);
    else block.columns=array(item.columns,6).map(c=>{
      shape(c,['label','path']);
      return {label:str(c.label,24),path:path(c.path)};
    });
    result[key]=block;
  }
  return result;
}
export function validatePackage(raw) {
  shape(raw,['format','id','name','kind','source','version','author','description','icon','report','pageSize']);
  if (Buffer.byteLength(JSON.stringify(raw))>32768) bad('插件包不能超过 32 KiB。');
  if (raw.format!==format) bad('请选择 jiadice.plugin/v1 格式的插件包。');
  const {kind,id,version}=raw;
  if (typeof id!=='string' || !/^[a-z][a-z0-9._-]{2,63}$/.test(id)) bad('插件 ID 须为 3 至 64 位，以小写字母开头。');
  if (typeof version!=='string' || !/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(version))
    bad('请使用三段数字版本号，例如 1.0.0。');
  if (!['web','dashboard','bot-list'].includes(kind) || (id==='bot-list')!==(kind==='bot-list')) bad('插件类型或保留的插件 ID 无效。');
  if (raw.icon && !['globe','server','home','chart','box','calendar','chip','cloud','book','device'].includes(raw.icon))
    bad('请选择家底册支持的图标。');
  const pkg={format,id,kind,version,name:str(raw.name,32),icon:raw.icon || (kind==='web'?'globe':'chart')};
  if (raw.description) pkg.description=str(raw.description,160);
  if (raw.author) pkg.author=str(raw.author,48);
  if (kind==='dashboard') {
    pkg.source=raw.source??'http';
    if (!['http','bot-list'].includes(pkg.source)) bad('看板只支持 HTTP 接口或已有 BOT_list 连接。');
    if (pkg.source==='bot-list' && !raw.report) bad('库存看板需要定义统计字段。');
  } else if (raw.source!==undefined) bad('请检查插件的数据来源。');
  if (kind==='bot-list') pkg.pageSize=numeric(raw.pageSize??40,100);
  else if (raw.pageSize!==undefined) bad('此插件不支持库存分页。');
  if (raw.report!==undefined) {
    if (kind==='web') bad('网页插件不能请求统计数据。');
    pkg.report=reportSchema(raw.report);
  }
  return pkg;
}
export const examples=['bot-list','bot-list-plus','stock-report','stock-report-plus','repository'].map(name=>
  validatePackage(JSON.parse(readFileSync(new URL('./plugin-kits/'+name+'.jdcplugin',import.meta.url),'utf8'))));
export const defaultPackage=examples[0];
export function newer(next,old) {
  const before=old.split('.').map(Number);
  for (const [index,part] of next.split('.').entries()) {
    const diff=Number(part)-before[index];
    if (diff) return diff>0;
  }
  return false;
}
function pick(obj,path) {
  if (path==='$') return obj;
  for (const key of path.split('.')) {
    if (!obj || typeof obj!=='object' || !Object.hasOwn(obj,key)) return undefined;
    obj=obj[key];
  }
  return obj;
}
function rows(data,selector) {
  const arr=pick(data,selector);
  if (!Array.isArray(arr) || arr.length>50000) bad('字段 '+selector+' 需要是最多 5 万行的数组。');
  return arr;
}
function cell(value) {
  return ['string','number','boolean'].includes(typeof value) ? String(value).slice(0,128) : '—';
}
export function makeReport(schema,data) {
  const metrics=schema.metrics.map(m=>{
    let value;
    if (m.op==='value') {
      const raw=pick(data,m.path);
      if (!['string','number','boolean'].includes(typeof raw)) bad('找不到可显示的指标字段 '+m.path+'。');
      value=cell(raw);
    } else {
      const list=rows(data,m.path);
      if (m.op==='count') value=list.length;
      else {
        let sum=0,low=Infinity,high=-Infinity;
        for (const item of list) {
          const raw=m.field?pick(item,m.field):item;
          if (!(typeof raw==='number' || typeof raw==='string' && raw.trim()) || !Number.isFinite(Number(raw)))
            bad('指标「'+m.label+'」中有非数字，请检查数组和数值字段。');
          const n=Number(raw);
          sum+=n; low=Math.min(low,n); high=Math.max(high,n);
        }
        const result={sum,avg:sum/list.length,min:low,max:high}[m.op];
        value=Number.isFinite(result)?Number(result.toFixed(4)):'—';
      }
    }
    return {label:m.label,value:String(value),unit:m.unit||''};
  });
  const result={metrics};
  if (schema.groups) {
    const {title,path,field,limit}=schema.groups;
    const counts=new Map();
    for (const item of rows(data,path)) {
      const label=cell(pick(item,field)??'未分类') || '未分类';
      counts.set(label,(counts.get(label)||0)+1);
    }
    result.groups={title,items:[...counts].sort((a,b)=>b[1]-a[1]).slice(0,limit)};
  }
  if (schema.table) {
    const {title,path,columns,limit}=schema.table;
    const list=rows(data,path);
    result.table={title,headers:columns.map(c=>c.label),total:list.length,
      rows:list.slice(0,limit).map(item=>columns.map(c=>cell(pick(item,c.path))))};
  }
  return result;
}
