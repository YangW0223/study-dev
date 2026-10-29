import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,labels} from './prod-base.mjs';
const cases=[['course','/course/knowledge','course_status'],['knowledge','/course/knowledge','knowledge_type'],['content','/course/content','content_type'],['question','/course/question','question_type'],['template','/system/msg/template','msg_type']];
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const[id,path,type]of cases.filter(c=>!process.env.ONLY||c[0]===process.env.ONLY))for(const mode of (process.argv[2]==='before'?['error']:['error','forbidden','hold'])){
  const{page,context,control}=await createPage(browser,report);const rule={path:'/sys_dict_item/label/'+type,mode};control.rules.push(rule);
  await page.goto(origin+path,{waitUntil:mode==='hold'?'domcontentloaded':'networkidle'});
  await checkCase(report,page,id+'-'+mode+'-recovery',async()=>{
   if(id==='course')await page.getByRole('button',{name:'新增课程',exact:true}).click();
   else if(id==='knowledge'){await page.getByRole('button',{name:'验证课程A的操作',exact:true}).hover();await page.locator('.el-dropdown__popper:visible').getByText('新增章',{exact:true}).click();}
   else await page.getByRole('button',{name:/^新\s*增$/}).first().click();
   const dialog=page.getByRole('dialog',{name:id==='question'?'新增题目':/新\s*增/});await dialog.waitFor();const save=dialog.locator('.dialog-footer .el-button--primary');
   if(mode==='hold'){
    await waitUntil(()=>control.held.length===1);await page.waitForTimeout(150);assert(!await save.isEnabled(),'slow options left form ready');await fulfill(control.held[0],labels(type));
   }else{
    await page.waitForLoadState('networkidle');assert(!await save.isEnabled(),'failed options left form ready');await dialog.getByText('表单加载失败',{exact:true}).waitFor();
    if(mode==='forbidden')await dialog.getByText('暂无访问权限，请联系管理员确认',{exact:true}).waitFor();delete rule.mode;await dialog.getByRole('button',{name:'重试',exact:true}).click();
   }
   await waitUntil(()=>save.isEnabled());assert(await dialog.locator('form').isVisible(),'recovered form invisible');await waitUntil(async()=>{const bounds=await page.locator('.el-dialog:visible,.el-drawer:visible').last().boundingBox();return bounds&&bounds.x>=0&&bounds.x+bounds.width<=page.viewportSize().width+1;},'form outside viewport');await dialog.getByRole('button',{name:/^取\s*消$/}).click();await dialog.waitFor({state:'hidden'});
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
