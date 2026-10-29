import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { dataFor, permissions } from '../../BACK-FORM-OPTION-DEPENDENCIES/20261029/base.mjs';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dir = path.dirname(fileURLToPath(import.meta.url));
const origin = 'http://127.0.0.1:8913';
const report = { mode: 'immutable-production-build-with-fixture-api', checks: [], pageErrors: [], actualBusinessWrites: 0 };
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  for (const width of [1440,390]) for (const theme of ['light','dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.addCookies([{ name:'study-back:token', value:'fixture-only', url:origin }]);
    await context.route('**/*', async route => {
      const req = route.request(), u = new URL(req.url());
      if (u.origin !== origin) return route.abort();
      if (!u.pathname.startsWith('/api/')) return route.continue();
      assert(req.method() === 'GET', 'Unexpected write blocked');
      const p = u.pathname.slice(4);
      const data = ['/specialty_question/names','/real_question/years','/question/chapter_names','/question/node_names'].includes(p) ? [] : p === '/sys_user/current_info' ? { ...dataFor(p,u), permissions } : dataFor(p,u);
      return route.fulfill({ contentType:'application/json', body:JSON.stringify({code:0,data}) });
    });
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    page.on('pageerror', e => report.pageErrors.push(e.message));
    await page.goto(origin + '/admin/menu', { waitUntil:'networkidle' });
    await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
    await page.locator('.list-toolbar').getByRole('button',{ name:/^新\s*增$/ }).click();
    const dialog = page.locator('.el-dialog:visible');
    for (const type of ['按钮','菜单','目录']) {
      await dialog.getByText(type, {exact:true}).click();
      for (const [label, shown] of [['权限标识',type==='按钮'],['菜单路径',type!=='按钮'],['菜单图标',type==='目录'],['是否隐藏',type!=='按钮'],['是否内嵌',type!=='按钮'],['是否缓存',type!=='按钮']]) {
        await dialog.getByText(label,{exact:true}).waitFor({ state: shown?'visible':'hidden' });
      }
      await page.waitForTimeout(100);
      const geometry = await dialog.evaluate(el => {
        const r=el.getBoundingClientRect();
        return { x:r.x,y:r.y,width:r.width,height:r.height,display:getComputedStyle(el.querySelector('.el-form-item')).display, hiddenItems:[...el.querySelectorAll('.el-form-item')].filter(x=>x.style.display==='none').map(x=>({display:getComputedStyle(x).display,height:x.getBoundingClientRect().height})) };
      });
      assert(geometry.display === 'flex', 'Visible field layout changed');
      assert(geometry.hiddenItems.every(x=>x.display==='none' && x.height===0), 'Hidden field occupies layout');
      assert(geometry.x>=0 && geometry.x+geometry.width<=width+1, 'Dialog outside viewport');
      report.checks.push({ id:`menu-${type}-${width}-${theme}`, status:'passed', geometry });
    }
    await dialog.getByRole('button',{name:/^取\s*消$/}).click();
    await page.goto(origin+'/course/question',{waitUntil:'networkidle'});
    await page.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),theme);
    await page.getByRole('button',{name:/^新\s*增$/}).click();
    const drawer=page.locator('.question-form-drawer:visible'); await drawer.waitFor(); await page.waitForTimeout(350);
    assert(await drawer.getByText('部分候选项加载失败', {exact:true}).count() === 0, 'Candidate fixture shape is invalid');
    const layout=await drawer.evaluate(el=>{
      const item=el.querySelector('.el-form-item'),r=item.getBoundingClientRect(),s=getComputedStyle(item),foot=el.querySelector('.el-drawer__footer').getBoundingClientRect();
      return{display:s.display,direction:s.flexDirection,width:r.width,footerBottom:foot.bottom};
    });
    assert(layout.display==='flex'&&layout.direction==='column'&&layout.width>0&&layout.footerBottom<=901,'Question drawer layout regression');
    report.checks.push({id:`question-layout-${width}-${theme}`,status:'passed',layout});
    await drawer.screenshot({path:path.join(dir,`production-question-${width}-${theme}.png`)});
    await context.close();
    if (width === 390) {
      const guest = await browser.newContext({ viewport: { width, height: 900 } });
      const login = await guest.newPage();
      await login.route('**/api/**', route => route.abort());
      await login.goto(origin + '/login', { waitUntil: 'networkidle' });
      await login.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
      await login.getByPlaceholder('请输入用户名').waitFor();
      const fields = await login.locator('.login-content-form .el-form-item').evaluateAll(xs => xs.map(el => { const r=el.getBoundingClientRect(); return {display:getComputedStyle(el).display,left:r.left,right:r.right,height:r.height}; }));
      assert(fields.every(x => x.display === 'flex' && x.left >= 0 && x.right <= 391 && x.height > 0), 'Mobile login layout changed');
      report.checks.push({ id: 'login-layout-390-' + theme, status: 'passed', fields });
      await guest.close();
    }
  }
  assert(report.pageErrors.length===0,'Production runtime errors');
} catch(e) { report.failure=String(e); }
finally {
  await browser.close(); fs.writeFileSync(path.join(dir,'production-visibility.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({checks:report.checks.length,failure:report.failure,pageErrors:report.pageErrors}));
  process.exitCode=report.failure?1:0;
}
