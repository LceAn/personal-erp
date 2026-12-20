// Keep untrusted workbook decompression and XML parsing off the HTTP thread.
import {parentPort,workerData} from 'node:worker_threads';
import {DOMParser} from '@xmldom/xmldom';
import {readStatementFile} from '../Web/statement-files.js';

try {
  const parser=new DOMParser({onError(){throw Error('无效的工作表 XML');}});
  const result=await readStatementFile(new File([workerData.bytes],workerData.name),parser);
  if(result.rows.length>12000)throw Error('请分批导入');
  parentPort.postMessage({rows:result.rows,issues:result.errors.length+result.needsReview});
} catch {
  parentPort.postMessage({invalid:true});
}
