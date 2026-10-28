import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back',dir=dirname(fileURLToPath(import.meta.url)),origin='http://127.0.0.1:8900';
const cases=[
 ['admin/role/form.vue','角色','[]'],['admin/menu/form.vue','菜单',"['add',undefined,[]]"],
 ['admin/user/form.vue','用户','[]'],['student/form.vue','访问有效期',"['fixture']"],
 ['system/param/form.vue','参数','[]'],['system/dict/form.vue','字典','[]'],
 ['system/dict/dict-item/form.vue','字典项',"[undefined,{dictId:'fixture',dictType:'fixture'},[]]"],
 ['system/msg/template/form.vue','消息模板','[]'],
 ['system/config/nav/form.vue','配置导航',"['add',undefined,[]]"],
 ['system/config/info/form.vue','配置项',"[undefined,'fixture']"],
 ['system/config/dict/form.vue','配置字典','[undefined,()=>Promise.resolve({data:[]})]'],
 ['system/config/dict/dict-item/form.vue','配置字典项',"[undefined,{configDictId:'fixture',configDictType:'fixture'},[]]"],
];
const imports=cases.map(([file],i)=>`import F${i} from '/src/views/${file}';`).join('\n');
const entry=`import {createApp,h,ref,nextTick} from 'vue';import {ElConfigProvider} from 'element-plus';import zhCn from 'element-plus/es/locale/lang/zh-cn';import 'dayjs/locale/zh-cn';import pinia from '/src/stores/index';import '/src/theme/index.scss';import '/src/theme/tailwind.css';${imports}
const cases=[${cases.map(([,name,args],i)=>`{C:F${i},name:${JSON.stringify(name)},args:()=>${args}}`).join(',')}];
createApp({setup(){const active=ref(null),f=ref();window.openCase=async i=>{active.value=null;await nextTick();active.value=i;await nextTick();await f.value.openDialog(...cases[i].args());};return()=>h(ElConfigProvider,{locale:zhCn},()=>active.value===null?h('div'):h(cases[active.value].C,{ref:f,key:active.value}));}}).use(pinia).mount('#app');`;
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-ui-continuous-cache',logLevel:'error',clearScreen:false,
 plugins:[{name:'qa-forms',resolveId(id){if(id==='virtual:qa-forms')return '\0virtual:qa-forms';},load(id){if(id==='\0virtual:qa-forms')return entry;},configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url==='/__qa/forms'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="zh-CN"><body><div id="app"></div><script type="module" src="/@id/virtual:qa-forms"></script></body></html>');}else next();});}}],
 server:{host:'127.0.0.1',port:8900,strictPort:true,open:false}});
const result={steps:[],errors:[],writes:[]};let browser,page;const check=(v,m)=>{if(!v)throw new Error(m);};
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const context=await browser.newContext({viewport:{width:1440,height:900}});
 await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  if(req.method()!=='GET'){result.writes.push({path:url.pathname,method:req.method()});return route.abort();}
  let data=[];if(url.pathname==='/api/student/fixture')data={studentId:'fixture',accessValidityPeriod:''};
  else if(url.pathname==='/api/sys_dict_item/label/gender')data=[{label:'男',value:'male'},{label:'女',value:'female'}];
  else if(url.pathname==='/api/sys_dict_item/label/status')data=[{label:'启用',value:'enabled'},{label:'禁用',value:'disabled'}];
  else if(url.pathname.startsWith('/api/sys_dict_item/label/'))data=[];
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});});
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(origin+'/__qa/forms',{waitUntil:'networkidle',timeout:90000});await page.waitForFunction(()=>typeof window.openCase==='function');
 for(let i=0;i<cases.length;i++){
  for(const [width,height]of [[1440,900],[700,600],[360,600]]){
   await page.setViewportSize({width,height});await page.evaluate(i=>window.openCase(i),i);
   const dialog=page.locator('.app-form-dialog:visible');await dialog.waitFor();await page.waitForLoadState('networkidle');await page.waitForTimeout(200);
   const layout=await dialog.evaluate(el=>{const r=el.getBoundingClientRect(),body=el.querySelector('.el-dialog__body'),footer=el.querySelector('.el-dialog__footer').getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,width:r.width,footer:{y:footer.y,bottom:footer.bottom},body:{height:body.clientHeight,scrollHeight:body.scrollHeight},top:el.querySelector('.el-form').classList.contains('el-form--label-top'),labels:[...el.querySelectorAll('.el-form-item__label')].map(x=>getComputedStyle(x).paddingBottom)};});
   check(layout.x>=15&&layout.right<=width-15&&layout.y>=0&&layout.bottom<=height,'弹窗超出视口: '+cases[i][1]+' '+JSON.stringify(layout));
   check(layout.footer.bottom<=layout.bottom&&layout.footer.y>=layout.y&&layout.top,'底部或标签布局错误: '+cases[i][1]);
   check(layout.labels.every(x=>x==='6px'),'标签间距不一致');
   if(width===1440)check(layout.width===(i===2?760:560),'桌面表单尺寸不符');
   const count=result.writes.length;await dialog.getByRole('button',{name:/确\s*认/}).click();await page.waitForTimeout(180);
   check(await dialog.isVisible()&&result.writes.length===count,'必填校验应保留弹窗且不提交: '+cases[i][1]);
   check(await dialog.locator('.el-form-item.is-error').count()>0,'必填错误未定位: '+cases[i][1]);
   const overlaps=await dialog.evaluate(el=>{const rects=selector=>[...el.querySelectorAll(selector)].map(x=>x.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0),errors=rects('.el-form-item__error'),labels=rects('.el-form-item__label');return errors.some(e=>labels.some(l=>e.left<l.right&&e.right>l.left&&e.top<l.bottom&&e.bottom>l.top));});
   check(!overlaps,'校验错误与其他标签重叠: '+cases[i][1]);
   await dialog.locator('.el-dialog__body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
   const footerBox=await dialog.locator('.el-dialog__footer').boundingBox();check(footerBox.y>=0&&footerBox.y+footerBox.height<=height,'长表单底部按钮不可达');
   if(width===360)await dialog.screenshot({path:join(dir,i+'-mobile.png')});
   const cancel=dialog.getByRole('button',{name:/取\s*消/});await cancel.click();await dialog.waitFor({state:'hidden'});
   result.steps.push({name:cases[i][1],width,height,layout,validation:true,cancel:true});
  }
 }
 check(!result.errors.length&&!result.writes.length,'页面异常或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
