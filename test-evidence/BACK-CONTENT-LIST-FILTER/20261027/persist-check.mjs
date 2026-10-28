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
  cacheDir: '/private/tmp/back-filter-persistence-cache', logLevel: 'error', clearScreen: false,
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
    else if (path === '/sys_menu/user_tree') data = [{ path: '/course/content', name: 'fixture.content', meta: { title: '内容管理', isKeepAlive: false } }, { path: '/course/question', name: 'fixture.question', meta: { title: '题目管理', isKeepAlive: false } }];
    else if (path.startsWith('/sys_dict_item/label/')) data = dict[path.split('/').at(-1)] || [];
    else if (path === '/question/chapter_names') data = ['测试章A', '测试章B'];
    else if (path === '/question/node_names') data = ['测试节A', '测试节B'];
    else if (path === '/content/page') {
      result.requests.push(Object.fromEntries([...new Set(url.searchParams.keys())].map(key => { const values = url.searchParams.getAll(key); return [key, values.length > 1 ? values : values[0]]; })));
      data = { list: [{ contentId: 'fixture', title: '内容筛选测试', content: '受控验证内容', contentTypeDesc: '文章', displayEnds: ['微信'], publishStatus: 'publish', publishStatusDesc: '已发布' }], total: 1 };
    } else if (path === '/question/page') { result.requests.push(Object.fromEntries(url.searchParams)); data = { list: [], total: 0 }; } else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/course/content', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.list-page-table .el-table__row').waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');
  const form = page.locator('.responsive-list-filter');
  const toggle = form.getByRole('button', { name: /更多筛选|收起筛选/ });
  const contentKey = 'study-back:list-filter:expanded:course-content';
  const questionKey = 'study-back:list-filter:expanded:course-question';
  const stored = key => page.evaluate(key => localStorage.getItem(key), key);
  const ready = async () => { await form.waitFor(); await page.waitForLoadState('networkidle'); };
  const navigate = async path => {
    const count = result.requests.length;
    await page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await ready();
    check(result.requests.length === count + 1, '进入页面应只加载一次列表');
  };
  const reload = async () => {
    const count = result.requests.length;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    check(result.requests.length === count + 1, '恢复状态不应额外查询');
  };
  check(await toggle.getAttribute('aria-expanded') === 'false' && await stored(contentKey) === null, '首次访问默认收起');
  await form.getByPlaceholder('请输入标题').fill('偏好持久化测试');
  let count = result.requests.length;
  await toggle.click();
  check(await stored(contentKey) === 'true' && result.requests.length === count, '展开应保存偏好，不发请求');
  await reload();
  check(await toggle.getAttribute('aria-expanded') === 'true', '刷新后未恢复展开');
  check(await form.getByPlaceholder('请输入标题').inputValue() === '', '不应持久化查询内容');
  result.steps.push({ name: 'content-expanded-restored-after-refresh' });
  await toggle.click();
  check(await stored(contentKey) === 'false', '收起未保存');
  await reload();
  check(await toggle.getAttribute('aria-expanded') === 'false', '刷新后未恢复收起');
  result.steps.push({ name: 'content-collapsed-restored-after-refresh' });
  await navigate('/course/question');
  check(await toggle.getAttribute('aria-expanded') === 'false' && await stored(questionKey) === null, '题库不应继承内容页状态');
  await toggle.click();
  check(await stored(questionKey) === 'true' && await stored(contentKey) === 'false', '页面存储标识相互覆盖');
  await navigate('/course/content');
  check(await toggle.getAttribute('aria-expanded') === 'false', '重新进入内容页未恢复独立状态');
  result.steps.push({ name: 'question-and-content-isolated' });
  await toggle.click();
  count = result.requests.length;
  await form.getByRole('button', { name: /重\s*置/ }).click();
  await page.waitForLoadState('networkidle');
  check(result.requests.length === count + 1 && await stored(contentKey) === 'true' && await toggle.getAttribute('aria-expanded') === 'true', '重置查询不应重置展开偏好');
  result.steps.push({ name: 'query-reset-keeps-expanded-preference' });
  await navigate('/course/question');
  check(await toggle.getAttribute('aria-expanded') === 'true', '重新进入题库未恢复展开');
  await reload();
  check(await toggle.getAttribute('aria-expanded') === 'true', '题库刷新未恢复展开');
  result.steps.push({ name: 'question-expanded-restored-on-return-and-refresh' });
  count = result.requests.length;
  await page.setViewportSize({ width: 3000, height: 900 });
  await page.waitForTimeout(500);
  check(await toggle.count() === 0 && await stored(questionKey) === 'true', '全字段一行时不应改写偏好');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  check(await toggle.getAttribute('aria-expanded') === 'true' && result.requests.length === count, '缩窄后未保留展开偏好');
  result.steps.push({ name: 'resize-does-not-replace-preference' });
  await page.evaluate(key => localStorage.setItem(key, 'broken-json'), questionKey);
  await reload();
  check(await toggle.getAttribute('aria-expanded') === 'false', '损坏缓存应回退默认收起');
  check(await stored(contentKey) === 'true', '损坏题库缓存不应影响内容页');
  result.steps.push({ name: 'invalid-cache-falls-back-per-page' });
  await page.screenshot({ path: join(dir, 'question-preference-recovered.png') });
  check(result.errors.length === 0 && result.writes.length === 0, '存在脚本错误或业务写入');
} catch (error) { result.failure = String(error); process.exitCode = 1; }
finally {
  writeFileSync(join(dir, 'persistence-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ steps: result.steps.length, requests: result.requests.length, errors: result.errors, writes: result.writes, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
