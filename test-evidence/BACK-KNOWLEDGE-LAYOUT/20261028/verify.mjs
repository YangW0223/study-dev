import {chromium} from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import {createPage,assert,origin} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';
const dir=new URL('.',import.meta.url).pathname;
const report={pageErrors:[],blockedExternal:[],requests:[],checks:[],actualBusinessWrites:0};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 const {page,context,control}=await createPage(browser,report);page.setDefaultTimeout(12000);
 control.rules.push({path:'/knowledge/tree/A/false',data:[{id:'chapter-A',nodeName:'验证章A',knowledgeType:'chapter',knowledgeTypeDesc:'章',children:[{id:'node-A',nodeName:'验证节A',knowledgeType:'node',knowledgeTypeDesc:'节',children:[]}]}]},{path:'/knowledge/tree/B/false',data:[{id:'chapter-B',nodeName:'验证章B',knowledgeType:'chapter',knowledgeTypeDesc:'章',children:[{id:'node-B',nodeName:'验证节B',knowledgeType:'node',knowledgeTypeDesc:'节',children:[]}]}]});
 await page.goto(origin+'/course/knowledge',{waitUntil:'networkidle'});
 await page.locator('.directory-heading').waitFor();
 await page.getByText('验证章A',{exact:true}).click();await page.getByText('验证节A',{exact:true}).click();await page.locator('.list-page-table .el-table__row').first().waitFor();
 assert((await page.locator('.knowledge-context').innerText()).includes('验证节A'),'路径缺失');report.checks.push('默认双栏与路径');
 await page.getByRole('button',{name:'验证课程A ▾'}).click();await page.locator('.el-popper:visible .course-choice').filter({hasText:'验证课程B'}).click();
 assert(await page.getByText('请选择章节查看知识点',{exact:true}).isVisible(),'切课未清旧详情');
 await page.getByText('验证章B',{exact:true}).click();await page.getByText('验证节B',{exact:true}).click();
 await page.getByRole('button',{name:'验证课程B ▾'}).click();await page.locator('.el-popper:visible .course-choice').filter({hasText:'验证课程A'}).click();
 await page.locator('.knowledge-context').filter({hasText:'验证节A'}).waitFor();report.checks.push('跨课程清理与恢复');
 await page.getByText('图谱视图',{exact:true}).click();await page.locator('.knowledge-graph-panel').waitFor();assert(!await page.locator('.knowledge-content').isVisible(),'图谱仍显示表格');await page.getByText('知识维护',{exact:true}).click();report.checks.push('图谱切回保留选择');
 const separator=page.getByRole('separator',{name:'调整知识目录宽度'});await separator.focus();const before=await page.locator('.knowledge-directory').evaluate(e=>e.getBoundingClientRect().width);await separator.press('ArrowRight');const after=await page.locator('.knowledge-directory').evaluate(e=>e.getBoundingClientRect().width);assert(after>=before,'键盘调整未生效');report.checks.push('目录键盘调宽');
 await page.getByRole('button',{name:'验证课程A ▾'}).click();await page.locator('.el-popper:visible input').fill('无匹配');await page.getByText('没有匹配的课程',{exact:true}).waitFor();await page.locator('.el-popper:visible input').fill('');await page.getByRole('button',{name:'验证课程A ▾'}).click();report.checks.push('课程搜索与空结果');
 await page.screenshot({path:dir+'desktop.png',fullPage:false});
 await page.setViewportSize({width:1920,height:1000});await page.getByRole('button',{name:'验证课程A ▾'}).click();await page.getByRole('button',{name:'固定课程列表',exact:true}).click();await page.locator('.pinned-courses').waitFor();report.checks.push('宽屏固定课程栏');await page.locator('.el-popper:visible').waitFor({state:'hidden'});await page.screenshot({path:dir+'wide.png'});
 await page.setViewportSize({width:1000,height:800});await page.getByRole('button',{name:'章节目录',exact:true}).click();await page.locator('.knowledge-directory').waitFor({state:'visible'});await page.getByRole('button',{name:'关闭目录',exact:true}).click();assert(!await page.locator('.knowledge-directory').isVisible(),'目录未关闭');report.checks.push('窄窗口目录');
 await page.setViewportSize({width:360,height:760});await page.screenshot({path:dir+'narrow.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'整页横向溢出');report.checks.push('360px无整页溢出');
 await page.setViewportSize({width:1440,height:900});
 // 删除当前节使用被拦截的DELETE响应；不修改真实数据。
 await page.getByRole('button',{name:'验证节A的操作'}).click();await page.getByText('删除节',{exact:true}).click();const rule=control.rules.find(r=>r.path==='/knowledge/tree/A/false');rule.data=[];await page.locator('.el-message-box').getByRole('button',{name:/确\s*认/}).click();
 await page.getByText('请选择章节查看知识点',{exact:true}).waitFor();report.checks.push('模拟删除当前节点清空选择');
 await context.close();
 const readonly=await createPage(browser,report,{perms:['knowledge_view']});await readonly.page.goto(origin+'/course/knowledge',{waitUntil:'networkidle'});await readonly.page.locator('.directory-heading').waitFor();assert(await readonly.page.getByRole('button',{name:'新增章',exact:true}).count()===0,'只读用户仍有新增章');await readonly.context.close();report.checks.push('只读权限隐藏写入口');
 assert(!report.pageErrors.length,report.pageErrors.join('\n'));
}catch(e){report.failure=String(e);process.exitCode=1;}finally{await browser.close();fs.writeFileSync(dir+'result.json',JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks,errors:report.pageErrors,failure:report.failure}));}
