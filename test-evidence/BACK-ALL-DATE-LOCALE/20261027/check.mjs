import { createServer } from '/Users/yang/Desktop/Projects/emab/back/node_modules/vite/dist/node/index.js';
import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = '/Users/yang/Desktop/Projects/emab/back';
const dir = dirname(fileURLToPath(import.meta.url));
const origin = 'http://127.0.0.1:8894';
process.chdir(root);
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'),
  cacheDir: '/private/tmp/back-all-date-locale-cache', logLevel: 'error', clearScreen: false,
  server: { host: '127.0.0.1', port: 8894, strictPort: true, open: false } });
const result = { steps: [], mockSubmissions: [], errors: [], unexpectedWrites: [] };
const check = (value, message) => { if (!value) throw new Error(message); };
const student = { studentId: 'fixture', studentName: '日期验证学员', mobile: '138****0000', accessValidityPeriod: '2026-10-30', examDate: '2026-12-20' };
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies([{ name: 'study-back:token', value: 'fixture-only', url: origin }]);
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    let data = [];
    if (request.method() !== 'GET') {
      if (request.method() === 'PUT' && ['/student/access_validity_period', '/student/exam_date'].includes(path)) {
        result.mockSubmissions.push({ path, body: request.postDataJSON() });
        data = true;
      } else { result.unexpectedWrites.push({ path, method: request.method() }); return route.abort(); }
    } else if (path === '/sys_user/current_info') data = { userId: 'fixture', name: '中文日期验证用户', username: 'fixture', permissions: [], roleIds: [], avatarUrl: '' };
    else if (path === '/sys_menu/user_tree') data = [{ path: '/student', name: 'fixture.student', meta: { title: '学员管理', isKeepAlive: false } }];
    else if (path === '/student/page') data = { list: [student], total: 1 };
    else if (path === '/student/fixture') data = student;
    else if (path.endsWith('count')) data = 0;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 0, msg: 'success', data }) });
  });
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(error.message));
  await page.goto(origin + '/student', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.list-page-table .el-table__row').waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');

  const verifyDate = async (placeholder, name) => {
    const dialog = page.getByRole('dialog').filter({ has: page.getByPlaceholder(placeholder) });
    const input = dialog.getByPlaceholder(placeholder);
    await input.click();
    const panel = page.locator('.el-date-picker:visible');
    await panel.waitFor();
    const headers = await panel.locator('.el-date-picker__header-label').allTextContents();
    const weekdays = (await panel.locator('.el-date-table th').allTextContents()).map(x => x.trim());
    check(headers.some(x => /年/.test(x)) && headers.some(x => /月/.test(x)), name + ': 年月未汉化');
    check(weekdays.length === 7 && weekdays.every(x => /^[一二三四五六日]$/.test(x)), name + ': 星期未汉化');
    check(await panel.getByRole('button', { name: '前一年', exact: true }).count() === 1, name + ': 翻年提示未汉化');
    check(await panel.getByRole('button', { name: '下个月', exact: true }).count() === 1, name + ': 翻月提示未汉化');
    await panel.screenshot({ path: join(dir, name + '-日期.png') });
    const year = headers.find(x => /年/.test(x)).match(/\d{4}/)[0];
    await panel.locator('.el-date-picker__header-label').first().click();
    check(await panel.locator('.el-year-table').isVisible(), name + ': 年选择面板不可用');
    await panel.locator('.el-year-table').getByText(year, { exact: true }).click();
    const months = await panel.locator('.el-month-table td').allTextContents();
    check(months.length === 12 && months.every(x => /月/.test(x) && !/[A-Za-z]/.test(x)), name + ': 月份未汉化');
    await panel.screenshot({ path: join(dir, name + '-月份.png') });
    await panel.locator('.el-month-table td').nth(9).click();
    await panel.locator('td.available:not(.prev-month):not(.next-month)').getByText('15', { exact: true }).click();
    await panel.waitFor({ state: 'hidden' });
    check(await input.inputValue() === year + '年10月15日', name + ': 输入显示格式异常');
    result.steps.push({ name: name + '-中文日期年月选择及提示', headers, weekdays, months, selected: await input.inputValue() });
    await input.hover();
    await dialog.locator('.el-date-editor .clear-icon').click();
    check(await input.inputValue() === '', name + ': 清空失败');
    await input.click();
    await panel.waitFor();
    await panel.locator('td.available:not(.prev-month):not(.next-month)').getByText('16', { exact: true }).click();
    await panel.waitFor({ state: 'hidden' });
    check(/^\d{4}年\d{2}月16日$/.test(await input.inputValue()), name + ': 清空后重选失败');
    await dialog.screenshot({ path: join(dir, name + '-表单.png') });
    result.steps.push({ name: name + '-清空后重新选择', selected: await input.inputValue() });
    return dialog;
  };
  await page.locator('.list-page-table').getByRole('button', { name: /更\s*新/ }).click();
  let dialog = await verifyDate('请选择访问有效期', '访问有效期');
  await dialog.getByRole('button', { name: /确\s*认|确\s*定/ }).click();
  await dialog.waitFor({ state: 'hidden' });
  let submission = result.mockSubmissions.at(-1);
  check(submission?.path === '/student/access_validity_period' && /^\d{4}-\d{2}-16$/.test(submission.body.accessValidityPeriod), '访问有效期接口日期格式改变');
  result.steps.push({ name: '访问有效期-模拟提交数字日期', submission });

  await page.getByRole('button', { name: '批量设置考试日期', exact: true }).click();
  dialog = await verifyDate('请选择考试日期', '考试日期');
  await dialog.locator('.el-radio').filter({ hasText: '指定学员' }).click();
  await dialog.locator('.el-table__body .el-checkbox').first().click();
  await dialog.getByRole('button', { name: /确\s*认|确\s*定/ }).click();
  await dialog.waitFor({ state: 'hidden' });
  submission = result.mockSubmissions.at(-1);
  check(submission?.path === '/student/exam_date' && /^\d{4}-\d{2}-16$/.test(submission.body.examDate) && JSON.stringify(submission.body.studentIds) === '["fixture"]', '考试日期接口日期或范围改变');
  result.steps.push({ name: '考试日期-模拟提交数字日期及指定学员', submission });

  await page.goto(origin + '/home', { waitUntil: 'domcontentloaded' });
  const calendar = page.locator('.el-calendar');
  await calendar.waitFor();
  await page.waitForLoadState('networkidle');
  const title = await calendar.locator('.el-calendar__title').innerText();
  const weekdays = (await calendar.locator('thead th').allTextContents()).map(x => x.trim());
  const buttons = (await calendar.locator('.el-calendar__button-group button').allTextContents()).map(x => x.trim());
  check(/\d{4}\s*年\s*\d+\s*月/.test(title), '首页日历年月非中文');
  check(weekdays.length === 7 && weekdays.every(x => /^[一二三四五六日]$/.test(x)), '首页日历星期非中文');
  check(JSON.stringify(buttons) === JSON.stringify(['上个月', '今天', '下个月']), '首页日历按钮非中文');
  result.steps.push({ name: '首页日历-中文年月星期及导航', title, weekdays, buttons });
  await calendar.getByRole('button', { name: '下个月', exact: true }).click();
  check(await calendar.locator('.el-calendar__title').innerText() !== title, '日历下一月失败');
  await calendar.getByRole('button', { name: '今天', exact: true }).click();
  check(await calendar.locator('.el-calendar__title').innerText() === title, '日历今天失败');
  await calendar.screenshot({ path: join(dir, '首页日历.png') });
  result.steps.push({ name: '首页日历-切月及今天' });
  check(result.mockSubmissions.length === 2 && !result.errors.length && !result.unexpectedWrites.length, '存在页面错误或意外写入');
} catch (error) { result.failure = String(error); process.exitCode = 1; }
finally {
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ steps: result.steps.length, mockSubmissions: result.mockSubmissions.length, errors: result.errors, unexpectedWrites: result.unexpectedWrites, failure: result.failure }));
  if (browser) await browser.close();
  await server.close();
}
