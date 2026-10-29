import {browserSuite,createPage,checkCase,assert,origin,dir,closeDialog} from './base.mjs';
import path from 'node:path';
await browserSuite('layout',async({browser,report})=>{
 const {page,control}=await createPage(browser,report);
 control.rules.push({path:'/sys_dict/list',data:[{dictId:'A',dictName:'展示端',dictType:'display_end'},{dictId:'B',dictName:'知识点难度与超长字典名称测试',dictType:'knowledge_point_difficulty_very_long_code'}]});
 control.rules.push({path:'/sys_dict_item/page',data:{list:[{dictItemId:'pc',name:'PC端',dictType:'display_end',value:'pc',sort:1,createTime:'2026-05-20 18:18:54'},{dictItemId:'wx',name:'微信端',dictType:'display_end',value:'wx',sort:2,createTime:'2026-05-20 18:19:04'}],total:2}});
 await page.goto(origin+'/__qa/pending',{waitUntil:'networkidle',timeout:90000});
 await checkCase(report,page,'desktop-layout',async()=>{
 await page.getByText('请选择左侧字典查看字典项',{exact:true}).waitFor();
 await page.locator('.dict-node-name').filter({hasText:'展示端'}).click();
 await page.getByRole('cell',{name:'PC端',exact:true}).waitFor();
 assert(await page.locator('h1').textContent()==='展示端','selected title');
 assert(await page.getByRole('columnheader',{name:'字典类型',exact:true}).count()===0,'redundant column'); assert(await page.locator('.el-pagination__jump').count()===0,'single page jumper');
 const left=await page.locator('.dict-directory').boundingBox(),right=await page.locator('.dict-items').boundingBox();
 assert(Math.abs(left.width-300)<1,'directory width '+left.width); assert(right.height<450,'right card forced height');
 await page.screenshot({path:path.join(dir,'desktop.png')}); return {left,right}; });
 await checkCase(report,page,'search-clear',async()=>{
 const input=page.getByPlaceholder('搜索字典名称'); await input.fill('知识点');
 assert(await page.locator('.dict-node-name:visible').count()===1,'search');
 await input.hover();await page.locator('.el-input__clear').click();assert(await page.locator('.dict-node-name:visible').count()===2,'clear');
 });
 await checkCase(report,page,'directory-hover-preserves-code',async()=>{await page.locator('.dict-node').first().hover();assert(await page.locator('.dict-node-code').first().isVisible(),'code hidden');assert(await page.getByRole('button',{name:'编辑展示端',exact:true}).isVisible(),'edit hidden');});
 await checkCase(report,page,'create-entry-points',async()=>{
 await page.getByRole('button',{name:'新增字典',exact:true}).click();await page.locator('.el-dialog:visible').waitFor();await closeDialog(page);
 await page.getByRole('button',{name:'新增字典项',exact:true}).click();await page.locator('.el-dialog:visible').waitFor();await closeDialog(page);
 });
 await checkCase(report,page,'switch-heading-and-refresh',async()=>{
 await page.locator('.dict-node-name').nth(1).click();await page.waitForTimeout(200);assert((await page.locator('h1').textContent()).includes('知识点难度'),'heading stale');
 assert(report.requests.filter(r=>r.path==='/sys_dict_item/page').at(-1).query.dictId==='B','wrong context');
 await page.locator('.dict-items .top-right-btn button').first().click();await page.waitForTimeout(200);assert(report.requests.filter(r=>r.path==='/sys_dict_item/page').at(-1).query.dictId==='B','refresh wrong');
 });
 await checkCase(report,page,'mobile-and-dark',async()=>{
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);
 const a=await page.locator('.dict-directory').boundingBox(),b=await page.locator('.dict-items').boundingBox();assert(b.y>=a.y+a.height,'mobile overlap');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'body horizontal overflow');
 await page.mouse.move(0,0); await page.waitForTimeout(400); await page.screenshot({path:path.join(dir,'mobile.png'),fullPage:true});
 await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));await page.screenshot({path:path.join(dir,'mobile-dark.png'),fullPage:true}); assert(await page.locator('.dict-items').evaluate(el=>getComputedStyle(el).backgroundColor)!=='rgb(255, 255, 255)','dark theme not active');
 });
 await checkCase(report,page,'long-directory-mobile-scroll',async()=>{
 const rules=control.rules.find(r=>r.path==='/sys_dict/list');rules.data.push(...Array.from({length:25},(_,i)=>({dictId:'L'+i,dictName:'测试字典'+i,dictType:'test_'+i})));
 await page.reload({waitUntil:'networkidle'});
 const box=await page.locator('.dict-directory').boundingBox();assert(box.height<=360,'directory must be bounded '+box.height);
 await page.locator('.dict-node-name').first().click();await page.getByRole('cell',{name:'PC端',exact:true}).waitFor();
 const scroll=await page.locator('.dict-page').evaluate(el=>({overflow:getComputedStyle(el).overflowY,scroll:el.scrollHeight,height:el.clientHeight}));assert(['auto','scroll'].includes(scroll.overflow),'page cannot scroll');
 await page.locator('.dict-items').scrollIntoViewIfNeeded();
 const table=page.locator('.el-table__body-wrapper .el-scrollbar__wrap');await table.evaluate(el=>el.scrollLeft=el.scrollWidth);assert(await page.getByRole('button',{name:'编辑',exact:true}).first().isVisible(),'actions unreachable');
 return {directory:box,scroll};
 });
 await page.context().close();
});
