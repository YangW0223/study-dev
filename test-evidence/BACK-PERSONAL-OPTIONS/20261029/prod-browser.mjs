import {browserSuite,createPage,checkCase,assert,waitUntil,fulfill,origin,labels} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 for(const mode of ['error','forbidden','hold']){
  const{page,context,control}=await createPage(browser,report);const rule={path:'/sys_dict_item/label/gender',mode};control.rules.push(rule);
  await page.goto(origin+'/home',{waitUntil:'networkidle'});await page.getByRole('button',{name:'用户菜单',exact:true}).hover();await page.getByRole('menuitem',{name:'个人中心',exact:true}).click();
  const drawer=page.getByRole('dialog',{name:'个人信息',exact:true});await drawer.waitFor();
  await checkCase(report,page,'personal-options-'+mode+'-retry-security',async()=>{
   await drawer.getByRole('tab',{name:'基本信息',exact:true}).waitFor();
   if(mode==='hold')await waitUntil(()=>control.held.length===1);else await page.waitForLoadState('networkidle');
   const update=drawer.locator('.personal-form .el-button--primary').filter({hasText:'更新个人信息'});assert(!await update.isEnabled(),'profile editable without gender options');
   await drawer.getByRole('tab',{name:'安全信息',exact:true}).click();await drawer.getByPlaceholder('请输入密码',{exact:true}).waitFor();assert(await drawer.getByPlaceholder('请输入密码',{exact:true}).isVisible(),'unused gender blocked password tab');
   await drawer.getByRole('tab',{name:'基本信息',exact:true}).click();
   if(mode==='hold')await fulfill(control.held[0],labels('gender'));
   else{await drawer.getByText('表单加载失败',{exact:true}).waitFor();if(mode==='forbidden')await drawer.getByText('暂无访问权限，请联系管理员确认',{exact:true}).waitFor();delete rule.mode;await drawer.getByRole('button',{name:'重试',exact:true}).click();}
   await waitUntil(()=>update.isEnabled());await drawer.getByText('男',{exact:true}).waitFor();assert(await drawer.getByPlaceholder('请输入姓名').inputValue()==='姓名fixture','retry lost profile');
   await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});
  });assert(report.requests.every(x=>x.method==='GET'),'unexpected profile/password write');await context.close();
 }
});
