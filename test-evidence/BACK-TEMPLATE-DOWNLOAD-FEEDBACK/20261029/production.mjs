import {browserSuite,createPage,checkCase,assert,origin,dir} from './prod-base.mjs';
import fs from 'node:fs';
const mode=process.argv[2]||'after';
await browserSuite(mode,async({browser,report})=>{
 for(const empty of [false,true]){
  const{page,context,control}=await createPage(browser,report);
  control.rules.push({match:p=>p.startsWith('/sys_file/url/'),data:empty?'  ':origin+'/fixture-template.xlsx'});
  await page.addInitScript(()=>{window.__qaOpenCalls=[];window.open=(url)=>{window.__qaOpenCalls.push(url);return null;};});
  await context.route(origin+'/fixture-template.xlsx',route=>route.fulfill({path:dir+'/fixture-template.xlsx',contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers:{'content-disposition':'attachment; filename="fixture-template.xlsx"'}}));
  await page.goto(origin+'/admin/user',{waitUntil:'networkidle'});await page.getByRole('button',{name:/^导\s*入$/}).click();
  const dialog=page.getByRole('dialog',{name:/导\s*入/});await dialog.waitFor();
  await checkCase(report,page,empty?'empty-template-address-feedback':'blocked-window-native-download-recovery',async()=>{
   await dialog.getByRole('button',{name:'下载模板',exact:true}).click();
   if(empty){await page.getByText('未获取到模板下载地址，请重试或联系管理员',{exact:true}).waitFor({timeout:1500});assert(await page.evaluate(()=>window.__qaOpenCalls.length)===0,'empty address opened a window');return;}
   const link=dialog.getByRole('link',{name:'手动下载模板',exact:true});await link.waitFor({timeout:1500});
   assert(await page.evaluate(()=>window.__qaOpenCalls.length)===1,'automatic attempt count wrong');
   const received=page.waitForEvent('download',{timeout:6000});await link.click();const download=await received;
   assert(download.suggestedFilename()==='fixture-template.xlsx','manual download filename wrong');const saved=dir+'/'+mode+'-manual-template.xlsx';await download.saveAs(saved);assert(await download.failure()===null,'manual download failed');assert(fs.readFileSync(saved).equals(fs.readFileSync(dir+'/fixture-template.xlsx')),'download bytes differ from XLSX fixture');
  });
  assert(report.requests.every(x=>x.method==='GET'),'unexpected business write');await context.close();
 }
});
