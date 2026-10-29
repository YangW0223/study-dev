import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,labels,dir} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const id of ['knowledge','question'])for(const mode of(process.argv[2]==='before'?['error']:['error','forbidden','hold'])){
  const{page,context,control}=await createPage(browser,report);const type=id==='knowledge'?'knowledge_point_difficulty':'simulation_difficulty_type';const rule={path:'/sys_dict_item/label/'+type,mode};control.rules.push(rule);
  control.rules.push({path:'/sys_dict_item/label/question_classify',data:[{label:'模块',value:'module'},{label:'模拟',value:'simulation'}]});
  await page.goto(origin+(id==='knowledge'?'/course/knowledge':'/course/question'),{waitUntil:mode==='hold'?'domcontentloaded':'networkidle'});
  await checkCase(report,page,id+'-'+mode+'-dependency-retry',async()=>{
   if(id==='knowledge'){await page.getByRole('button',{name:'验证课程A的操作',exact:true}).hover();await page.locator('.el-dropdown__popper:visible').getByText('新增章',{exact:true}).click();}
   else await page.getByRole('button',{name:/^新\s*增$/}).click();
   const dialog=page.getByRole('dialog',{name:id==='knowledge'?/新\s*增/:'新增题目'});await dialog.waitFor();const save=dialog.locator('.dialog-footer .el-button--primary');
   await page.waitForTimeout(300);assert(await save.isEnabled(),'unrelated specialized options blocked base form');
   const draft=id==='knowledge'?dialog.getByPlaceholder('请输入章名称'):dialog.getByPlaceholder('请输入来源或引用文件');await draft.fill('保留草稿');
   if(id==='knowledge')await dialog.getByText('知识点',{exact:true}).click();
   else{await dialog.getByText('题目分类',{exact:true}).locator('..').locator('.el-select').click();await page.getByRole('option',{name:'模拟',exact:true}).click();}
   if(mode==='hold')await waitUntil(()=>control.held.length===1);else await page.waitForLoadState('networkidle');
   assert(!await save.isEnabled(),'required specialized options did not gate save');
   if(mode==='hold')await fulfill(control.held[0],labels(type));
   else{await dialog.getByRole('button',{name:'重试',exact:true}).waitFor();if(mode==='error'){await dialog.getByText(id==='knowledge'?'知识点难度选项加载失败':'模拟难度选项加载失败',{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:dir+'/'+(process.argv[2]||'after')+'-'+id+'-error.png'});}delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();}
   await waitUntil(()=>save.isEnabled());
   const current=id==='knowledge'?dialog.getByPlaceholder('请输入知识点'):draft;assert(await current.inputValue()==='保留草稿','options retry erased draft');
   await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});
  });assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
