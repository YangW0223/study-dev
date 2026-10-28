import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const root = '/Users/yang/Desktop/Projects/emab/back';
const dir = dirname(fileURLToPath(import.meta.url));
const baseline = process.argv.includes('--baseline');
process.chdir(root);
mkdirSync(dir, { recursive: true });
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'),
  cacheDir: '/private/tmp/back-theme-components-vite-cache', clearScreen: false, logLevel: 'error',
  server: { host: '127.0.0.1', port: 8893, strictPort: true, open: false } });
const result = { baseline, steps: [], errors: [], writes: [] };
let browser;
const check = (value, message) => { if (!value) throw new Error(message); };
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: 'study-back:token', value: 'fixture-only', url: 'http://127.0.0.1:8893' }]);
  const menu = [['/admin/user', '用户管理'], ['/student', '学员管理'], ['/course/question', '题目管理'], ['/course/content', '内容管理']];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:8893') return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    if (request.method() !== 'GET') { result.writes.push({ path, method: request.method() }); return route.abort(); }
    let data = [];
    if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '主题验证用户', username: 'fixture', permissions: ['sys_user_add', 'sys_user_import', 'question_add', 'question_del', 'content_add', 'content_del'], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = menu.map(([path, title], i) => ({ path, name: `fixture.${i}`, meta: { title, isKeepAlive: false } }));
    else if (path === '/sys_role/select') data = [{ roleId: 'fixture-role', roleName: '测试角色' }];
    else if (path.startsWith('/sys_dict_item/label/')) data = [{ label: '测试选项', value: 'fixture-option' }];
    else if (path.endsWith('/page')) data = { list: [{ userId: 'fixture', username: 'fixture', name: '主题验证用户', roles: [], genderDesc: '测试', userStatus: 'enabled', studentId: 'fixture', studentName: '测试学员', mobile: '测试手机号', questionId: 'fixture', source: '测试来源', questionClassifyDesc: '模块', questionTypeDesc: '单选', chapterName: '测试章', nodeName: '测试节', publishStatus: 'publish', publishStatusDesc: '已发布', contentId: 'fixture', title: '测试内容', content: '用于主题检查', displayEnds: [], contentTypeDesc: '文章' }], total: 1 };
    else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  for (const path of ['/home', ...menu.map(([path]) => path)]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:8893' + path, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.locator(path === '/home' ? '.home-page .el-card' : '.el-table__body-wrapper .el-table__row').first().waitFor({ timeout: 30000 });
    await page.waitForLoadState('networkidle');
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
      await page.waitForTimeout(700);
      for (const width of [1440, 1280, 700]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(250);
        const state = await page.evaluate(() => {
          const style = selector => { const el = document.querySelector(selector); if (!el) return null; const s = getComputedStyle(el); return { radius: s.borderRadius, padding: s.padding, color: s.color, bg: s.backgroundColor, fontSize: s.fontSize, border: s.borderColor }; };
          const table = document.querySelector('.el-table');
          let expectedTableColor = null;
          if (table) { const probe = document.createElement('span'); probe.style.color = 'var(--el-table-text-color)'; table.append(probe); expectedTableColor = getComputedStyle(probe).color; probe.remove(); }
          return { panel: style('.layout-padding-view'), main: style('.layout-main'), title: style('.list-page-header,.question-page-header h1'), filter: style('.list-filter,.question-filter'), table: style('.el-table'), cell: style('.el-table__body-wrapper .el-table__row .cell'), expectedTableColor, card: style('.home-page .el-card') };
        });
        check(state.panel.radius === '12px', path + ': 面板圆角');
        check(state.panel.padding === (width >= 1440 ? '20px' : width >= 768 ? '16px' : '12px'), path + ': 面板内边距');
        check(state.panel.bg === (theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(25, 25, 25)'), path + ': 面板背景');
        if (state.title) check(state.title.fontSize === '20px', path + ': 标题字号');
        if (state.filter) { check(state.filter.radius === '10px', path + ': 筛选圆角'); check(state.filter.bg === state.main.bg, path + ': 筛选底色'); }
        if (state.table) {
          result.steps.push({ path, width, theme, ...state });
          check(state.cell.color === state.expectedTableColor, path + ': 正文未采用表格主题文字色 ' + JSON.stringify(state));
        } else {
          check(state.card.radius === '12px' && state.card.bg === state.panel.bg, '首页卡片主题 ' + JSON.stringify(state.card));
          result.steps.push({ path, width, theme, ...state });
        }
        if (width === 1440) await page.screenshot({ path: join(dir, path.slice(1).replaceAll('/', '_') + '-' + theme + '.png') });
      }
    }
    if (baseline) continue;
    if (path === '/course/question' || path === '/course/content') {
      check(await page.locator('.question-toolbar-buttons .el-button--danger,.list-toolbar-buttons .el-button--danger').isDisabled(), '未选中记录的删除应禁用');
      result.steps.push({ name: 'batch-delete-disabled', path });
    }
  }
  if (!baseline) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:8893/admin/user', { waitUntil: 'domcontentloaded' });
    await page.locator('.system-user-dialog-container').waitFor({ state: 'attached', timeout: 30000 });
    await page.waitForLoadState('networkidle');
    await page.locator('.list-toolbar-buttons .el-button--primary:not(.is-plain)').click();
    const dialog = page.locator('.el-dialog:visible');
    await dialog.waitFor();
    const role = dialog.locator('.el-form-item').filter({ has: page.locator('label', { hasText: '角色' }) }).locator('.el-select');
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
      await page.waitForTimeout(700);
      await role.click();
      const dropdown = page.locator('.el-select-dropdown:visible');
      const option = dropdown.getByText('测试角色', { exact: true });
      await option.waitFor();
      if (!(await option.locator('..').getAttribute('class')).includes('is-selected')) await option.click();
      // Multiple select remains open; inspect real selected/hover colors and cancel without saving.
      await option.hover();
      const state = await dropdown.evaluate(el => { const s = getComputedStyle(el.closest('.el-popper')); const item = el.querySelector('.el-select-dropdown__item'); const i = getComputedStyle(item); return { bg: s.backgroundColor, color: i.color, selected: item.classList.contains('is-selected'), hoverBg: i.backgroundColor }; });
      check(state.selected, '角色下拉未选中');
      check(state.bg === (theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(25, 25, 25)'), '下拉主题底色 ' + JSON.stringify(state));
      await page.keyboard.press('Escape');
      const bg = await dialog.evaluate(el => getComputedStyle(el).backgroundColor);
      check(bg === (theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(25, 25, 25)'), '表单主题底色');
      result.steps.push({ name: 'form-select-theme', theme, bg, dropdown: state });
      await page.screenshot({ path: join(dir, 'user-form-' + theme + '.png') });
    }
    await dialog.locator('.dialog-footer .el-button').first().click();
    await dialog.waitFor({ state: 'hidden' });
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); document.documentElement.style.setProperty('--el-color-primary', '#7c3aed'); });
    await page.waitForTimeout(700);
    const primary = await page.locator('.list-query-buttons .el-button--primary').evaluate(el => getComputedStyle(el).backgroundColor);
    check(primary === 'rgb(124, 58, 237)', '自定义主色未生效');
    result.steps.push({ name: 'custom-primary', color: primary });
    await page.locator('.el-table').evaluate(el => el.style.setProperty('--el-table-text-color', '#245b45'));
    await page.waitForTimeout(500);
    const color = await page.locator('.el-table__body-wrapper .el-table__row .cell').first().evaluate(el => getComputedStyle(el).color);
    check(color === 'rgb(36, 91, 69)', '表格自定义文字色未生效');
    result.steps.push({ name: 'custom-table-text', color });
  }
  check(result.errors.length === 0, '浏览器脚本错误: ' + result.errors.join('; '));
  check(result.writes.length === 0, '存在意外业务写入');
} catch (error) { result.failure = String(error); process.exitCode = 1; }
finally {
  writeFileSync(join(dir, baseline ? 'baseline.json' : 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ baseline, steps: result.steps.length, errors: result.errors, writes: result.writes, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
