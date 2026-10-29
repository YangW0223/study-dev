import {browserSuite,createPage,checkCase,assert,origin,dir} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 for(const width of [1440,390]){
  const{page,context}=await createPage(browser,report,{viewport:{width,height:900}});await page.goto(origin+'/course/knowledge',{waitUntil:'networkidle'});
  await checkCase(report,page,'knowledge-dialog-visible-'+width,async()=>{
   const action=page.getByRole('button',{name:'验证课程A的操作',exact:true});if(!await action.isVisible())await page.getByRole('button',{name:'课程目录',exact:true}).click();
   await page.waitForTimeout(300);await action.hover();await page.locator('.el-dropdown__popper:visible').getByText('新增章',{exact:true}).click();
   const dialog=page.getByRole('dialog',{name:/新\s*增/});await dialog.getByPlaceholder('请输入章名称').waitFor();
   const box=await page.locator('.el-dialog:visible').boundingBox();assert(box&&box.x>=0&&box.x+box.width<=width+1,'chapter form clipped');
   await dialog.getByPlaceholder('请输入章名称').fill('仅界面验证');await page.waitForTimeout(350);await page.screenshot({path:dir+'/'+(process.argv[2]||'extra')+'-'+width+'.png'});
   await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});assert(await page.locator('.el-overlay:visible').count()===0,'cancel left overlay');
  });assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
 }
});
