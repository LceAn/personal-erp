import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readdir,readFile,chmod,mkdir} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {JsonFileStore,MultiUserJsonStore,starterState} from '../server/persistence.js';
import {applyRecord} from '../Web/model.js';
// 旧版本留下的账本：少一个后来才加的集合，第一次打开需要改写文件。
const older=()=>{const {tasks,...rest}=applyRecord(starterState(),{recordType:'book',id:'keep',title:'不能丢的书',status:'planned'});return rest;};
test('opening an older ledger from many requests at once never replaces it',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'erp-upgrade-'));t.after(()=>rm(directory,{recursive:true,force:true}));
  for(let round=0;round<12;round++){
    const id='u'+round,path=join(directory,`state-${id}.json`);await writeFile(path,JSON.stringify(older()));
    const runtime=new MultiUserJsonStore({directory});
    const states=await Promise.all(Array.from({length:8},async()=>(await runtime.stateStoreFor({id})).load()));
    for(const state of states)assert.equal(state.books[0]?.id,'keep');
    assert.ok(Array.isArray(JSON.parse(await readFile(path,'utf8')).tasks));
  }
  assert.deepEqual((await readdir(directory)).filter(name=>name.includes('invalid')),[]);
});
test('a ledger that cannot be rewritten stays where it is; only unreadable files are set aside',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'erp-readonly-'));t.after(async()=>{await chmod(directory,0o700);await rm(directory,{recursive:true,force:true});});
  const path=join(directory,'state-a.json'),before=JSON.stringify(older());await writeFile(path,before);
  const store=new JsonFileStore(path);store.save=async()=>{throw new Error('磁盘已满');};
  await assert.rejects(store.init(starterState()),/磁盘已满/);assert.equal(await readFile(path,'utf8'),before);
  assert.deepEqual((await readdir(directory)).filter(name=>name.includes('invalid')),[]);
  const broken=join(directory,'state-b.json');await writeFile(broken,'{"logs": [');
  const fresh=new JsonFileStore(broken);await fresh.init(starterState());assert.equal((await fresh.load()).logs.length,0);
  assert.equal((await readdir(directory)).filter(name=>name.startsWith('state-b.json.invalid-')).length,1);
});
