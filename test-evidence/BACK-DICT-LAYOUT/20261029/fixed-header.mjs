import {browserSuite,createPage,checkCase,assert,origin,dir} from './base.mjs';
import path from 'node:path';
await browserSuite('fixed-header',async({browser,report})=>{
 const {page,control}=await createPage(browser,report);
 control.rules.push({path:'/sys_dict/list',data:Array.from({length:30},(_,i)=>({dictId:String(i),dictName:'测试字典'+i,dictType:'test_'+i}))});
 await page.goto(origin+'/__qa/pending',{waitUntil:'networkidle',timeout:90000});
 await page.locator('.dict-node-name').first().waitFor();
 for(const [id,width,dark] of [['desktop',1440,false],['mobile',390,false],['mobile-dark',390,true]]){
  await checkCase(report,page,id+'-fixed-directory-header',async()=>{
   await page.setViewportSize({width,height:844});
   await page.evaluate(dark=>document.documentElement.setAttribute('data-theme',dark?'dark':'light'),dark);
   const wrap=page.locator('.dict-directory > .el-scrollbar .el-scrollbar__wrap');
   await wrap.evaluate(el=>el.scrollTop=0);await page.waitForTimeout(100);
   const header=page.locator('.dict-directory-header'),search=page.getByPlaceholder('搜索字典名称');
   const before={header:await header.boundingBox(),search:await search.boundingBox()};
   await wrap.evaluate(el=>el.scrollTop=500);await page.waitForTimeout(100);
   assert(await wrap.evaluate(el=>el.scrollTop)>0,'list did not scroll');
   const after={header:await header.boundingBox(),search:await search.boundingBox()};
   assert(Math.abs(before.header.y-after.header.y)<1,'header moved');
   assert(Math.abs(before.search.y-after.search.y)<1,'search moved');
   assert(await search.isVisible(),'search hidden');
   await search.fill('测试字典29');assert(await page.locator('.dict-node-name:visible').count()===1,'filter broken');
   await search.hover();await page.locator('.el-input__clear').click();assert(await page.locator('.dict-node-name:visible').count()===30,'clear broken');
   await wrap.evaluate(el=>el.scrollTop=500);await page.mouse.move(0,0);await page.waitForTimeout(200);
   await page.screenshot({path:path.join(dir,'fixed-header-'+id+'.png')});return {before,after};
  });
 }
 await page.context().close();
});
