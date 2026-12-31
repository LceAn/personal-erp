import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyRecord,ValidationError} from '../Web/model.js';
import {reminderEvents} from '../Web/alerts.js';
import {catalog,initialCatalog,catalogCSV,resumeText,exportInfo,validity,evidenceLabel} from '../Web/document-catalog.js';
import {documentsHTML,maskedNumber} from '../Web/document-archive.js';
import {addFinanceDays} from '../Web/recurrence.js';

const today='2026-12-31';
const row={recordType:'document',id:'p',docType:'passport',number:'E12345678',issuer:'ABC',title:'My passport',issuedAt:'2025-01-01',expiresAt:'2027-04-05',remindBefore:120,notes:'private'};
const award={id:'a',docType:'honor',title:'Sample',eventYear:'2024',evidence:'timeline',result:'Gold',issuer:'ABC'};
const vault={today,ready:true,files:new Map([['p',[{id:'p1',name:'Scan 123.png',ext:'png',size:10},{id:'p2',name:'Name.pdf',ext:'pdf',size:8}]]])};
const expired={...row,id:'expired',expiresAt:'2026-12-30'};
const archived={...expired,id:'archive',status:'archived'};

test('document expiry uses exact finance dates, leap days and individual lead time',()=>{
  const check=(days,remindBefore)=>validity({expiresAt:addFinanceDays(today,days),remindBefore},today);
  assert.equal(check(90).due,true);
  assert.equal(check(91).due,false);
  assert.equal(check(91,120).reminding,true);
  assert.equal(check(120,120).start,today);
  assert.equal(check(121,120).due,false);
  assert.equal(check(181,999).due,false);
  assert.equal(check(0).label,'今天到期');
  assert.equal(check(-1).label,'已过期');
  assert.equal(check(-1).reminding,false);
  assert.equal(validity(archived,today).due,false);
  assert.equal(validity({expiresAt:'2028-02-29'},'2028-02-28').days,1);
  assert.equal(validity({expiresAt:'2027-02-29'},today).due,false);
});
test('IDs can be valid indefinitely, travel papers need a specific date',()=>{
  const create=fields=>applyRecord(seededState(),{...row,expiresAt:'',longTerm:true,...fields});
  for(const docType of ['visa','passport'])assert.throws(()=>create({docType}),ValidationError);
  assert.throws(()=>create({docType:'license',expiresAt:today}),ValidationError);
  const state=create({docType:'idcard'});
  const doc=state.documents.find(r=>r.id==='p');
  assert.equal(doc.longTerm,true);
  assert.equal(validity(doc,today).label,'长期有效');
  assert.equal(catalog(state.documents,{tab:'due'},vault).rows.some(r=>r.id==='p'),false);
});
test('the first reminder opens the exact document and archiving dismisses it without losing it',()=>{
  let s=applyRecord({...seededState(),documents:[]},row);
  const events=day=>reminderEvents(s,new Date(day+'T12:00:00+08:00')).filter(e=>e.eventType==='document');
  const start=addFinanceDays(row.expiresAt,-120);
  assert.equal(events(addFinanceDays(start,-1)).length,0);
  assert.equal(events(start)[0].sourceID,row.id);
  assert.equal(events(today)[0].target,'documents');
  assert.equal(events(addFinanceDays(row.expiresAt,30))[0].tone,'red');
  assert.equal(events(addFinanceDays(row.expiresAt,31)).length,0);
  const change={recordType:'lifeArchive',collection:'documents',id:row.id};
  s=applyRecord(s,{...change,archived:true});
  assert.equal(events(today).length,0);
  assert.equal(catalog(s.documents,{tab:'archived'},vault).current.id,row.id);
  s=applyRecord(s,{...change,archived:false});
  assert.equal(events(today).length,1);
});
test('document tabs count real files separately from self-reported evidence and support bilingual search',()=>{
  const docs=[award,row,expired,archived],f=initialCatalog({defaultFilter:'due'});
  const model=catalog(docs,f,vault);
  assert.equal(f.order,'expiry');
  assert.deepEqual(model.rows,[expired,row]);
  assert.deepEqual(model.groups.stored,[row]);
  assert.deepEqual(model.groups.missing,[award,expired]);
  assert.equal(model.totalFiles,2);
  assert.deepEqual(catalog(docs,{query:'PASSport ＡＢＣ 123.png',page:8},vault).page,1);
  assert.equal(catalog(docs,{query:'护照 Scan'},vault).current.id,row.id);
  assert.deepEqual(catalog(docs,{type:'identity',year:'2025'},vault).rows,[row,expired]);
  assert.deepEqual(catalog(docs,{order:'oldest'},vault).rows.map(r=>r.id),['a','p','expired']);
  assert.deepEqual(docs,[award,row,expired,archived]);
});
test('unavailable storage is not reported as zero files, including previously cached metadata',()=>{
  const offline={...vault,ready:false};
  const model=catalog([award,row],{id:'p'},offline);
  assert.deepEqual(model.groups.missing,[]);
  assert.deepEqual(model.groups.stored,[]);
  assert.equal(model.count(row),null);
  assert.deepEqual(model.originals,[]);
  assert.equal(evidenceLabel(row,model.count(row)),'原件状态未知');
  assert.doesNotMatch(documentsHTML({documents:[row]},'all','','newest',offline),/Scan 123|\/thumb/);
  for(const v of [offline,{}]){
    assert.equal(exportInfo([row],v).missing,null);
    assert.match(exportInfo([row],v).reason,/连接/);
  }
});
test('document previews do not leak an ID, a hidden scan or actions to a read-only user',()=>{
  const html=documentsHTML({documents:[{...row,title:'<img onerror=bad>'}]},'all','','newest',{...vault,readOnly:true});
  assert.match(html,/&lt;img onerror=bad&gt;/);
  assert.match(html,/原件已隐藏/);
  assert.match(html,/•••• 5678/);
  assert.doesNotMatch(html,/E12345678|Scan 123|\/thumb|<img onerror|data-df="(?:upload|remove|edit|archive)"|data-df-picker/);
  assert.doesNotMatch(maskedNumber({number:'1234'}),/\d/);
});
test('resume text and manifest omit numbers, filenames and private notes, and the CSV escapes formulas',()=>{
  const docs=[{...award,title:'Sample\nAward'},row];
  assert.equal(resumeText(docs),'2024 · Sample Award · Gold · ABC\n2025 · My passport · ABC');
  const csv=catalogCSV([{...row,title:'=A1',issuer:'A"B'},award],catalog(docs,{},vault).count);
  assert.match(csv,/^\uFEFF"名称"/);
  assert.match(csv,/"'=A1"/);
  assert.match(csv,/"A""B"/);
  assert.match(csv,/2 份原件/);
  assert.doesNotMatch(csv,/private|Scan 123|Name.pdf|E12345678/);
});
test('export summary counts missing documents and guards empty, oversized and bulk requests',()=>{
  assert.deepEqual(exportInfo([award,row],vault),{files:2,bytes:18,missing:1,reason:''});
  assert.match(exportInfo([award],vault).reason,/无原件/);
  assert.match(exportInfo([row,...Array(500).fill(award)],vault).reason,/500/);
  assert.match(exportInfo([row],{ready:true,files:new Map([['p',[{size:160*1024*1024+1}]]])}).reason,/160 MB/);
});
