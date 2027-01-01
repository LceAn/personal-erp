import {tableTemplate} from '../Web/statement-template.js';
// A real Web client, test users, isolated HTTP server and throwaway ledger.
// No external account, live notification, scheduled job or backup is needed.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {createApp} from '../server/index.js';

export async function withWebLedger(check){
  const dir=await mkdtemp(join(tmpdir(),'web-links-'));
  const output=process.env.LINK_SHOTS;
  const errors=[];
  let server,browser,active;
  const snap=async(page,name)=>{
    if(output)await page.screenshot({path:join(output,name+'.png'),animations:'disabled'});
  };
  const go=async(page,hash)=>{
    active=page;
    await page.goto(base+'/#'+hash);
    await page.locator('#workspace[data-ledger-status=ready]').waitFor();
    await page.locator('section.view.active').waitFor();
  };
  const fit=async(page,selector='body')=>{
    const dims=await page.locator(selector).evaluate(el=>[el.scrollWidth,el.clientWidth]);
    assert(dims[0]<=dims[1]+1,selector+' overflow '+dims.join(' / '));
  };
  let base;
  try{
    if(output)await mkdir(output,{recursive:true});
    server=await createApp({env:{ERP_DATA_FILE:join(dir,'test.json')},automation:false});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    base='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.CHROMIUM_EXECUTABLE});
    const member=async(username,width)=>{
      const credentials={username,password:'Example-'+randomUUID()};
      const user=await server.runtime.register(credentials);
      const ctx=await browser.newContext({viewport:{width,height:860},serviceWorkers:'block',reducedMotion:'reduce',
        locale:'zh-CN',timezoneId:'America/Los_Angeles',colorScheme:width<500?'dark':'light'});
      await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      assert.ok((await ctx.request.post(base+'/api/auth/login',{data:credentials})).ok());
      const page=await ctx.newPage();
      page.setDefaultTimeout(7000);
      page.on('pageerror',e=>errors.push(e.message));
      return {page,user,api:ctx.request};
    };
    const owner=await member('links-owner',1376);
    const writer=await member('links-editor',390);
    const reader=await member('links-viewer',390);
    async function role(member,sharedRole){
      const result=await owner.api.patch(base+'/api/admin/users/'+member.user.id,{data:{sharedRole}});
      assert(result.ok(),await result.text());
    }
    await role(owner,'write');await role(writer,'write');await role(reader,'read');
    const store=await server.runtime.stateStoreFor({...owner.user,sharedLedger:true});
    const ledger=async()=>(await owner.api.get(base+'/api/state')).json();
    const {page,api}=owner;
    const click=s=>page.locator(s).first().click();
    const wait=s=>page.locator(s).first().waitFor();
    const req=async(data,actor=owner,path='record')=>actor.api.post(base+'/api/'+path,{data});

    await check({owner,writer,reader,role,store,snap,go,fit,base,ledger,page,api,click,wait,req,errors,
      focus:p=>{active=p;}});
    assert.deepEqual(errors,[]);
  }catch(error){
    if(active){
      console.error('Route',new URL(active.url()).hash,errors);
      console.error((await active.locator('dialog[open],.rp-event,#ledger-status-notice:not([hidden])').allTextContents()).join(' ').replace(/\s+/g,' ').slice(0,530));
      await snap(active,'failure');
    }
    throw error;
  }finally{
    await browser?.close();
    if(server?.listening)await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
}

export function csvProbe({page,go,click,wait,accountID},rowText){
  const scan=async(date,reference)=>{
    await go(page,'settings?tab=integrations&section=access');
    await click('#statement-pick');
    const csv=tableTemplate()+date+','+rowText+','+reference+'\r\n';
    await page.setInputFiles('#import-statement-file',{name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await wait('#statement-preview [data-im-row]');
    const row=page.locator('[data-im-row]').first();
    if(!await row.isChecked())await row.check();
    await page.selectOption('#statement-account',accountID);
    await click('#statement-confirm');await wait('#im-review');
  };
  const upload=async()=>{
    const answer=page.waitForResponse(r=>r.url().endsWith('/api/import/transactions'));
    await click('#statement-confirm');
    const response=await answer;
    assert.ok(response.ok(),(await response.text()).slice(0,170));
    const result=await response.json();
    assert.deepEqual(result.failed,[]);
    await wait('#statement-reselect');
    return result;
  };
  const reverse=async()=>{
    const answer=page.waitForResponse(r=>r.url().endsWith('/api/import/transactions'));
    await click('[data-im-revert]');await click('#confirm-accept');
    const response=await answer;
    assert.ok(response.ok(),(await response.text()).slice(0,170));
    await page.locator('#statement-dialog').waitFor({state:'hidden'});
    return (await response.json()).state;
  };
  return {scan,upload,reverse};
}
