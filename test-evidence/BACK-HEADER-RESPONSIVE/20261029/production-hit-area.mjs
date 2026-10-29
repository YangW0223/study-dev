import {browserSuite,createPage,checkCase,assert,origin} from './prod-base.mjs';
await browserSuite(process.argv[2]||'hit-area-after',async({browser,report})=>{
 const{page,context}=await createPage(browser,report);await page.setViewportSize({width:390,height:850});await page.goto(origin+'/course/content',{waitUntil:'networkidle'});
 await checkCase(report,page,'message-button-fills-visible-hover-area',async()=>{
  const area=await page.locator('#layout-header-user-news').boundingBox();assert(area,'message control missing');
  await page.mouse.click(area.x+3,area.y+area.height/2);
  await page.locator('.el-popover:visible').waitFor({timeout:1500});
  const trigger=await page.locator('#layout-header-user-news .header-message-trigger').boundingBox();assert(trigger.width>=area.width-1,'button only covers central glyph');
 });
 assert(report.requests.every(x=>x.method==='GET'),'unexpected write');await context.close();
});
