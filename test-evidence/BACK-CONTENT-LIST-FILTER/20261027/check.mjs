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
  cacheDir: '/private/tmp/back-content-list-filter-cache', logLevel: 'error', clearScreen: false,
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
    content_type: [{ label: '文章', value: 'article' }],
    publish_status: [{ label: '已发布', value: 'publish' }],
    display_end: [{ label: '微信', value: 'weapp' }, { label: '后台', value: 'back' }],
  };
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    if (request.method() !== 'GET') { result.writes.push({ path, method: request.method() }); return route.abort(); }
    let data = [];
    if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '筛选验证用户', username: 'fixture', permissions: ['content_add', 'content_del'], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = [{ path: '/course/content', name: 'fixture.content', meta: { title: '内容管理', isKeepAlive: false } }];
    else if (path.startsWith('/sys_dict_item/label/')) data = dict[path.split('/').at(-1)] || [];
    else if (path === '/question/chapter_names') data = ['测试章A', '测试章B'];
    else if (path === '/question/node_names') data = ['测试节A', '测试节B'];
    else if (path === '/content/page') {
      result.requests.push(Object.fromEntries([...new Set(url.searchParams.keys())].map(key => { const values = url.searchParams.getAll(key); return [key, values.length > 1 ? values : values[0]]; })));
      data = { list: [{ contentId: 'fixture', title: '内容筛选测试', content: '受控验证内容', contentTypeDesc: '文章', displayEnds: ['微信'], publishStatus: 'publish', publishStatusDesc: '已发布' }], total: 1 };
    } else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/course/content', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.list-page-table .el-table__row').waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');
  const filter = page.locator('.list-filter');
  const toggle = filter.getByRole('button', { name: /更多筛选|收起筛选/ });
  const labels = () => filter.locator('.el-form-item__label:visible').allTextContents();
  const select = async (label, option) => {
    await filter.locator('.el-form-item').filter({ has: page.locator('label').filter({ hasText: new RegExp('^' + label + '$') }) }).locator('.el-select').click();
    await page.locator('.el-select-dropdown:visible').getByText(option, { exact: true }).click();
  };
  const query = async (action, expected) => {
    const count = result.requests.length;
    await action();
    await page.waitForFunction(() => !document.querySelector('.list-page-table .el-loading-mask'));
    await page.waitForLoadState('networkidle');
    check(result.requests.length === count + 1, '查询次数不正确: ' + JSON.stringify(result.requests));
    check(JSON.stringify(result.requests.at(-1)) === JSON.stringify(expected) ||
      Object.keys(result.requests.at(-1)).length === Object.keys(expected).length && Object.entries(expected).every(([key, value]) => JSON.stringify(result.requests.at(-1)[key]) === JSON.stringify(value)), '请求参数不正确: ' + JSON.stringify(result.requests.at(-1)));
  };
  const order = ['标题', '内容类型', '发布状态', '展示端', '创建时间', '发布时间'];
  const field = label => filter.locator('.el-form-item').filter({ has: page.locator('label').filter({ hasText: new RegExp('^' + label + '$') }) });
  const resize = async width => { await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(500); };
  const setRange = async (label, first, last) => {
    const item = field(label);
    await item.getByPlaceholder('开始时间').click();
    const panel = page.locator('.el-date-range-picker:visible');
    await panel.waitFor();
    const cells = panel.locator('.el-date-range-picker__content.is-left td.available:not(.prev-month):not(.next-month)');
    await cells.getByText(String(first), { exact: true }).click();
    await cells.getByText(String(last), { exact: true }).click();
    await panel.getByRole('button', { name: /^(确定|Confirm|OK)$/ }).click();
    await panel.waitFor({ state: 'hidden' });
    const start = await item.getByPlaceholder('开始时间').inputValue();
    const end = await item.getByPlaceholder('结束时间').inputValue();
    check(/^2026-10-\d\d \d\d:\d\d:\d\d$/.test(start) && start < end, '日期选择未生效: ' + JSON.stringify({ label, start, end }));
    return [start, end];
  };
  const clearRange = async label => {
    const editor = field(label).locator('.el-date-editor');
    await editor.hover();
    await editor.locator('.el-range__close-icon').click();
    check(await field(label).getByPlaceholder('开始时间').inputValue() === '' && await field(label).getByPlaceholder('结束时间').inputValue() === '', '日期未清空');
  };
  check(JSON.stringify(await labels()) === JSON.stringify(order.slice(0, 3)), '默认应展示前三项');
  check(result.requests.length === 1 && result.requests[0].contentType === 'all', '默认全部请求被改变');
  check(!(await toggle.innerText()).includes('（'), '默认全部不应计数');
  await page.screenshot({ path: join(dir, 'collapsed-1440.png') });
  result.steps.push({ name: 'default-three-fields-and-all-filter' });
  let count = result.requests.length;
  await toggle.click();
  check(JSON.stringify(await labels()) === JSON.stringify(order) && result.requests.length === count, '展开应展示六项但不查询');
  await filter.getByPlaceholder('请输入标题').fill('内容筛选测试');
  await select('内容类型', '文章');
  await select('发布状态', '已发布');
  await select('展示端', '微信');
  await page.locator('.el-select-dropdown:visible').getByText('后台', { exact: true }).click();
  await page.keyboard.press('Escape');
  const create = await setRange('创建时间', 1, 2);
  const publish = await setRange('发布时间', 3, 4);
  check((await toggle.innerText()).includes('3'), '多选和两个范围应计三项');
  check(result.requests.length === count, '选择日期不应自动查询');
  await page.screenshot({ path: join(dir, 'expanded-filled-1440.png') });
  await toggle.click();
  const all = { contentType: 'article', title: '内容筛选测试', publishStatus: 'publish', displayEnds: ['weapp', 'back'], createStartTime: create[0], createEndTime: create[1], publishStartTime: publish[0], publishEndTime: publish[1], current: '1', size: '10' };
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), all);
  result.steps.push({ name: 'mouse-date-ranges-and-collapsed-query', create, publish });
  count = result.requests.length;
  await resize(360);
  check((await labels()).length === 1 && (await toggle.innerText()).includes('5'), '窄窗口隐藏条件计数不正确');
  await resize(1440);
  check((await labels()).length === 3 && (await toggle.innerText()).includes('3'), '恢复窗口后的计数不正确');
  check(result.requests.length === count, '缩放不应查询');
  result.steps.push({ name: 'resize-updates-hidden-count' });
  await toggle.press('Enter');
  check((await labels()).length === 6 && result.requests.length === count, '键盘展开不应查询');
  await clearRange('创建时间');
  check((await toggle.innerText()).includes('2'), '清空一个范围应减少一项');
  await toggle.click();
  const noCreate = { ...all }; delete noCreate.createStartTime; delete noCreate.createEndTime;
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), noCreate);
  result.steps.push({ name: 'clear-create-range-omits-both-parameters' });
  await toggle.click();
  await clearRange('发布时间');
  check((await toggle.innerText()).includes('1'), '仅多选条件应计一项');
  await toggle.click();
  const noDates = { ...noCreate }; delete noDates.publishStartTime; delete noDates.publishEndTime;
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), noDates);
  result.steps.push({ name: 'clear-publish-range-omits-both-parameters' });
  await toggle.click();
  await setRange('创建时间', 5, 6);
  await setRange('发布时间', 7, 8);
  await toggle.click();
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { contentType: 'all', current: '1', size: '10' });
  check(await filter.getByPlaceholder('请输入标题').inputValue() === '' && !(await toggle.innerText()).includes('（'), '重置标题或计数失败');
  await toggle.click();
  check((await filter.locator('.el-range-input').allTextContents()).every(text => !text), '日期内容未清空');
  for (const input of await filter.locator('.el-range-input').all()) check(await input.inputValue() === '', '重置未清空日期控件');
  check((await field('展示端').locator('.el-select').innerText()).includes('请选择展示端'), '重置未清空多选');
  check((await field('内容类型').locator('.el-select').innerText()).includes('全部'), '重置未恢复全部');
  await toggle.click();
  result.steps.push({ name: 'collapsed-reset-clears-multiselect-dates-and-parameters' });
  count = result.requests.length;
  await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
  await page.getByRole('button', { name: '显示搜索', exact: true }).click();
  check((await labels()).length === 3 && result.requests.length === count, '搜索显隐改变了收起状态或发起查询');
  await filter.getByPlaceholder('请输入标题').fill('回车测试');
  await query(() => filter.getByPlaceholder('请输入标题').press('Enter'), { contentType: 'all', title: '回车测试', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { contentType: 'all', current: '1', size: '10' });
  result.steps.push({ name: 'search-toggle-and-enter-query' });
  count = result.requests.length;
  for (const [width, columns] of [[2048, 5], [1440, 3], [1280, 2], [700, 1], [360, 1], [2560, 6]]) {
    await resize(width);
    for (const expanded of columns < 6 ? [false, true] : [false]) {
      if (columns < 6 && (await toggle.getAttribute('aria-expanded') === 'true') !== expanded) await toggle.click();
      if (columns === 6) check(await toggle.count() === 0, '全部放得下时不应显示更多');
      const state = await filter.evaluate(el => {
        const area = el.querySelector('.list-filter-fields');
        const items = [...area.querySelectorAll('.el-form-item')].filter(item => item.getBoundingClientRect().height > 0).map(item => { const b = item.getBoundingClientRect(); return { label: item.querySelector('label').textContent, width: b.width, right: b.right, y: b.y }; });
        return { columns: getComputedStyle(area).gridTemplateColumns.split(' ').length, right: area.getBoundingClientRect().right, items };
      });
      check(state.columns === columns && state.items.length === (expanded ? 6 : columns), '列数或显示项数不正确');
      check(Math.max(...state.items.map(item => item.width)) - Math.min(...state.items.map(item => item.width)) < 1, '控件未等宽');
      check(Math.abs(state.items[columns - 1].right - state.right) < 1, '首行未铺满');
      if (!expanded) check(state.items.every(item => Math.abs(item.y - state.items[0].y) < 1), '收起不止一行');
      const buttons = page.locator('.list-filter-actions button');
      for (const button of await buttons.all()) { await button.scrollIntoViewIfNeeded(); const b = await button.boundingBox(), a = await filter.boundingBox(); check(b.x >= a.x && b.x + b.width <= a.x + a.width + 1, '按钮超出筛选区'); }
      check(result.requests.length === count, '展开缩放导致查询');
      result.steps.push({ name: 'responsive-content-filters', width, expanded, columns });
      await page.locator('.list-page-header').scrollIntoViewIfNeeded();
      if ([1440, 360].includes(width)) await page.screenshot({ path: join(dir, (expanded ? 'expanded-' : 'collapsed-') + width + '.png') });
    }
  }
  await resize(1440);
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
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
