import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root='/Users/yang/Desktop/Projects/emab/back',dir=dirname(fileURLToPath(import.meta.url)),origin='http://127.0.0.1:8906';
const cases=[
 ['system/dict/dict-item/index.vue','字典项','openDialog',"[{dictId:'fixture-dict',dictType:'fixture-type'}]",'/sys_dict_item/page'],
 ['system/config/dict/dict-item/index.vue','配置字典项','open',"[{configDictId:'fixture-dict',configDictType:'fixture-type'}]",'/sys_config_dict_item/page'],
 ['course/knowledge/details/table.vue','知识点','open',"['fixture-node','math']",'/knowledge/page'],
];
const imports=cases.map(([file],i)=>`import F${i} from '/src/views/${file}';`).join('\n');
const entry=`import {createApp,h,ref,nextTick} from 'vue';import {ElConfigProvider} from 'element-plus';import zhCn from 'element-plus/es/locale/lang/zh-cn';import pinia from '/src/stores/index';import {directive} from '/src/directive';import '/src/theme/index.scss';import '/src/theme/tailwind.css';import 'element-plus/es/components/message/style/css';${imports}
const cases=[${cases.map(([,name,method,args],i)=>`{C:F${i},name:${JSON.stringify(name)},method:${JSON.stringify(method)},args:()=>${args}}`).join(',')}];
const app=createApp({setup(){const active=ref(null),f=ref();window.openCase=async i=>{active.value=null;await nextTick();active.value=i;await nextTick();await f.value[cases[i].method](...cases[i].args());};return()=>h(ElConfigProvider,{locale:zhCn},()=>h('div',{style:'padding:20px'},active.value===null?[]:[h(cases[active.value].C,{ref:f,key:active.value})]));}});app.use(pinia);directive(app);app.mount('#app');`;
process.chdir(root);
const server=await createServer({root,configFile:join(root,'vite.config.ts'),cacheDir:'/private/tmp/back-feedback-embedded-cache',logLevel:'error',clearScreen:false,
 plugins:[{name:'qa-embedded',resolveId(id){if(id==='virtual:qa-embedded')return '\0virtual:qa-embedded';},load(id){if(id==='\0virtual:qa-embedded')return entry;},configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url==='/__qa/embedded'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="zh-CN"><body><div id="app"></div><script type="module" src="/@id/virtual:qa-embedded"></script></body></html>');}else next();});}}],server:{host:'127.0.0.1',port:8906,strictPort:true,open:false}});
const result={steps:[],requests:[],errors:[],writes:[]};let browser,page,mode='empty';const check=(v,m)=>{if(!v)throw new Error(m);};
try{
 await server.listen();browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const context=await browser.newContext({viewport:{width:900,height:800}});
 await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(!url.pathname.startsWith('/api/'))return route.continue();
  if(req.method()!=='GET'){result.writes.push({path:url.pathname,method:req.method()});return route.abort();}
  const path=url.pathname.slice(4);let data=[];
  if(cases.some(x=>x[4]===path)){
   result.requests.push({path,params:Object.fromEntries(url.searchParams)});
   if(mode!=='empty')return route.fulfill({status:mode==='forbidden'?403:500,contentType:'application/json',body:JSON.stringify({code:1,msg:'受控嵌入列表失败'})});
   data={list:[],total:0};
  }
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:0,msg:'success',data})});});
 page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));await page.goto(origin+'/__qa/embedded',{waitUntil:'networkidle',timeout:90000});await page.waitForFunction(()=>typeof window.openCase==='function');
 for(let i=0;i<cases.length;i++){
  mode='empty';await page.evaluate(i=>window.openCase(i),i);const load=page.locator('.list-load-state');await load.getByText('暂无数据',{exact:true}).waitFor();const original=result.requests.at(-1);
  check(await load.getByText('没有匹配的结果',{exact:true}).count()===0,'固定上下文被误判为筛选');result.steps.push({name:cases[i][1],state:'empty',request:original});
  mode='error';await load.getByRole('button',{name:'刷新列表',exact:true}).click();await load.getByText('列表加载失败',{exact:true}).waitFor();result.steps.push({name:cases[i][1],state:'error'});
  mode='empty';await load.getByRole('button',{name:'重试',exact:true}).click();await load.getByText('暂无数据',{exact:true}).waitFor();check(JSON.stringify(result.requests.at(-1))===JSON.stringify(original),'重试改变字典或知识点上下文');result.steps.push({name:cases[i][1],state:'retry-keeps-context'});
  mode='forbidden';await load.getByRole('button',{name:'刷新列表',exact:true}).click();await load.getByText('暂无访问权限',{exact:true}).waitFor();check(await load.getAttribute('role')==='alert','错误状态缺告警语义');await load.screenshot({path:join(dir,'embedded-'+i+'.png')});result.steps.push({name:cases[i][1],state:'forbidden'});
 }
 check(!result.errors.length&&!result.writes.length,'页面错误或写入');
}catch(e){result.failure=String(e);process.exitCode=1;if(page)await page.screenshot({path:join(dir,'embedded-failure.png')}).catch(()=>{});}
finally{writeFileSync(join(dir,'embedded-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({steps:result.steps.length,requests:result.requests.length,errors:result.errors,writes:result.writes,failure:result.failure}));if(browser)await browser.close();await server.close();}
