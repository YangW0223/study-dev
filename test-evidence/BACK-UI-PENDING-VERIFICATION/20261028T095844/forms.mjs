import {browserSuite,createPage,harness,open,dialog,confirm,assert,waitUntil,fulfill,checkCase,detail,dir} from './base.mjs';
import fs from 'node:fs';import path from 'node:path';
const cases=[
['F01','Role','/sys_role/','/sys_role',id=>[id],'请输入角色名称'],
['F02','Menu','/sys_menu/','/sys_menu',id=>['edit',{id},[]],'请输入菜单名称'],
['F03','User','/sys_user/','/sys_user',id=>[id],'请输入用户名'],
['F04','Student','/student/','/student/access_validity_period',id=>[id],'请选择访问有效期'],
['F05','Param','/sys_param/','/sys_param',id=>[id],'请输入参数名称'],
['F06','Dict','/sys_dict/','/sys_dict',id=>[id],'请输入字典名称'],
['F07','DictItem','/sys_dict_item/','/sys_dict_item',id=>[id],'请输入名称'],
['F08','Template','/sys_msg_template/','/sys_msg_template',id=>[id],'请输入模板名称'],
['F09','Nav','/sys_config_nav/','/sys_config_nav',id=>['edit',{id},[]],'导航名称'],
['F10','Config','/sys_config/','/sys_config',id=>[id],'配置类型'],
['F11','ConfigDict','/sys_config_dict/','/sys_config_dict',id=>[id],'请输入配置字典名称'],
['F12','ConfigItem','/sys_config_dict_item/','/sys_config_dict_item',id=>[id],'请输入名称'],
['F13','Course','/course/','/course',id=>[id],'请输入课程名称'],
['F14','Knowledge','/knowledge/','/knowledge',id=>['edit',{id,isTable:true}],'请输入知识点'],
['F15','Content','/content/','/content',id=>[id],'请输入标题'],
];
await browserSuite(process.env.REPORT_NAME??(process.env.FORMS?'forms-fixture-correction':'forms'),async({browser,report})=>{
for(const [tag,name,prefix,writePath,args,placeholder] of (process.env.FORMS?cases.filter(x=>process.env.FORMS.split(',').includes(x[0])):cases)){
 const {page,context,control}=await createPage(browser,report);
 try{
 await harness(page,name);
 await checkCase(report,page,'UI17-01-'+tag,async()=>{
  control.rules=[{path:prefix+'A',mode:'hold'}];await open(page,'openDialog',args('A'));await waitUntil(()=>control.held.length===1,'详情未进入等待');
  assert(await confirm(page).isDisabled(),'读取等待期间确认未禁用');
  control.rules=[];await fulfill(control.held.shift(),null,500);await dialog(page).getByText('表单加载失败',{exact:true}).waitFor();assert(await confirm(page).isDisabled(),'读取失败确认未禁用');
  await dialog(page).getByRole('button',{name:'重试',exact:true}).click();await waitUntil(async()=>!await confirm(page).isDisabled(),'读取重试未就绪');
  return {loadingGate:true,errorGate:true,retry:true};
 });
 await checkCase(report,page,'UI17-02-'+tag,async()=>{
  control.rules=[{path:prefix+'A',mode:'hold'}];await open(page,'openDialog',args('A'));await waitUntil(()=>control.held.length===1,'A 未等待');
  await dialog(page).getByRole('button',{name:/取\s*消/}).click();await open(page,'openDialog',args('B'));await waitUntil(async()=>!await confirm(page).isDisabled(),'B 读取失败');
  const values=await dialog(page).locator('input,textarea').evaluateAll(els=>els.map(x=>x.value));
  await fulfill(control.held.shift(),detail('A'));control.rules=[];await page.waitForTimeout(150);
  assert(JSON.stringify(values)===JSON.stringify(await dialog(page).locator('input,textarea').evaluateAll(els=>els.map(x=>x.value))),'迟到 A 覆盖 B');
  return {lateAIgnored:true,valuesRedacted:true};
 });
 await checkCase(report,page,'UI16-01-'+tag,async()=>{
  const input=dialog(page).getByPlaceholder(placeholder,{exact:true});assert(await input.count()===1,'必填输入定位不唯一 '+placeholder);const old=await input.inputValue();
  await input.fill('');const n=report.requests.filter(x=>x.path===writePath&&x.method!=='GET').length;
  await confirm(page).click();await dialog(page).locator('.el-form-item.is-error').first().waitFor();assert(report.requests.filter(x=>x.path===writePath&&x.method!=='GET').length===n,'必填失败仍保存');assert(await dialog(page).isVisible(),'必填关闭弹窗');await input.fill(old);
  return {requiredBlocksWrite:true};
 });
 await checkCase(report,page,'UI16-02-03-'+tag,async()=>{
  const input=dialog(page).getByPlaceholder(placeholder,{exact:true});const old=await input.inputValue();control.rules=[{path:writePath,method:'PUT',mode:'hold'}];
  await confirm(page).click();await waitUntil(()=>control.held.length===1,'合法表单未发出保存；查看必填／依赖');
  await confirm(page).evaluate(el=>{el.click();el.click();});await page.waitForTimeout(100);assert(control.held.length===1,'重复保存');assert(await input.isDisabled(),'提交期间字段未禁用');assert(await dialog(page).getByRole('button',{name:/取\s*消/}).isDisabled(),'提交期间取消未禁用');
  await page.keyboard.press('Escape');assert(await dialog(page).isVisible(),'Esc 关闭在途表单');await fulfill(control.held.shift(),null,500);await waitUntil(async()=>!await input.isDisabled(),'保存失败未释放字段');assert(await input.inputValue()===old,'保存失败清空输入');
  control.rules=[];await confirm(page).click();await waitUntil(async()=>await page.evaluate(()=>window.qa.refreshes.length)===1,'成功刷新非一次');if(name==='Nav'){assert(await dialog(page).isVisible()&&!await input.isDisabled(),'配置导航应按原规则保留并解除等待');}else{await waitUntil(async()=>await page.locator('.el-dialog:visible').count()===0,'成功后未关闭');}
  return {simulatedWrite:true,duplicateBlocked:true,cancelLocked:true,failurePreserves:true,retrySucceeds:true,actualBusinessWrites:0};
 });
 await checkCase(report,page,'UI16-layout-'+tag,async()=>{
  control.rules=[];
  for(const viewport of [{width:1440,height:900},{width:700,height:600},{width:360,height:600}]){await page.setViewportSize(viewport);await open(page,'openDialog',args('A'));await waitUntil(async()=>!await confirm(page).isDisabled(),'布局读取未就绪');
   const b=await dialog(page).boundingBox();assert(b.x>=15&&b.x+b.width<=viewport.width-15&&b.y>=0&&b.y+b.height<=viewport.height+1,'弹窗超出视口 '+JSON.stringify({viewport,b}));
   if(viewport.width===1440)assert(Math.abs(b.width-(name==='User'?760:560))<1,'桌面宽度错误');
   await dialog(page).locator('.el-dialog__body').evaluate(el=>{el.scrollTop=el.scrollHeight;});const f=await dialog(page).locator('.el-dialog__footer').boundingBox();assert(f.y>=0&&f.y+f.height<=viewport.height+1,'底部不可达');
   if(viewport.width===360)await dialog(page).screenshot({path:path.join(dir,tag+'-mobile.png')});await dialog(page).getByRole('button',{name:/取\s*消/}).click();await page.waitForTimeout(180);
  }
  return {viewports:3,footerReachable:true};
 });
 }finally{await context.close();}
}
});
