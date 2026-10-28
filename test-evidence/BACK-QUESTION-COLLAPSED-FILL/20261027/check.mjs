import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = '/Users/yang/Desktop/Projects/emab/back';
const dir = dirname(fileURLToPath(import.meta.url));
const origin = 'http://127.0.0.1:8893';
process.chdir(root);
mkdirSync(dir, { recursive: true });
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'),
  cacheDir: '/private/tmp/back-question-collapsed-fill-cache', logLevel: 'error', clearScreen: false,
  server: { host: '127.0.0.1', port: 8893, strictPort: true, open: false } });
const baseline = process.argv.includes('--baseline');
const result = { baseline, steps: [], requests: [], errors: [], writes: [] };
const check = (value, message) => { if (!value) throw new Error(message); };
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: 'study-back:token', value: 'fixture-only', url: origin }]);
  const dict = {
    question_type: [{ label: '问题求解', value: '1' }],
    question_difficulty: [{ label: '基础', value: '0' }],
    question_classify: [{ label: '模块', value: 'module' }],
    publish_status: [{ label: '已发布', value: 'publish' }],
  };
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    if (request.method() !== 'GET') { result.writes.push({ path, method: request.method() }); return route.abort(); }
    let data = [];
    if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '筛选验证用户', username: 'fixture', permissions: ['question_add', 'question_import', 'question_del'], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = [{ path: '/course/question', name: 'fixture.question', meta: { title: '题目管理', isKeepAlive: false } }];
    else if (path.startsWith('/sys_dict_item/label/')) data = dict[path.split('/').at(-1)] || [];
    else if (path === '/question/chapter_names') data = ['测试章A', '测试章B'];
    else if (path === '/question/node_names') data = ['测试节A', '测试节B'];
    else if (path === '/question/page') {
      result.requests.push(Object.fromEntries(url.searchParams));
      data = { list: [{ questionId: 'fixture', source: '筛选验证来源', chapterName: '测试章A', nodeName: '测试节A', questionClassifyDesc: '模块', questionTypeDesc: '问题求解', questionDifficultyDesc: '基础', publishStatus: 'publish', publishStatusDesc: '已发布' }], total: 1 };
    } else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/course/question', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.question-table .el-table__row').waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');
  const filter = page.locator('.question-filter');
  const advanced = page.locator('#question-advanced-filters');
  const toggle = filter.getByRole('button', { name: /更多筛选|收起筛选/ });
  const labels = () => filter.locator('.el-form-item__label:visible').allTextContents();
  const select = async (label, option) => {
    await filter.locator('.el-form-item').filter({ has: page.locator('label').filter({ hasText: new RegExp('^' + label + '$') }) }).locator('.el-select').click();
    await page.locator('.el-select-dropdown:visible').getByText(option, { exact: true }).click();
  };
  const query = async (action, expected) => {
    const count = result.requests.length;
    await action();
    await page.waitForFunction(() => !document.querySelector('.question-table .el-loading-mask'));
    await page.waitForLoadState('networkidle');
    check(result.requests.length === count + 1, '查询次数不正确: ' + JSON.stringify(result.requests));
    check(JSON.stringify(result.requests.at(-1)) === JSON.stringify(expected) ||
      Object.keys(result.requests.at(-1)).length === Object.keys(expected).length && Object.entries(expected).every(([key, value]) => result.requests.at(-1)[key] === value), '请求参数不正确: ' + JSON.stringify(result.requests.at(-1)));
  };
  check(JSON.stringify(await labels()) === JSON.stringify(['题目内容', '所属章', '发布状态']), '默认常用筛选不正确');
  check(!(await advanced.isVisible()) && await toggle.getAttribute('aria-expanded') === 'false', '更多筛选应默认收起');
  const collapsedHeight = (await filter.boundingBox()).height;
  await page.screenshot({ path: join(dir, 'collapsed-1440.png') });
  result.steps.push({ name: 'default-common-filters', labels: await labels(), collapsedHeight });
  let count = result.requests.length;
  await toggle.click();
  check(await advanced.isVisible() && (await labels()).length === 9, '展开后应显示9项');
  check(result.requests.length === count, '展开不应查询');
  const expandedHeight = (await filter.boundingBox()).height;
  check(expandedHeight > collapsedHeight, '默认折叠没有节省高度');
  result.steps.push({ name: 'expand-only', labels: await labels(), expandedHeight });
  await filter.getByPlaceholder('请输入题目内容').fill('测试题干');
  await select('所属章', '测试章A');
  await select('发布状态', '已发布');
  await filter.getByPlaceholder('请输入来源或引用文件').fill('测试来源');
  await select('所属节', '测试节A');
  await select('题目分类', '模块');
  await select('题目类型', '问题求解');
  await select('题目难度', '基础');
  await filter.getByPlaceholder('请输入题目解析').fill('解析关键词');
  check((await toggle.innerText()).includes('6'), '已填更多条件计数应为6，含值0的选项');
  await page.screenshot({ path: join(dir, 'expanded-filled-1440.png') });
  await toggle.click();
  check(!(await advanced.isVisible()) && (await toggle.innerText()).includes('6'), '收起后应保留6项计数');
  check(result.requests.length === count, '填写或收起不应查询');
  result.steps.push({ name: 'collapse-retains-six-fields' });
  const all = { questionContent: '测试题干', chapterName: '测试章A', publishStatus: 'publish', source: '测试来源', nodeName: '测试节A', questionClassify: 'module', questionType: '1', questionDifficulty: '0', questionAnalysis: '解析关键词', current: '1', size: '10' };
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), all);
  result.steps.push({ name: 'collapsed-query-keeps-all-nine-parameters' });
  count = result.requests.length;
  await toggle.press('Enter');
  check(await advanced.isVisible(), '键盘应能展开');
  await toggle.press('Enter');
  check(!(await advanced.isVisible()) && result.requests.length === count, '键盘折叠不应触发查询');
  await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
  check(!(await filter.isVisible()), '隐藏搜索失败');
  await page.getByRole('button', { name: '显示搜索', exact: true }).click();
  check((await toggle.innerText()).includes('6') && !(await advanced.isVisible()), '重新显示应保留条件和折叠状态');
  result.steps.push({ name: 'keyboard-and-toolbar-preserve-state' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  check(!(await toggle.innerText()).includes('6') && !(await advanced.isVisible()), '重置应清空计数并保留折叠状态');
  await toggle.click();
  check(await filter.getByPlaceholder('请输入来源或引用文件').inputValue() === '' && await filter.getByPlaceholder('请输入题目解析').inputValue() === '' && await filter.getByPlaceholder('请输入题目内容').inputValue() === '', '重置没有清空文本');
  const resetSelects = await filter.locator('.el-select').allTextContents();
  check(resetSelects.every(text => text.trim().startsWith('请选择')), '重置没有清空下拉: ' + JSON.stringify(resetSelects));
  result.steps.push({ name: 'reset-clears-hidden-and-visible-fields' });
  await filter.getByPlaceholder('请输入题目解析').fill('回车查询');
  await query(() => filter.getByPlaceholder('请输入题目解析').press('Enter'), { questionAnalysis: '回车查询', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  await toggle.click();
  await filter.getByPlaceholder('请输入题目内容').fill('常用回车');
  await query(() => filter.getByPlaceholder('请输入题目内容').press('Enter'), { questionContent: '常用回车', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  result.steps.push({ name: 'enter-query-in-common-and-advanced-fields' });
  for (const width of [2048, 1440, 1280, 700, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(500);
    for (const expanded of [false, true]) {
      if ((await toggle.getAttribute('aria-expanded') === 'true') !== expanded) await toggle.click();
      const buttons = page.locator('.question-query-buttons button');
      await buttons.last().scrollIntoViewIfNeeded();
      const bounds = await filter.boundingBox();
      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        check(box.x >= bounds.x && box.x + box.width <= bounds.x + bounds.width + 1, '窄屏按钮超出筛选区');
      }
      check((await labels()).length === (expanded ? 9 : 3), '响应式筛选可见数不正确');
      const grid = await filter.evaluate(el => {
        const form = el.querySelector('.question-filter-fields') || el.querySelector('.question-filter-form');
        const style = getComputedStyle(form);
        const columns = style.gridTemplateColumns.split(' ').filter(value => parseFloat(value) > 0).length;
        const items = [...el.querySelectorAll('.el-form-item')].filter(item => item.getBoundingClientRect().height > 0).map(item => {
          const box = item.getBoundingClientRect();
          return { label: item.querySelector('label').textContent, x: box.x, y: box.y, width: box.width, right: box.right };
        });
        const rows = [];
        for (const item of items) {
          let row = rows.find(row => Math.abs(row.y - item.y) < 1);
          if (!row) { row = { y: item.y, items: [] }; rows.push(row); }
          row.items.push(item);
        }
        return { columns, template: style.gridTemplateColumns, right: form.getBoundingClientRect().right, rows, widths: items.map(item => item.width) };
      });
      result.steps.push({ name: 'responsive-unified-grid', width, expanded, height: bounds.height, grid });
      await page.locator('.question-page-header').scrollIntoViewIfNeeded();
      if (width === 2048 || width === 1440) await page.screenshot({ path: join(dir, (baseline ? 'baseline-' : '') + (expanded ? 'expanded-' : 'collapsed-') + width + '.png') });
      check(Math.max(...grid.widths) - Math.min(...grid.widths) < 1, '同一宽度下控件列宽不一致: ' + JSON.stringify(grid));
      check(grid.rows.slice(0, -1).every(row => row.items.length === grid.columns), '非末行未排满统一列数: ' + JSON.stringify(grid));
      check(grid.rows.at(-1).items.length <= grid.columns, '末行超过列数');
      check(Math.abs(grid.rows[0].items.at(-1).right - grid.right) < 1, '首行筛选项未填满可用宽度: ' + JSON.stringify(grid));
      if (!expanded) check(grid.columns <= 3, '收起后仍保留空列');
      if (width === 360) await page.screenshot({ path: join(dir, (expanded ? 'expanded' : 'collapsed') + '-360.png') });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.waitForTimeout(700);
  await page.locator('.question-page-header').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(dir, 'expanded-dark-1440.png') });
  result.steps.push({ name: 'dark-theme' });
  check(result.errors.length === 0 && result.writes.length === 0, '存在脚本错误或业务写入');
} catch (error) { result.failure = String(error); process.exitCode = 1; }
finally {
  writeFileSync(join(dir, baseline ? 'baseline.json' : 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ steps: result.steps.length, requests: result.requests.length, errors: result.errors, writes: result.writes, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
