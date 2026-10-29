import {browserSuite,createPage,checkCase,assert,origin} from './base.mjs';
await browserSuite('before',async({browser,report})=>{
 const{page}=await createPage(browser,report,{viewport:{width:390,height:844}});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 await checkCase(report,page,'mobile-search-input-fits-viewport',async()=>{await page.getByRole('button',{name:'菜单搜索',exact:true}).click();const input=page.getByPlaceholder('菜单搜索：支持中文、路由路径',{exact:true});await input.waitFor();await page.waitForTimeout(300);const rect=await input.boundingBox();assert(rect&&rect.x>=16&&rect.x+rect.width<=374,'search input extends outside mobile viewport: '+JSON.stringify(rect));return rect;});
});
