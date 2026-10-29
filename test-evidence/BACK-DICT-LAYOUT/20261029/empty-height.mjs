import {browserSuite,createPage,checkCase,assert,origin,dir} from './base.mjs';
import path from 'node:path';
await browserSuite('empty-height',async({browser,report})=>{
 const {page}=await createPage(browser,report);
 await page.goto(origin+'/__qa/pending',{waitUntil:'networkidle',timeout:90000});
 await page.locator('.dict-placeholder').waitFor();
 await checkCase(report,page,'desktop-full-height-centered',async()=>{
 const left=await page.locator('.dict-directory').boundingBox(),card=await page.locator('.dict-placeholder').boundingBox(),empty=await page.locator('.dict-placeholder .el-empty').boundingBox();
 assert(Math.abs(left.height-card.height)<2,'empty not full height '+JSON.stringify({left,card}));
 assert(Math.abs(empty.y+empty.height/2-card.y-card.height/2)<2,'empty not centered');
 await page.screenshot({path:path.join(dir,'empty-height-desktop.png')});return {left,card,empty}; });
 await checkCase(report,page,'selected-card-natural-height',async()=>{
 await page.locator('.dict-node-name').first().click();await page.locator('.dict-items h1').waitFor();await page.getByRole('cell',{name:'姓名A',exact:true}).waitFor();
 assert(await page.locator('.dict-placeholder').count()===0,'placeholder remains');
 const box=await page.locator('.dict-items').boundingBox();assert(box.height<500,'selected card stretched '+box.height);return box;
 });
 await checkCase(report,page,'mobile-empty-height',async()=>{
 await page.setViewportSize({width:390,height:844});await page.reload({waitUntil:'networkidle'});
 const card=await page.locator('.dict-placeholder').boundingBox(),left=await page.locator('.dict-directory').boundingBox();
 assert(card.height>=280 && card.height<=300,'mobile empty height '+card.height);assert(card.y>=left.y+left.height,'overlap');
 await page.screenshot({path:path.join(dir,'empty-height-mobile.png'),fullPage:true});return card;
 });
 await page.context().close();
});
