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
  cacheDir: '/private/tmp/back-question-unified-row-cache', logLevel: 'error', clearScreen: false,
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
  const order = ['题目内容', '所属章', '发布状态', '来源或引用文件', '所属节', '题目分类', '题目类型', '题目难度', '题目解析'];
  const gridInfo = () => filter.evaluate(el => {
    const fields = el.querySelector('.question-filter-fields');
    const columns = getComputedStyle(fields).gridTemplateColumns.split(' ').filter(value => parseFloat(value) > 0).length;
    const items = [...fields.querySelectorAll('.el-form-item')].filter(item => item.getBoundingClientRect().height > 0).map(item => {
      const b = item.getBoundingClientRect();
      return { label: item.querySelector('label').textContent, x: b.x, y: b.y, right: b.right, width: b.width };
    });
    const rows = [];
    for (const item of items) {
      let row = rows.find(row => Math.abs(row.y - item.y) < 1);
      if (!row) { row = { y: item.y, items: [] }; rows.push(row); }
      row.items.push(item);
    }
    return { columns, right: fields.getBoundingClientRect().right, widths: items.map(item => item.width), rows };
  });
  const resize = async width => { await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(500); };
  const expectCollapsed = async columns => {
    check(await toggle.getAttribute('aria-expanded') === 'false', '应为收起状态');
    check(JSON.stringify(await labels()) === JSON.stringify(order.slice(0, columns)), '收起应只展示完整首行: ' + JSON.stringify(await labels()));
  };
  await expectCollapsed(4);
  await page.screenshot({ path: join(dir, 'default-1440.png') });
  result.steps.push({ name: 'default-one-row', labels: await labels() });
  let count = result.requests.length;
  await toggle.click();
  check(JSON.stringify(await labels()) === JSON.stringify(order), '展开应显示全部九项');
  check(result.requests.length === count, '展开不应查询');
  result.steps.push({ name: 'expand-all-fields' });
  await filter.getByPlaceholder('请输入题目内容').fill('测试题干');
  await select('所属章', '测试章A');
  await select('发布状态', '已发布');
  await filter.getByPlaceholder('请输入来源或引用文件').fill('测试来源');
  await select('所属节', '测试节A');
  await select('题目分类', '模块');
  await select('题目类型', '问题求解');
  await select('题目难度', '基础');
  await filter.getByPlaceholder('请输入题目解析').fill('解析关键词');
  check((await toggle.innerText()).includes('5'), '1440px应提示五项已填隐藏条件，含值0');
  await toggle.click();
  await expectCollapsed(4);
  check((await toggle.innerText()).includes('5') && result.requests.length === count, '收起应保留五项提示且不查询');
  result.steps.push({ name: 'collapse-keeps-input-and-hidden-count' });
  const all = { questionContent: '测试题干', chapterName: '测试章A', publishStatus: 'publish', source: '测试来源', nodeName: '测试节A', questionClassify: 'module', questionType: '1', questionDifficulty: '0', questionAnalysis: '解析关键词', current: '1', size: '10' };
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), all);
  result.steps.push({ name: 'collapsed-query-all-nine-parameters' });
  count = result.requests.length;
  for (const [width, columns, hidden] of [[700, 2, 7], [2048, 6, 3], [1440, 4, 5]]) {
    await resize(width);
    await expectCollapsed(columns);
    check((await toggle.innerText()).includes(String(hidden)), '隐藏条件提示没有随窗口变化');
    check(result.requests.length === count, '窗口变化不应查询');
    result.steps.push({ name: 'resize-hidden-count', width, columns, hidden });
  }
  await toggle.press('Enter');
  check((await labels()).length === 9, 'Enter应展开');
  await toggle.press('Enter');
  await expectCollapsed(4);
  await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
  check(!(await filter.isVisible()), '隐藏搜索失败');
  await page.getByRole('button', { name: '显示搜索', exact: true }).click();
  await expectCollapsed(4);
  check((await toggle.innerText()).includes('5') && result.requests.length === count, '键盘和搜索显隐应保留输入且不查询');
  result.steps.push({ name: 'keyboard-and-search-toggle' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  check(!(await toggle.innerText()).includes('（'), '重置应清空隐藏条件数量');
  await toggle.click();
  check(await filter.getByPlaceholder('请输入来源或引用文件').inputValue() === '' && await filter.getByPlaceholder('请输入题目解析').inputValue() === '' && await filter.getByPlaceholder('请输入题目内容').inputValue() === '', '重置未清空文本');
  check((await filter.locator('.el-select').allTextContents()).every(text => text.trim().startsWith('请选择')), '重置未清空下拉');
  result.steps.push({ name: 'reset-clears-all-hidden-fields' });
  await filter.getByPlaceholder('请输入题目解析').fill('回车查询');
  await query(() => filter.getByPlaceholder('请输入题目解析').press('Enter'), { questionAnalysis: '回车查询', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  await toggle.click();
  await filter.getByPlaceholder('请输入题目内容').fill('首行回车');
  await query(() => filter.getByPlaceholder('请输入题目内容').press('Enter'), { questionContent: '首行回车', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  result.steps.push({ name: 'enter-query-first-and-hidden-rows' });
  count = result.requests.length;
  for (const [width, columns] of [[2048, 6], [1440, 4], [1280, 3], [700, 2], [360, 1], [3000, 9]]) {
    await resize(width);
    const states = columns < 9 ? [false, true] : [false];
    let collapsedWidth;
    for (const expanded of states) {
      if (columns < 9 && (await toggle.getAttribute('aria-expanded') === 'true') !== expanded) await toggle.click();
      if (columns === 9) check(await toggle.count() === 0, '全部字段可放一行时应隐藏展开入口');
      const state = await gridInfo();
      check(state.columns === columns, '列数与可用宽度不符: ' + JSON.stringify(state));
      check(JSON.stringify(await labels()) === JSON.stringify(expanded ? order : order.slice(0, columns)), '可见字段顺序不正确: ' + JSON.stringify({ width, expanded, labels: await labels(), state }));
      check(Math.max(...state.widths) - Math.min(...state.widths) < 1, '控件宽度不一致');
      check(Math.abs(state.rows[0].items.at(-1).right - state.right) < 1, '首行存在空列');
      check(state.rows.slice(0, -1).every(row => row.items.length === columns), '非末行未排满');
      if (!expanded) { check(state.rows.length === 1, '收起应恰好一行'); collapsedWidth = state.widths[0]; }
      else check(Math.abs(state.widths[0] - collapsedWidth) < 1, '展开收起列宽不一致');
      for (const button of await page.locator('.question-query-buttons button').all()) {
        await button.scrollIntoViewIfNeeded();
        const b = await button.boundingBox(), area = await filter.boundingBox();
        check(b.x >= area.x && b.x + b.width <= area.x + area.width + 1, '按钮超出筛选区域');
      }
      check(result.requests.length === count, '折叠或窗口变化发起了查询');
      result.steps.push({ name: 'unified-column-layout', width, expanded, grid: state });
      await page.locator('.question-page-header').scrollIntoViewIfNeeded();
      if ([2048, 1440, 360].includes(width)) await page.screenshot({ path: join(dir, (expanded ? 'expanded-' : 'collapsed-') + width + '.png') });
    }
  }
  await resize(1280);
  if (await toggle.getAttribute('aria-expanded') === 'true') await toggle.click();
  await expectCollapsed(3);
  await page.locator('.layout-nav-bars-breadcrumb-icon').click();
  await page.waitForTimeout(600);
  await expectCollapsed(4);
  await page.locator('.layout-nav-bars-breadcrumb-icon').click();
  await page.waitForTimeout(600);
  await expectCollapsed(3);
  result.steps.push({ name: 'sidebar-width-recalculates-columns' });
  await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
  await resize(2048);
  await page.getByRole('button', { name: '显示搜索', exact: true }).click();
  await page.waitForTimeout(300);
  await expectCollapsed(6);
  check(result.requests.length === count, '侧栏或搜索显隐导致了查询');
  result.steps.push({ name: 'resize-while-search-hidden' });
  await resize(1440);
  await toggle.click();
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(dir, 'expanded-dark-1440.png') });
  result.steps.push({ name: 'dark-theme' });
  check(result.errors.length === 0 && result.writes.length === 0, '存在脚本错误或业务写入');
} catch (error) { result.failure = String(error); process.exitCode = 1; }
finally {
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ steps: result.steps.length, requests: result.requests.length, errors: result.errors, writes: result.writes, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
