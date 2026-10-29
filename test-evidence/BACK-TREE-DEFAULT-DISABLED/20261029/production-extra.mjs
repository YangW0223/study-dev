import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'extra',async({browser,report})=>{
 const{page,context,control}=await createPage(browser,report);
 control.rules.push({match:p=>p.startsWith('/knowledge/tree/'),data:[{id:'chapter',nodeName:'只读章节',knowledgeType:'chapter',knowledgeTypeDesc:'章',children:[{id:'point',nodeName:'可选知识点',knowledgeType:'knowledge_point',knowledgeTypeDesc:'知识点'}]}]});
 await page.goto(origin+'/course/question',{waitUntil:'networkidle'});
 await checkCase(report,page,'question-tree-custom-disabled-rule-preserved',async()=>{
  await page.getByRole('button',{name:/^新\s*增$/}).click();const drawer=page.getByRole('dialog',{name:'新增题目',exact:true});await drawer.waitFor();
  await drawer.getByText('课程',{exact:true}).locator('..').locator('.el-select').click();await page.getByRole('option',{name:'验证课程A',exact:true}).click();
  await drawer.getByText('知识点',{exact:true}).locator('..').locator('.el-select').click();
  const panel=page.getByRole('dialog',{name:'选择知识点',exact:true});await panel.waitFor();await panel.getByRole('button',{name:'全部展开',exact:true}).click();
  const chapter=panel.locator('.el-tree-node__content').filter({hasText:'只读章节'}).locator('input[type="checkbox"]');
  const point=panel.locator('.el-tree-node__content').filter({hasText:'可选知识点'}).locator('input[type="checkbox"]');
  assert(await chapter.isDisabled(),'custom chapter restriction lost');assert(await point.isEnabled(),'valid knowledge point disabled');
  await panel.locator('.head-container-header-dropdown .el-checkbox').click();assert(await point.isChecked(),'bulk select missed valid point');assert(!await chapter.isChecked(),'bulk selected readonly chapter');
  await panel.getByRole('button',{name:/^确\s*认$/}).click();await panel.waitFor({state:'hidden'});
  assert(await drawer.getByText('可选知识点',{exact:true}).count()>=1,'selection not returned to question form');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected question or permission write');await context.close();
});
