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
  cacheDir: '/private/tmp/back-date-filter-locale-cache', logLevel: 'error', clearScreen: false,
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
    msg_type: [{ label: '短信', value: 'sms' }],
    msg_status: [{ label: '发送成功', value: 'sent' }],
  };
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    if (request.method() !== 'GET') { result.writes.push({ path, method: request.method() }); return route.abort(); }
    let data = [];
    if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '筛选验证用户', username: 'fixture', permissions: ['sys_msg_del'], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = [{ path: '/system/msg/info', name: 'fixture.message', meta: { title: '消息内容', isKeepAlive: false } }, { path: '/course/content', name: 'fixture.content', meta: { title: '内容管理', isKeepAlive: false } }];
    else if (path.startsWith('/sys_dict_item/label/')) data = dict[path.split('/').at(-1)] || [];
    else if (path === '/question/chapter_names') data = ['测试章A', '测试章B'];
    else if (path === '/question/node_names') data = ['测试节A', '测试节B'];
    else if (path === '/sys_msg/page') {
      result.requests.push(Object.fromEntries([...new Set(url.searchParams.keys())].map(key => { const values = url.searchParams.getAll(key); return [key, values.length > 1 ? values : values[0]]; })));
      data = { list: [{ msgId: 'fixture', msgTitle: '消息筛选测试', msgReceiver: '接收人测试', msgTypeDesc: '短信', msgStatusDesc: '发送成功', createTime: '2026-10-27 10:00:00' }], total: 1 };
    } else if (path === '/content/page') { result.requests.push(Object.fromEntries(url.searchParams)); data = { list: [], total: 0 }; } else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/system/msg/info', { waitUntil: 'domcontentloaded', timeout: 90000 });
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
  const order = ['标题', '接收人', '消息状态', '消息类型', '发送时间'];
  const field = label => filter.locator('.el-form-item').filter({ has: page.locator('label').filter({ hasText: new RegExp('^' + label + '$') }) });
  const resize = async width => { await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(500); };
  const setRange = async (first, last, label = '发送时间') => {
    const item = field(label);
    await item.getByPlaceholder('开始时间').click();
    const panel = page.locator('.el-date-range-picker:visible');
    await panel.waitFor();
    check(await item.locator('.el-range-separator').innerText() === '至', label + ': 范围分隔符未汉化');
    const locale = {
      field: label,
      headers: await panel.locator('.el-date-range-picker__header').allTextContents(),
      weekdays: (await panel.locator('.el-date-table th').allTextContents()).map(text => text.trim()),
      buttons: await panel.locator('button').allTextContents(),
      placeholders: await panel.locator('input').evaluateAll(inputs => inputs.map(input => input.placeholder)),
    };
    check(locale.headers.every(text => /年/.test(text) && /月/.test(text)), '年月未显示中文: ' + JSON.stringify(locale));
    check(locale.weekdays.length >= 7 && locale.weekdays.every(text => /^(周)?[日一二三四五六]$/.test(text)), '星期未显示中文: ' + JSON.stringify(locale));
    check(await panel.getByRole('button', { name: '确定', exact: true }).isVisible(), '确认按钮未显示中文');
    check(locale.placeholders.every(text => !/Start|End|Select|Time|Date/i.test(text)), '时间输入提示仍为英文');
    await panel.screenshot({ path: join(dir, 'locale-panel-' + result.steps.length + '.png') });
    result.steps.push({ name: 'chinese-date-panel', ...locale });
    const cells = panel.locator('.el-date-range-picker__content.is-left td.available:not(.prev-month):not(.next-month)');
    await cells.getByText(String(first), { exact: true }).click();
    await cells.getByText(String(last), { exact: true }).click();
    await panel.getByRole('button', { name: '确定', exact: true }).click();
    await panel.waitFor({ state: 'hidden' });
    const start = await item.getByPlaceholder('开始时间').inputValue(), end = await item.getByPlaceholder('结束时间').inputValue();
    check(/^2026-10-\d\d \d\d:\d\d:\d\d$/.test(start) && start < end, '日期未生效');
    return [start, end];
  };
  const messageKey = 'study-back:list-filter:expanded:system-msg-info';
  const contentKey = 'study-back:list-filter:expanded:course-content';
  const questionKey = 'study-back:list-filter:expanded:course-question';
  const stored = key => page.evaluate(key => localStorage.getItem(key), key);
  check(JSON.stringify(await labels()) === JSON.stringify(order.slice(0, 3)), '默认首行不正确');
  check(result.requests.length === 1 && JSON.stringify(result.requests[0]) === JSON.stringify({ current: '1', size: '10' }), '默认查询不正确');
  check(!(await toggle.innerText()).includes('（'), '空条件不应计数');
  result.steps.push({ name: 'default-empty-query-and-first-row' });
  let count = result.requests.length;
  await toggle.click();
  check(JSON.stringify(await labels()) === JSON.stringify(order), '展开应显示五项');
  await filter.getByPlaceholder('请输入消息标题').fill('消息筛选测试');
  await filter.getByPlaceholder('请输入消息接收人').fill('接收人测试');
  await select('消息状态', '发送成功');
  await select('消息类型', '短信');
  const range = await setRange(1, 2);
  check((await toggle.innerText()).includes('2') && result.requests.length === count, '类型和范围应计两项且不自动查询');
  await page.screenshot({ path: join(dir, 'expanded-filled-1440.png') });
  await toggle.click();
  const all = { msgTitle: '消息筛选测试', msgReceiver: '接收人测试', msgStatus: 'sent', msgType: 'sms', startTime: range[0], endTime: range[1], current: '1', size: '10' };
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), all);
  result.steps.push({ name: 'mouse-date-and-collapsed-query', range });
  count = result.requests.length;
  await resize(360);
  check((await labels()).length === 1 && (await toggle.innerText()).includes('4'), '窄窗口计数不正确');
  await resize(1440);
  check((await labels()).length === 3 && (await toggle.innerText()).includes('2') && result.requests.length === count, '窗口恢复改变了条件或请求');
  result.steps.push({ name: 'resize-recounts-hidden-conditions' });
  await toggle.press('Enter');
  const editor = field('发送时间').locator('.el-date-editor');
  await editor.hover();
  await editor.locator('.el-range__close-icon').click();
  check(await field('发送时间').getByPlaceholder('开始时间').inputValue() === '' && await field('发送时间').getByPlaceholder('结束时间').inputValue() === '', '清空日期失败');
  check((await toggle.innerText()).includes('1') && result.requests.length === count, '清空范围应减少一项且不自动查询');
  await toggle.click();
  const noDate = { ...all }; delete noDate.startTime; delete noDate.endTime;
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), noDate);
  result.steps.push({ name: 'clear-date-omits-start-and-end' });
  await toggle.click();
  await setRange(3, 4);
  await toggle.click();
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  check(await filter.getByPlaceholder('请输入消息标题').inputValue() === '' && await filter.getByPlaceholder('请输入消息接收人').inputValue() === '' && !(await toggle.innerText()).includes('（'), '重置未清空文本和计数');
  await toggle.click();
  check((await filter.locator('.el-select').allTextContents()).every(text => text.trim().startsWith('请选择')), '重置未清空下拉');
  for (const input of await filter.locator('.el-range-input').all()) check(await input.inputValue() === '', '重置未清空日期控件');
  await toggle.click();
  result.steps.push({ name: 'collapsed-reset-all-conditions' });
  count = result.requests.length;
  await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
  await page.getByRole('button', { name: '显示搜索', exact: true }).click();
  check((await labels()).length === 3 && result.requests.length === count, '搜索显隐改变了偏好或触发查询');
  await filter.getByPlaceholder('请输入消息标题').fill('回车测试');
  await query(() => filter.getByPlaceholder('请输入消息标题').press('Enter'), { msgTitle: '回车测试', current: '1', size: '10' });
  await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
  result.steps.push({ name: 'search-visibility-and-enter-query' });
  count = result.requests.length;
  for (const [width, columns] of [[2048, 5], [1440, 3], [1280, 2], [700, 1], [360, 1]]) {
    await resize(width);
    let collapsedWidth;
    for (const expanded of columns < 5 ? [false, true] : [false]) {
      if (columns < 5 && (await toggle.getAttribute('aria-expanded') === 'true') !== expanded) await toggle.click();
      if (columns === 5) check(await toggle.count() === 0, '五项能放一行时不应显示更多入口');
      const state = await filter.evaluate(el => {
        const area = el.querySelector('.list-filter-fields');
        const items = [...area.querySelectorAll('.el-form-item')].filter(item => item.getBoundingClientRect().height > 0).map(item => { const b = item.getBoundingClientRect(); return { width: b.width, right: b.right, y: b.y }; });
        return { columns: getComputedStyle(area).gridTemplateColumns.split(' ').length, right: area.getBoundingClientRect().right, items };
      });
      check(state.columns === columns && state.items.length === (expanded ? 5 : columns), '列数或可见项数不符');
      check(Math.max(...state.items.map(item => item.width)) - Math.min(...state.items.map(item => item.width)) < 1, '控件不等宽');
      check(Math.abs(state.items[columns - 1].right - state.right) < 1, '首行未铺满');
      if (!expanded) { check(state.items.every(item => Math.abs(item.y - state.items[0].y) < 1), '收起不止一行'); collapsedWidth = state.items[0].width; }
      else check(Math.abs(collapsedWidth - state.items[0].width) < 1, '展开改变列宽');
      for (const button of await page.locator('.list-filter-actions button').all()) { await button.scrollIntoViewIfNeeded(); const b = await button.boundingBox(), a = await filter.boundingBox(); check(b.x >= a.x && b.x + b.width <= a.x + a.width + 1, '按钮超出筛选区'); }
      check(result.requests.length === count, '展开或缩放发起查询');
      result.steps.push({ name: 'responsive-message-filters', width, expanded, columns });
      await page.locator('.list-page-header').scrollIntoViewIfNeeded();
      if ([1440, 360].includes(width)) await page.screenshot({ path: join(dir, (expanded ? 'expanded-' : 'collapsed-') + width + '.png') });
    }
  }
  await resize(1440);
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  await page.evaluate(([a,b]) => { localStorage.setItem(a, 'true'); localStorage.setItem(b, 'false'); }, [contentKey, questionKey]);
  check(await stored(messageKey) === 'true', '消息展开状态未保存');
  await filter.getByPlaceholder('请输入消息标题').fill('不保存查询条件');
  count = result.requests.length;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await filter.waitFor(); await page.waitForLoadState('networkidle');
  check(await toggle.getAttribute('aria-expanded') === 'true' && result.requests.length === count + 1, '刷新未恢复展开或产生额外查询');
  check(await filter.getByPlaceholder('请输入消息标题').inputValue() === '', '不应保存查询条件');
  await toggle.click();
  check(await stored(messageKey) === 'false', '收起偏好未保存');
  count = result.requests.length;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await filter.waitFor(); await page.waitForLoadState('networkidle');
  check(await toggle.getAttribute('aria-expanded') === 'false' && result.requests.length === count + 1, '刷新未恢复收起');
  result.steps.push({ name: 'restore-expanded-and-collapsed-on-refresh' });
  await page.goto(origin + '/course/content', { waitUntil: 'domcontentloaded' });
  await page.locator('.responsive-list-filter').waitFor(); await page.waitForLoadState('networkidle');
  check(await page.getByRole('button', { name: /收起筛选/ }).getAttribute('aria-expanded') === 'true', '消息偏好覆盖了内容页');
  const contentCreate = await setRange(5, 6, '创建时间');
  const contentPublish = await setRange(7, 8, '发布时间');
  await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), { contentType: 'all', createStartTime: contentCreate[0], createEndTime: contentCreate[1], publishStartTime: contentPublish[0], publishEndTime: contentPublish[1], current: '1', size: '10' });
  const pagination = await page.locator('.el-pagination').innerText();
  check(/共/.test(pagination) && /条/.test(pagination), '分页未沿用全局中文语言: ' + pagination);
  result.steps.push({ name: 'content-chinese-ranges-keep-request-format', contentCreate, contentPublish, pagination });
  await page.screenshot({ path: join(dir, 'content-chinese-filters.png') });
  await page.goto(origin + '/system/msg/info', { waitUntil: 'domcontentloaded' });
  await filter.waitFor(); await page.waitForLoadState('networkidle');
  check(await toggle.getAttribute('aria-expanded') === 'false' && await stored(contentKey) === 'true' && await stored(questionKey) === 'false', '重进未恢复独立偏好');
  result.steps.push({ name: 'independent-preference-on-return' });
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
