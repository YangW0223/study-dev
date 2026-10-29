import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'after',async({browser,report})=>{
 const{page,context,control}=await createPage(browser,report);
 control.rules.push({path:'/sys_menu/tree',data:[false,true].map((flag,index)=>({id:'fixture-'+index,menuId:'fixture-'+index,parentId:'0',name:index?'有标志菜单':'无标志菜单',path:'/fixture-'+index,menuType:'menu',menuSort:index,meta:{title:index?'有标志菜单':'无标志菜单',isLink:flag?'https://fixture.invalid/example':'',isHide:flag,isIframe:flag,isKeepAlive:flag}}))});
 control.rules.push({path:'/sys_dict_item/label/yes_or_no',data:[{label:'是',value:'yes',listClass:'success',cssClass:''},{label:'否',value:'no',listClass:'default',cssClass:''}]});
 await page.goto(origin+'/admin/menu',{waitUntil:'networkidle'});
 await checkCase(report,page,'existing-menu-flags-render-yes-no',async()=>{
  const yes=page.locator('.el-table__row').filter({hasText:'有标志菜单'}),no=page.locator('.el-table__row').filter({hasText:'无标志菜单'});
  await yes.waitFor();await no.waitFor();
  assert(await yes.getByText('是',{exact:true}).count()===4,'existing yes flags missing');
  assert(await no.getByText('否',{exact:true}).count()===4,'existing no flags missing');
  assert(await yes.locator('.el-tag--success').count()===4,'status tag style lost');
  assert(await no.locator('.el-tag').count()===0,'plain labels became decorated tags');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
});
