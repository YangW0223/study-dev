import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = '/Users/yang/Desktop/Projects/emab/back';
const dir = dirname(fileURLToPath(import.meta.url));
const origin = 'http://127.0.0.1:8895';
const baseline = process.argv.includes('--baseline');
process.chdir(root);
const baselineRevision = 'ffb5c5c';
const oldSource = baseline ? execFileSync('git', ['show', baselineRevision + ':src/views/course/video/index.vue'], { encoding: 'utf8' }) : '';
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'),
  ...(baseline ? { plugins: [{ name: 'old-video-fixture', enforce: 'pre', transform(code, id) { if (id === join(root, 'src/views/course/video/index.vue')) return oldSource; } }] } : {}),
  cacheDir: '/private/tmp/back-video-filter-cache', logLevel: 'error', clearScreen: false,
  server: { host: '127.0.0.1', port: 8895, strictPort: true, open: false } });
const result = { baseline, baselineRevision, steps: [], requests: [], treeRequests: [], errors: [], writes: [] };
const check = (value, message) => { if (!value) throw new Error(message); };
const response = (route, data) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
const tree = code => [{ id: code + '-chapter', nodeName: code + '章', knowledgeType: 'chapter', knowledgeTypeDesc: '章', children: [{ id: code + '-point-1', nodeName: code + '知识点一', knowledgeType: 'knowledge_point', knowledgeTypeDesc: '知识点' }, { id: code + '-point-2', nodeName: code + '知识点二', knowledgeType: 'knowledge_point', knowledgeTypeDesc: '知识点' }] }];
let browser, page, holdNextTree = false;
const held = [];
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: 'study-back:token', value: 'fixture-only', url: origin }]);
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    if (request.method() !== 'GET') { result.writes.push({ path, method: request.method() }); return route.abort(); }
    let data = [];
    if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '视频筛选验证用户', username: 'fixture', permissions: ['video_upload', 'video_del'], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = [{ path: '/course/video', name: 'fixture.video', meta: { title: '视频管理', isKeepAlive: false } }, { path: '/course/content', name: 'fixture.content', meta: { title: '内容管理', isKeepAlive: false } }];
    else if (path === '/course/navs') data = [{ courseCode: 'math', courseName: '数学' }, { courseCode: 'en', courseName: '英语' }];
    else if (path === '/sys_dict_item/label/publish_status') data = [{ label: '已发布', value: 'publish' }, { label: '未发布', value: 'not_publish' }];
    else if (path.startsWith('/knowledge/tree/')) {
      const code = path.split('/')[3]; result.treeRequests.push(code);
      if (holdNextTree) { holdNextTree = false; held.push({ route, code }); return; }
      data = tree(code);
    } else if (path === '/video/page') {
      result.requests.push(Object.fromEntries([...new Set(url.searchParams.keys())].map(key => { const values = url.searchParams.getAll(key); return [key, values.length > 1 ? values : values[0]]; })));
      data = { list: [{ videoId: 'fixture', videoName: '筛选验证视频', courseName: '数学', knowledgePointName: '知识点一', publishStatus: 'not_publish', publishStatusDesc: '未发布', fileType: 'mp4' }], total: 1 };
    } else if (path.endsWith('/page')) data = { list: [], total: 0 };
    else if (path.endsWith('count')) data = 0;
    return response(route, data);
  });
  page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/course/video', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.list-page-table .el-table__row').waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');
  const filter = page.locator('.list-filter');
  const field = label => filter.locator('.el-form-item').filter({ has: page.locator('label').filter({ hasText: new RegExp('^' + label + '$') }) });
  const toggle = filter.getByRole('button', { name: /更多筛选|收起筛选/ });
  const count = () => result.requests.length;
  const query = async (action, expected) => {
    const previous = count();
    const wait = page.waitForResponse(r => new URL(r.url()).pathname === '/api/video/page');
    await action(); await wait; await page.waitForTimeout(150);
    check(count() === previous + 1 && JSON.stringify(result.requests.at(-1)) === JSON.stringify(expected), '列表请求不符: ' + JSON.stringify(result.requests.at(-1)));
  };
  const select = async (label, option) => {
    await field(label).locator('.el-select').click();
    await page.locator('.el-select-dropdown:visible').getByText(option, { exact: true }).click();
  };
  const choosePoint = async name => {
    await field('关联知识点').locator('.el-select').click();
    const panel = page.locator('.el-tree-select__popper:visible');
    if (!await panel.getByText(name, { exact: true }).isVisible()) {
      await panel.locator('.el-tree-node__expand-icon:not(.is-leaf)').first().click();
    }
    await panel.getByText(name, { exact: true }).click();
    await filter.getByPlaceholder('请输入视频名称').click();
  };
  await field('关联知识点').locator('.el-select').click();
  await page.waitForTimeout(350);
  check(await field('关联知识点').getByText('请先选择课程', { exact: true }).isVisible(), '未选择课程时缺少校验提示');
  await filter.getByPlaceholder('请输入视频名称').click();
  result.steps.push({ name: '未选课程点击知识点-校验提示及页面错误', errors: [...result.errors] });
  if (!baseline) {
    check(result.errors.length === 0, '点击知识点产生未处理异常: ' + result.errors.join(';'));
    check(await toggle.getAttribute('aria-expanded') === 'false', '默认应收起');
    await toggle.click();
    await select('课程', '数学');
    await page.waitForLoadState('networkidle');
    check(await field('关联知识点').getByText('请先选择课程', { exact: true }).count() === 0, '切换课程未清除校验');
    await choosePoint('math知识点一');
    await choosePoint('math知识点二');
    await select('发布状态', '已发布');
    await filter.getByPlaceholder('请输入视频名称').fill('筛选验证');
    const previous = count(); await toggle.click();
    check(count() === previous && (await toggle.innerText()).includes('1'), '折叠自动查询或隐藏状态未计数');
    await query(() => filter.getByRole('button', { name: /查\s*询/ }).click(), { courseCode: 'math', videoName: '筛选验证', publishStatus: 'publish', knowledgePointIds: ['math-point-1', 'math-point-2'], current: '1', size: '10' });
    result.steps.push({ name: '收起完整提交课程名称状态及两个知识点' });
    await page.setViewportSize({ width: 360, height: 900 }); await page.waitForTimeout(350);
    check((await toggle.innerText()).includes('3'), '多选知识点应只计一个隐藏控件');
    await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
    await toggle.click();
    check(await filter.getByPlaceholder('请输入视频名称').inputValue() === '' && !(await toggle.innerText()).includes('（'), '隐藏重置未清空');
    await field('关联知识点').locator('.el-select').click();
    check(await page.locator('.el-tree-select__popper:visible .el-tree-node').count() === 0, '重置未清空树');
    await filter.getByPlaceholder('请输入视频名称').click();
    result.steps.push({ name: '窄屏计数和隐藏重置课程知识点树及全部条件' });
    // 这次空课程点击会校验；后续课程选择应清除，且不出现页面异常。
    holdNextTree = true;
    await select('课程', '数学'); await page.waitForTimeout(100);
    check(held.length === 1, '未捕获在途树请求');
    await select('课程', '英语'); await page.waitForTimeout(100);
    await response(held.shift().route, tree('math')); await page.waitForLoadState('networkidle');
    await choosePoint('en知识点一');
    check(await field('关联知识点').getByText('en知识点一', { exact: true }).count() > 0, '过期响应覆盖新课程树');
    result.steps.push({ name: '切换课程清空旧值并丢弃过期树响应' });
    holdNextTree = true;
    await select('课程', '数学'); await page.waitForTimeout(100);
    await query(() => filter.getByRole('button', { name: /重\s*置/ }).click(), { current: '1', size: '10' });
    await response(held.shift().route, tree('math')); await page.waitForLoadState('networkidle');
    await field('关联知识点').locator('.el-select').click();
    check(await page.locator('.el-tree-select__popper:visible .el-tree-node').count() === 0, '重置后的旧请求恢复了树');
    await filter.getByPlaceholder('请输入视频名称').click();
    result.steps.push({ name: '重置丢弃在途响应' });
    for (const width of [2048, 1440, 1280, 700, 360]) {
      await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(300);
      const columns = await filter.locator('.list-filter-fields').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      for (const expanded of columns < 4 ? [false, true] : [true]) {
        if (columns < 4 && (await toggle.getAttribute('aria-expanded') === 'true') !== expanded) await toggle.click();
        if (columns === 4) check(await toggle.count() === 0, '一行容纳四项仍显示展开入口');
        const rects = await filter.locator('.el-form-item:visible').evaluateAll(items => items.map(el => { const r = el.getBoundingClientRect(); return { width: r.width, right: r.right, y: r.y }; }));
        const edge = await filter.locator('.list-filter-fields').evaluate(el => el.getBoundingClientRect().right);
        check(rects.length === (expanded ? 4 : columns) && Math.abs(rects[columns - 1].right - edge) < 1 && Math.max(...rects.map(x => x.width)) - Math.min(...rects.map(x => x.width)) < 1, '首行未铺满或列宽不一致');
        result.steps.push({ name: '响应式首行及展开', width, columns, expanded });
        if ([1440, 1280, 360].includes(width)) await filter.screenshot({ path: join(dir, 'filter-' + width + '-' + expanded + '.png') });
      }
    }
    const key = 'study-back:list-filter:expanded:course-video';
    await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300);
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
    await filter.getByPlaceholder('请输入视频名称').fill('不保存筛选');
    await page.evaluate(() => localStorage.setItem('study-back:list-filter:expanded:course-content', 'true'));
    await page.reload({ waitUntil: 'domcontentloaded' }); await filter.waitFor(); await page.waitForLoadState('networkidle');
    check(await toggle.getAttribute('aria-expanded') === 'true' && await filter.getByPlaceholder('请输入视频名称').inputValue() === '', '刷新未恢复展开偏好或意外保存条件');
    await toggle.click();
    await page.goto(origin + '/home', { waitUntil: 'domcontentloaded' }); await page.locator('.el-calendar').waitFor();
    await page.goto(origin + '/course/video', { waitUntil: 'domcontentloaded' }); await filter.waitFor(); await page.waitForLoadState('networkidle');
    const prefs = await page.evaluate(key => [localStorage.getItem(key), localStorage.getItem('study-back:list-filter:expanded:course-content')], key);
    check(await toggle.getAttribute('aria-expanded') === 'false' && JSON.stringify(prefs) === '["false","true"]', '重进或独立存储失败');
    result.steps.push({ name: '刷新与重进恢复独立偏好且不缓存条件', prefs });
    await page.getByRole('button', { name: '隐藏搜索', exact: true }).click();
    await page.getByRole('button', { name: '显示搜索', exact: true }).click();
    await query(() => filter.getByPlaceholder('请输入视频名称').fill('回车测试').then(() => filter.getByPlaceholder('请输入视频名称').press('Enter')), { videoName: '回车测试', current: '1', size: '10' });
    result.steps.push({ name: '搜索显隐与回车查询' });
    await toggle.click();
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await page.waitForTimeout(300);
    await filter.screenshot({ path: join(dir, 'filter-dark.png') });
    check(!result.errors.length && !result.writes.length, '存在页面错误或业务写入');
  }
} catch (error) { result.failure = String(error); process.exitCode = 1; if (page) await page.screenshot({ path: join(dir, baseline ? 'baseline-failure.png' : 'failure.png') }).catch(() => {}); }
finally {
  writeFileSync(join(dir, baseline ? 'baseline-result.json' : 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ baseline, steps: result.steps.length, requests: result.requests.length, errors: result.errors, writes: result.writes, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
