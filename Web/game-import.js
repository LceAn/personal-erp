import {GAME_PLATFORMS,GAME_STATUSES,GAME_OWNERSHIP,platformKey,matchingGame} from './game-model.js?v=20261208.12';
import {applyRecord} from './model.js?v=20261208.12';
export const GAME_CSV_TEMPLATE='游戏名称,平台,获取方式,游玩状态,购入金额,获取日期,游玩小时,通关日期,平台游戏ID,类型,评分,备注\r\n示例游戏,Steam,购买,待开玩,98,2026-11-01,0,,123456,角色扮演,0,请替换示例后导入\r\n免费示例,Epic,免费领取,待开玩,0,2026-11-01,0,,,冒险,0,\r\n';
function csvRows(text){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(!quoted&&cell)throw Error('CSV 引号格式无效');else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw Error('CSV 引号未闭合');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;}
const aliases={title:['游戏名称','名称','title','name'],platform:['平台','platform'],ownership:['获取方式','ownership'],status:['游玩状态','状态','status'],purchasePrice:['购入金额','购买金额','purchasePrice'],purchaseDate:['获取日期','购买日期','purchaseDate'],hours:['游玩小时','hours'],finishedAt:['通关日期','finishedAt'],externalID:['平台游戏ID','externalID','appid'],genre:['类型','genre'],rating:['评分','rating'],notes:['备注','notes'],currency:['币种','currency']};
const option=(value,choices,fallback)=>Object.keys(choices).find(k=>k===value||choices[k]===value)||value||fallback;
export function parseGameImport(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>2*1024*1024)throw Error('文件不能超过 2 MB');text=text.replace(/^\uFEFF/,'').trim();if(!text)throw Error('请先选择文件或粘贴清单');let rows;
 if(/^[\[{]/.test(text)){
  let data;try{data=JSON.parse(text);}catch{throw Error('JSON 格式无效');}
  const steam=data?.response?.games;
  if(Array.isArray(steam))rows=steam.map(r=>({title:r.name||`Steam 游戏 ${r.appid}`,platform:'steam',externalID:String(r.appid??''),hours:Number(r.playtime_forever||0)/60,status:Number(r.playtime_forever)>0?'paused':'backlog',ownership:'paid',purchasePrice:null}));
  else if(Array.isArray(data))rows=data;else if(Array.isArray(data.games))rows=data.games;else throw Error('支持游戏数组、含 games 的 JSON 或 Steam GetOwnedGames 响应');
 }else{
  const table=csvRows(text),header=table.shift()?.map(h=>h.trim())||[];
  if(!aliases.title.some(a=>header.some(h=>h.toLowerCase()===a.toLowerCase()))||!aliases.platform.some(a=>header.some(h=>h.toLowerCase()===a.toLowerCase())))throw Error('CSV 需要“游戏名称”和“平台”列，请下载模板');
  rows=table.map(cells=>Object.fromEntries(Object.entries(aliases).map(([key,names])=>[key,cells[header.findIndex(h=>names.some(n=>n.toLowerCase()===h.toLowerCase()))]??''])));
 }
 if(!rows.length||rows.length>2000)throw Error('一次可导入 1 至 2000 款游戏');
 return rows.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row))return {title:'',platform:'',importError:'行内容无效'};
  const r={...row,platform:platformKey(row.platform),title:String(row.title||row.name||'').trim(),ownership:option(row.ownership,GAME_OWNERSHIP,'paid'),status:option(row.status,GAME_STATUSES,'backlog')};
  for(const k of ['hours','rating'])if(r[k]==='')r[k]=0;
  if(r.currency&&!['人民币','CNY','RMB'].includes(String(r.currency).toUpperCase()))r.importError='金额仅支持人民币，请先换算实际支付金额';
  if(r.purchasePrice===''||r.purchasePrice===undefined)r.purchasePrice=null;
  return r;
 });
}
export function previewGameImport(state,text){
 const parsed=parseGameImport(text),rows=[],duplicates=[],errors=[];let next=state;
 parsed.forEach((row,i)=>{try{if(row.importError)throw Error(row.importError);if(!Object.hasOwn(GAME_PLATFORMS,row.platform))throw Error('平台无效，请使用模板中的平台名称');if(matchingGame(next.games||[],row)){duplicates.push({line:i+1,title:row.title});return;}next=applyRecord(next,{...row,recordType:'game',id:`preview-game-${i}-${globalThis.crypto?.randomUUID?.()||Math.random().toString(16).slice(2)}`});rows.push(row);}catch(e){errors.push({line:i+1,title:row.title||'未命名',message:e.message});}});
 return {rows,duplicates,errors,total:parsed.length};
}
