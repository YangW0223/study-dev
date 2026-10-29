import {browserSuite,createPage,checkCase,assert,waitUntil,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'original-question-feedback',async({browser,report})=>{
 for(const mode of ['error','forbidden']){
  const{page,context,control}=await createPage(browser,report);
  const rule={match:p=>p.startsWith('/knowledge/tree/'),mode,data:[{id:'chapter',nodeName:'只读章节',knowledgeType:'chapter',children:[{id:'point',nodeName:'可选知识点',knowledgeType:'knowledge_point'}]}]};control.rules.push(rule);
  await page.goto(origin+'/course/question',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:/^新\s*增$/}).click();const drawer=page.getByRole('dialog',{name:'新增题目',exact:true});await drawer.waitFor();
  await drawer.getByText('课程',{exact:true}).locator('..').locator('.el-select').click();await page.getByRole('option',{name:'验证课程A',exact:true}).click();
  await drawer.getByText('知识点',{exact:true}).locator('..').locator('.el-select').click();const panel=page.getByRole('dialog',{name:'选择知识点',exact:true});await panel.waitFor();
  await checkCase(report,page,'question-tree-'+mode+'-retry-gate',async()=>{
   await panel.getByText(mode==='forbidden'?'暂无访问权限':'列表加载失败',{exact:true}).waitFor();
   const confirm=panel.getByRole('button',{name:/^确\s*认$/});assert(!await confirm.isEnabled(),'failed knowledge tree could be confirmed');
   assert(await panel.locator('.head-container-header-dropdown input[type="checkbox"]').isDisabled(),'failed knowledge bulk control enabled');
   delete rule.mode;await panel.getByRole('button',{name:'重试',exact:true}).click();await waitUntil(()=>confirm.isEnabled());
   await panel.getByRole('button',{name:'全部展开',exact:true}).click();
   assert(await panel.locator('.el-tree-node__content').filter({hasText:'可选知识点'}).locator('input[type="checkbox"]').isEnabled(),'retried valid point stayed disabled');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected question write');await context.close();
 }
});
