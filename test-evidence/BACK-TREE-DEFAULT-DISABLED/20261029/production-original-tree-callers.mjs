import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
const pages=[['dict','/system/dict','/sys_dict/list','字典A'],['config-dict','/system/config/dict','/sys_config_dict/list','配置字典A'],['config-info','/system/config/info','/sys_config_nav/tree','验证章A'],['knowledge','/course/knowledge','/knowledge/tree/','验证章A']];
await browserSuite(process.argv[2]||'original-tree-callers',async({browser,report})=>{
 for(const [id,path,api,label]of pages)for(const mode of ['error','forbidden']){
  const{page,context,control}=await createPage(browser,report);const rule={match:p=>p.startsWith(api),mode};control.rules.push(rule);
  await page.goto(origin+path,{waitUntil:'networkidle'});
  await checkCase(report,page,id+'-'+mode+'-retry',async()=>{
   if(id==='knowledge'&&await page.locator('.head-container:visible').count()===0)await page.locator('.course-choice').first().click();
   const tree=page.locator('.head-container:visible').first();await tree.waitFor();
   await tree.getByText(mode==='forbidden'?'暂无访问权限':'列表加载失败',{exact:true}).waitFor();
   assert(await tree.locator('.el-tree-node').count()===0,'failed tree exposed data');
   delete rule.mode;await tree.getByRole('button',{name:'重试',exact:true}).click();
   await tree.getByText(label,{exact:true}).first().waitFor();assert(await tree.getByText('暂无访问权限',{exact:true}).count()===0,'retry kept old error');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
