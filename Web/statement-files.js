import {statementColumn,tableTemplate} from './statement-template.js?v=20270101.12';
// Only read worksheet XML and shared strings, never external links, macros or formulas.
import {parseStatementCSV,parseStatementTable} from './model.js?v=20270101.12';

const invalid=()=>{throw Error('无法读取工作簿，请用已解密、未损坏的原始 XLSX 或导出 CSV。');};
const decode=(data,label='utf-8')=>new TextDecoder(label,{fatal:true}).decode(data);
const crcTable=Uint32Array.from({length:256},(_,v)=>{
  for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);
  return v;
});
async function workbook(file,parser){
  const bytes=await file.arrayBuffer(),view=new DataView(bytes);
  const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
  let p=bytes.byteLength-22;
  while(p>=Math.max(0,bytes.byteLength-65557)&&u32(p)!==0x06054b50)p--;
  if(p<0||u32(p)!==0x06054b50||u16(p+10)>2048)invalid();
  const parts=new Map();
  let budget=24*1024*1024;
  for(let i=0,q=u32(p+16);i<u16(p+10);i++){
    if(q+46>p||u32(q)!==0x02014b50)invalid();
    const length=u16(q+28),name=decode(bytes.slice(q+46,q+46+length));
    if(/^xl\/(sharedStrings|workbook|worksheets\/sheet\d+)\.xml$/.test(name)){
      if(parts.has(name))invalid();
      parts.set(name,q);
    }
    q+=46+length+u16(q+30)+u16(q+32);
  }
  async function xml(name){
    const q=parts.get(name);
    if(q===undefined)return null;
    const start=u32(q+42),method=u16(q+10),size=u32(q+24),packed=u32(q+20);
    if(start+30>p||u32(start)!==0x04034b50||u16(q+8)&1||![0,8].includes(method))invalid();
    const offset=start+30+u16(start+26)+u16(start+28);
    if(offset+packed>p||size>budget)throw Error('工作表过大，请按年度拆分后导入。');
    budget-=size;
    let stream=file.slice(offset,offset+packed).stream();
    if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader(),buf=new Uint8Array(size);
    let len=0,crc=-1;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      if(len+value.length>size){await reader.cancel();invalid();}
      buf.set(value,len);len+=value.length;
      for(const v of value)crc=(crc>>>8)^crcTable[(crc^v)&255];
    }
    if(len!==size||((~crc)>>>0)!==u32(q+16))invalid();
    const text=decode(buf);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))invalid();
    const doc=parser.parseFromString(text,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)invalid();
    return doc;
  }
  const list=(el,key)=>Array.from(el?.getElementsByTagNameNS('*',key)||[]);
  const rich=el=>list(el,'t').map(t=>t.textContent).join('');
  const strings=list(await xml('xl/sharedStrings.xml'),'si').map(rich);
  const epoch=['true','1'].includes(list(await xml('xl/workbook.xml'),'workbookPr')[0]?.getAttribute('date1904'))?'1904-01-01':'1899-12-30';
  const sheets=[...parts.keys()].filter(k=>k.startsWith('xl/worksheets/'));
  if(!sheets.length)invalid();
  if(sheets.length!==1)throw Error('工作簿有多张表，请把明细表单独另存为 XLSX 或 CSV。');
  const sheet=await xml(sheets[0]),records=[];
  let dateColumn=-1,idColumn=-1;
  for(const row of list(sheet,'row')){
    const cells=[],line=Number(row.getAttribute('r'))||records.length+1;
    for(const cell of list(row,'c')){
      const ref=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
      const col=ref?[...ref].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1:cells.length;
      if(col>=128)continue;
      const type=cell.getAttribute('t'),raw=list(cell,'v')[0]?.textContent||'';
      if(list(cell,'f').length)throw Error('第 '+line+' 行包含公式，请导出原始明细或将公式转换为值。');
      let value=type==='s'?(strings[Number(raw)]??''):type==='inlineStr'?rich(cell):raw;
      if(!type||type==='n'){
        if(col===dateColumn&&raw&&Number(raw)>0&&Number(raw)<2958466){
          value=new Date(Date.parse(epoch+'T00:00:00Z')+Math.round(Number(raw)*86400)*1000).toISOString().slice(0,19).replace('T',' ');
        }
        if(col===idColumn&&(/e/i.test(raw)||raw.length>15))throw Error('第 '+line+' 行交易单号可能丢失精度，请使用原始文件或文本格式单号。');
      }
      if(value.length>8192)throw Error('第 '+line+' 行的单元格内容过长。');
      cells[col]=value;
    }
    if(dateColumn<0&&cells.some(s=>statementColumn(s)==='交易时间')&&cells.some(s=>statementColumn(s)==='金额')){
      dateColumn=cells.findIndex(s=>statementColumn(s)==='交易时间');
      idColumn=cells.findIndex(s=>/^(交易单号|交易订单号|流水编号)$/.test(statementColumn(s)));
    }
    if(cells.some(s=>s.trim()))records.push({cells,line});
  }
  return parseStatementTable(records);
}
export async function readStatementFile(file,parser){
  if(file.size>12*1024*1024)throw Error('单个文件请控制在 12 MB 以内。');
  if(!file.size)throw Error('文件为空。');
  if(/\.xlsx$/i.test(file.name)){
    try{return await workbook(file,parser||new DOMParser());}
    catch(error){if(/[一-龥]/u.test(error.message))throw error;invalid();}
  }
  if(!/\.csv$/i.test(file.name))throw Error('请选择 CSV 或 XLSX 文件，压缩包请先解压。');
  const data=await file.arrayBuffer();
  let text;
  try{text=decode(data);}
  catch{try{text=decode(data,'gb18030');}catch{throw Error('文字编码无法识别，请另存为 UTF-8 CSV。');}}
  return parseStatementCSV(text.replace(/\r\n?/g,'\n'));
}

export const importTemplate=tableTemplate();
