import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin} from './prod-base.mjs';
const name=process.argv[2]||'after';
await browserSuite(name,async({browser,report})=>{
 const {page,context,control}=await createPage(browser,report);
 const path='/sys_dict_item/label/content_type';
 control.rules.push({path,mode:'hold'});
 await page.goto(origin+'/course/content',{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'内容管理',exact:true}).waitFor();
 await waitUntil(()=>control.held.length>=1);
 await page.waitForTimeout(250);
 const count=control.held.length;
 await checkCase(report,page,'list-form-share-one-dictionary-read',async()=>assert(count===1,'one page made '+count+' concurrent content_type reads'));
 for(const held of [...control.held]) await fulfill(held,[{label:'MBA案例',value:'article',listClass:'success',cssClass:''}]);
 await checkCase(report,page,'both-consumers-receive-options',async()=>{
  const filter=page.locator('.list-filter .el-select').first();await filter.click();
  const option=page.getByRole('option',{name:'MBA案例',exact:true});await option.waitFor();await option.click();
  await page.getByRole('button',{name:/^新\s*增$/}).click();
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  await dialog.locator('.el-select').first().click();await page.getByRole('option',{name:'MBA案例',exact:true}).last().waitFor();
  assert(control.held.length===count,'opening form fetched dictionary again');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');
 await context.close();
});
