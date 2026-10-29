import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const report = { startedAt: new Date().toISOString(), mode: 'real-local-backend-readonly',
  backCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: path.resolve(dir, '../../../../back'), encoding: 'utf8' }).trim(),
  checks: [], requests: [], pageErrors: [], blockedWrites: [], actualBusinessWrites: 0 };
const browser = await chromium.connectOverCDP('http://127.0.0.1:9334');
const context = browser.contexts()[0];
const page = await context.newPage();
page.setDefaultTimeout(12000);
await page.setViewportSize({ width: Number(process.env.VIEWPORT_WIDTH || 1440), height: 900 });
const assert = (ok, reason) => { if (!ok) throw new Error(reason); };
const safe = pathname => pathname.replace(/(\/password\/).*/, '$1<redacted>').replace(/\d{10,}/g, '<id>');
const pending = [];
page.on('pageerror', e => report.pageErrors.push(e.message));
page.on('response', res => {
  const u = new URL(res.url());
  if (!u.pathname.startsWith('/api/')) return;
  pending.push((async () => {
    let code; try { code = (await res.json()).code; } catch {}
    report.requests.push({ path: safe(u.pathname), method: res.request().method(), http: res.status(), code });
  })());
});
await page.route('**/api/**', async route => {
  const req = route.request(); const u = new URL(req.url());
  if (req.method() !== 'GET' || /logout|reset\/password|offline/.test(u.pathname)) {
    report.blockedWrites.push({ path: safe(u.pathname), method: req.method() });
    return route.abort();
  }
  return route.continue();
});
async function check(id, fn) {
  if (process.env.CASES && !process.env.CASES.split(',').includes(id)) return;
  const errors = report.pageErrors.length;
  try { const details = await fn(); assert(report.pageErrors.length === errors, 'New page runtime error');
    report.checks.push({ id, status: 'passed', details }); console.log(id, 'passed');
  } catch (e) { report.checks.push({ id, status: 'failed', error: String(e).split('\n').slice(0, 3).join('\n') }); console.log(id, 'failed', String(e).split('\n').slice(0, 2).join(' ')); }
}
const dialog = () => page.locator('.el-dialog:visible,.el-drawer:visible').last();
const save = () => dialog().locator('.dialog-footer .el-button--primary');
async function cancel() {
  await dialog().getByRole('button', { name: /^取\s*消$/ }).click();
  await page.locator('.el-overlay:visible').waitFor({ state: 'hidden' });
}
let realRoutes = [];
async function go(url) { const actual = realRoutes.includes(url) ? url : realRoutes.includes(url + '/index') ? url + '/index' : url; await page.goto('http://localhost:8888' + actual, { waitUntil: 'networkidle' }); assert(!page.url().includes('/login'), 'Live login unavailable'); }
async function ready(locator) { await locator.waitFor(); await page.waitForFunction(() => {
  const ds = [...document.querySelectorAll('.el-dialog,.el-drawer')].filter(x => x.getBoundingClientRect().height && getComputedStyle(x).visibility !== 'hidden');
  const button = ds.at(-1)?.querySelector('.dialog-footer .el-button--primary');
  return button && !button.disabled;
}); }

try {
  await go('/home');
  realRoutes = await page.evaluate(async () => { const { getSysUserMenuTree } = await import('/src/api/admin/menu.ts'); const r = await getSysUserMenuTree(); const flatten = xs => xs.flatMap(x => [x.path, ...flatten(x.children || [])]); return flatten(r.data); });
  report.menuRoutes = realRoutes;
  for (const [route, id] of [['/admin/user','user'],['/system/param','parameter'],['/system/msg/template','message-template'],['/course/content','content']]) {
    await check(id + '-live-options-and-cancel', async () => {
      await go(route); await page.getByRole('button', { name: /^新\s*增$/ }).click();
      await ready(save());
      const options = await dialog().locator('.el-radio,.el-select').count();
      assert(options > 0, 'Missing options controls');
      const layout = await dialog().locator('.el-form-item').first().evaluate(el => ({ display: getComputedStyle(el).display, direction: getComputedStyle(el).flexDirection }));
      assert(layout.display === 'flex' && layout.direction === 'column', 'Form vertical layout changed');
      await cancel(); return { optionControlCount: options, saved: false };
    });
  }
  await check('menu-live-types-and-required-flags', async () => {
    await go('/admin/menu'); await page.locator('.list-toolbar').getByRole('button', { name: /^新\s*增$/ }).click(); await ready(save());
    for (const name of ['按钮','菜单','目录']) {
      await dialog().getByText(name, { exact: true }).click(); await ready(save());
      const permission = dialog().getByPlaceholder('请输入权限标识');
      await permission.waitFor({ state: name === '按钮' ? 'visible' : 'hidden' });
      for (const [label, shown] of [['菜单路径', name !== '按钮'], ['菜单图标', name === '目录'], ['是否隐藏', name !== '按钮'], ['是否内嵌', name !== '按钮'], ['是否缓存', name !== '按钮']]) {
        await dialog().getByText(label, { exact: true }).waitFor({ state: shown ? 'visible' : 'hidden' });
      }
      await dialog().screenshot({ path: path.join(dir, 'menu-' + ({按钮:'button',菜单:'menu',目录:'directory'})[name] + '-' + (process.env.VIEWPORT_WIDTH || 1440) + '.png') });
    }
    await cancel(); return { types: ['button','menu','directory'], saved: false };
  });
  await check('question-live-specialized-options', async () => {
    await go('/course/question'); await page.getByRole('button', { name: /^新\s*增$/ }).click(); await ready(save());
    const classify = dialog().getByText('题目分类', { exact: true }).locator('..').locator('.el-select');
    await classify.click(); const choices = await page.getByRole('option').allTextContents();
    const simulation = page.getByRole('option').filter({ hasText: '模拟' });
    assert(await simulation.count() === 1, 'Expected simulation classification'); await simulation.click(); await ready(save());
    await dialog().getByText('模拟难度', { exact: true }).locator('..').locator('.el-select').click();
    const difficultyCount = await page.getByRole('option').count(); assert(difficultyCount > 0, 'No real simulation difficulty');
    await page.keyboard.press('Escape'); await cancel(); return { classificationCount: choices.length, difficultyCount, saved: false };
  });
  await check('video-live-task-panel-read-and-reopen', async () => {
    await go('/course/video'); await page.getByRole('button', { name: /^查看上传任务/ }).click();
    const drawer = page.locator('.upload-tasks-drawer'); await drawer.waitFor(); await page.waitForLoadState('networkidle');
    assert(await drawer.getByPlaceholder('请输入视频名称', { exact: true }).isVisible(), 'Task filters unavailable');
    const rows = await drawer.locator('.el-table__row').count();
    await page.keyboard.press('Escape'); await drawer.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /^查看上传任务/ }).click(); await drawer.waitFor(); await page.waitForLoadState('networkidle');
    await page.keyboard.press('Escape'); await drawer.waitFor({ state: 'hidden' }); return { rows, taskMutations: 0 };
  });

  await check('personal-live-gender-and-security-tab', async () => {
    await go('/home'); await page.getByRole('button', { name: '用户菜单', exact: true }).click();
    await page.getByRole('menuitem', { name: '个人中心', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: '个人信息' }); await drawer.waitFor();
    await drawer.getByRole('button', { name: '更新个人信息', exact: true }).waitFor();
    assert(await drawer.getByRole('button', { name: '更新个人信息', exact: true }).isEnabled(), 'Personal options not ready');
    assert(await drawer.locator('.el-radio').count() >= 2, 'Real gender options missing');
    const username = await drawer.getByPlaceholder('请输入用户名', { exact: true }).inputValue(); assert(!!username, 'Profile not populated');
    await drawer.getByRole('tab', { name: '安全信息', exact: true }).click();
    await drawer.getByPlaceholder('请输入密码', { exact: true }).waitFor();
    await drawer.getByRole('tab', { name: '基本信息', exact: true }).click();
    assert(await drawer.getByPlaceholder('请输入用户名', { exact: true }).inputValue() === username, 'Tab switch lost profile');
    await page.keyboard.press('Escape'); await drawer.waitFor({ state: 'hidden' }); return { realProfileRead: true, profileOrPasswordWrites: 0 };
  });
  for (const width of [1440, 390]) await check('knowledge-live-types-and-dialog-' + width, async () => {
    await page.setViewportSize({ width, height: 900 }); await go('/course/knowledge');
    const navigation = page.locator('.knowledge-navigation');
    if (await navigation.getAttribute('aria-hidden') === 'true') await page.getByRole('button', { name: '课程目录', exact: true }).click();
    const action = navigation.locator('.course-row button[aria-label$="的操作"]').first(); await action.waitFor(); await action.hover();
    await page.locator('.el-dropdown__popper:visible').getByText('新增章', { exact: true }).click(); await ready(save());
    await dialog().getByPlaceholder('请输入章名称').fill('只读验证草稿');
    for (const type of ['节','知识点','章']) {
      await dialog().getByText(type, { exact: true }).click(); await ready(save());
      await dialog().getByPlaceholder(type === '知识点' ? '请输入知识点' : '请输入' + type + '名称').waitFor();
    }
    await page.waitForTimeout(350);
    const rect = await dialog().boundingBox(); assert(rect && rect.x >= 0 && rect.x + rect.width <= width + 1 && rect.y >= 0 && rect.y + rect.height <= 901, 'Knowledge dialog clipped');
    assert(await dialog().getByPlaceholder('请输入章名称').inputValue() === '只读验证草稿', 'Type switch erased name');
    await cancel(); await page.setViewportSize({ width: 1440, height: 900 }); return { width, dialogWithinViewport: true, saved: false };
  });
  await check('lock-real-password-enter-escape-and-filter-retention', async () => {
    assert(!!process.env.BACK_VERIFY_PASSWORD, 'Password supplied only through process environment is required');
    await go('/course/question'); const query = page.getByPlaceholder('请输入题目内容', { exact: true });
    await query.fill('本轮锁屏验证草稿');
    await page.getByRole('button', { name: '锁屏', exact: true }).click();
    const lock = page.getByRole('dialog', { name: '屏幕已锁定' }); await lock.waitFor();
    const input = lock.getByPlaceholder('请输入密码');
    assert(!await input.isVisible(), 'Password field should initially be collapsed');
    await page.keyboard.press('Enter'); await input.waitFor(); await input.fill('cancel-only');
    await page.keyboard.press('Escape'); assert(!await input.isVisible(), 'Esc did not cancel password');
    assert(await lock.isVisible(), 'Esc must keep screen locked');
    await page.keyboard.press('Enter'); assert(await input.inputValue() === '', 'Canceled password retained');
    await input.fill(process.env.BACK_VERIFY_PASSWORD); await page.keyboard.press('Enter');
    await lock.waitFor({ state: 'hidden' }); assert(await query.inputValue() === '本轮锁屏验证草稿', 'Filter lost after real unlock');
    await query.clear(); return { realPasswordValidation: true, canceledDraftCleared: true, passwordChanged: false };
  });
} catch (e) { report.failure = String(e).split('\n').slice(0, 3).join('\n'); }
finally {
  await Promise.allSettled(pending); report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, process.env.REPORT_NAME || 'live-readonly.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ checks: report.checks.length, failed: report.checks.filter(x => x.status !== 'passed'), pageErrors: report.pageErrors, blockedWrites: report.blockedWrites, failure: report.failure }));
  await page.close(); browser._connection.close(); process.exit(report.failure || report.checks.some(x => x.status !== 'passed') ? 1 : 0);
}
