import { chromium } from '/Users/yang/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const run = 'ui_accept_' + Date.now();
const name = 'UI验收专用' + Date.now();
const report = { startedAt: new Date().toISOString(), mode: 'real-local-dictionary-crud', run, checks: [], writes: [], blockedWrites: [], pageErrors: [], cleanup: {} };
const browser = await chromium.connectOverCDP('http://127.0.0.1:9334');
const page = await browser.contexts()[0].newPage();
page.setDefaultTimeout(15000);
let dictId, itemId, itemDeleted = false, dictDeleted = false;
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const pending = [];
page.on('pageerror', e => report.pageErrors.push(e.message));
await page.route('**/api/**', async route => {
  const req = route.request(), u = new URL(req.url()), p = u.pathname.slice(4), method = req.method();
  if (method === 'GET' && !/logout|reset\/password|offline/.test(p)) return route.continue();
  let data; try { data = req.postDataJSON(); } catch {}
  const ownDict = p === '/sys_dict' && data?.dictType === run && data?.dictName?.startsWith(name) &&
    (method === 'POST' ? !dictId : method === 'PUT' && String(data.dictId) === dictId);
  const ownItem = p === '/sys_dict_item' && dictId && String(data?.dictId) === dictId && data?.dictType === run &&
    data?.name?.startsWith('验收选项') && (method === 'POST' ? !itemId : method === 'PUT' && String(data?.dictItemId) === itemId);
  const ownDelete = method === 'DELETE' && ((itemId && p === '/sys_dict_item/' + itemId) || (dictId && p === '/sys_dict/' + dictId && itemDeleted));
  if (!ownDict && !ownItem && !ownDelete) { report.blockedWrites.push({ method, path: p.replace(/\d{10,}/g, '<id>') }); return route.abort(); }
  const record = { method, resource: p.startsWith('/sys_dict_item') ? 'own-dictionary-item' : 'own-dictionary', http: null, code: null };
  report.writes.push(record);
  // Delay only transmission to observe the real UI's in-flight lock. Backend response stays real.
  await new Promise(resolve => setTimeout(resolve, 600));
  const response = await route.fetch(); const body = await response.json();
  record.http = response.status(); record.code = body.code;
  if (method === 'POST' && p === '/sys_dict' && body.code === 0) dictId = String(body.data);
  if (method === 'POST' && p === '/sys_dict_item' && body.code === 0 && body.data != null) itemId = String(body.data);
  if (ownDelete && body.code === 0) { if (p.startsWith('/sys_dict_item/')) itemDeleted = true; else dictDeleted = true; }
  await route.fulfill({ response });
});
const modal = () => page.locator('.el-dialog:visible').last();
const save = () => modal().getByRole('button', { name: /^确\s*认$/ });
async function check(id, fn) {
  const start = report.pageErrors.length;
  try { const details = await fn(); assert(report.pageErrors.length === start, 'Page runtime error'); report.checks.push({ id, status: 'passed', details }); console.log(id, 'passed'); }
  catch (e) { report.checks.push({ id, status: 'failed', error: String(e).split('\n').slice(0, 3).join('\n') }); throw e; }
}
async function api(url, method = 'GET') {
  return page.evaluate(async ({ url, method }) => { const request = (await import('/src/utils/request.ts')).default; return await request({ url, method }); }, { url, method });
}
async function saveAndWait() {
  const before = report.writes.length;
  await save().click();
  assert(await modal().getByRole('button', { name: /^取\s*消$/ }).isDisabled(), 'Cancel available while saving');
  // A second native click on the disabled/loading button must not trigger another write.
  await save().evaluate(el => el.click());
  await page.keyboard.press('Escape'); assert(await modal().isVisible(), 'Esc closed pending save');
  await modal().waitFor({ state: 'hidden' });
  assert(report.writes.length === before + 1, 'Duplicate save request');
  assert(report.writes.at(-1).http === 200 && report.writes.at(-1).code === 0, 'Backend rejected write');
}
async function confirmDelete() {
  const box = page.locator('.el-message-box'); await box.waitFor();
  await box.getByRole('button', { name: /^确\s*认$|^确\s*定$/ }).click();
  await box.waitFor({ state: 'hidden' }); await page.waitForLoadState('networkidle');
}
try {
  await page.goto('http://localhost:8888/system/dict/index', { waitUntil: 'networkidle' });
  assert(!page.url().includes('/login'), 'Login unavailable');
  const baseline = await api('/sys_dict/list?dictName=' + encodeURIComponent(name));
  assert(baseline.code === 0 && baseline.data.length === 0, 'Dedicated name already exists');
  await check('dictionary-create-required-validation-and-single-write', async () => {
    await page.getByRole('button', { name: '新增字典', exact: true }).click();
    await save().click(); await modal().getByText('字典名称不能为空', { exact: true }).waitFor();
    assert(report.writes.length === 0, 'Invalid form wrote data');
    await modal().getByPlaceholder('请输入字典名称').fill(name);
    await modal().getByPlaceholder('请输入字典类型').fill(run);
    await modal().getByPlaceholder('请输入字典描述').fill('本轮自动验收创建，结束后删除');
    await saveAndWait(); assert(dictId && dictId !== 'undefined', 'Create response missing owned ID');
    await page.getByRole('button', { name: '新增字典项', exact: true }).waitFor();
    const saved = await api('/sys_dict/' + dictId); assert(saved.data.dictType === run && saved.data.dictName === name, 'Create readback mismatch');
    return { requiredErrorsPreventedWrite: true, singleRequest: true, readback: true };
  });
  await check('dictionary-update-refresh-and-reopen', async () => {
    await page.locator('.dict-node-name').filter({ hasText: name }).hover();
    await page.getByRole('button', { name: '编辑' + name, exact: true }).click();
    const input = modal().getByPlaceholder('请输入字典名称');
    await page.waitForFunction(n => [...document.querySelectorAll('input')].some(i => i.placeholder === '请输入字典名称' && i.value === n), name);
    await input.fill(name + '改'); await saveAndWait();
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.dict-node-name').filter({ hasText: name + '改' }).hover();
    await page.getByRole('button', { name: '编辑' + name + '改', exact: true }).click();
    await page.waitForFunction(n => [...document.querySelectorAll('input')].some(i => i.placeholder === '请输入字典名称' && i.value === n), name + '改');
    assert(await modal().getByPlaceholder('请输入字典类型').inputValue() === run, 'Type changed unexpectedly');
    await modal().getByRole('button', { name: /^取\s*消$/ }).click(); await modal().waitFor({ state: 'hidden' });
    await page.locator('.dict-node-name').filter({ hasText: name + '改' }).click();
    return { reloadedFromBackend: true };
  });
  await check('dictionary-item-create-edit-and-label-readback', async () => {
    await page.getByRole('button', { name: '新增字典项', exact: true }).click();
    assert(await modal().getByPlaceholder('请输入字典类型').inputValue() === run, 'Wrong parent context');
    await modal().getByPlaceholder('请输入名称', { exact: true }).fill('验收选项一');
    await modal().getByPlaceholder('请输入数据值').fill('accept_one'); await saveAndWait();
    const rows = await api('/sys_dict_item/page?dictId=' + dictId + '&dictType=' + run + '&current=1&size=10');
    assert(rows.code === 0 && rows.data.list.length === 1, 'Expected exactly one own item');
    itemId = String(rows.data.list[0].dictItemId);
    const row = page.locator('.dict-items .el-table__row').filter({ hasText: '验收选项一' }); await row.waitFor();
    await row.getByRole('button', { name: '编辑', exact: true }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('input')].some(i => i.placeholder === '请输入名称' && i.value === '验收选项一'));
    await modal().getByPlaceholder('请输入名称', { exact: true }).fill('验收选项二');
    await modal().getByPlaceholder('请输入数据值').fill('accept_two'); await saveAndWait();
    const label = await api('/sys_dict_item/label/' + run);
    assert(label.code === 0 && label.data.length === 1 && label.data[0].label === '验收选项二' && label.data[0].value === 'accept_two', 'Updated label readback mismatch');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.dict-node-name').filter({ hasText: name + '改' }).click();
    await page.locator('.dict-items .el-table__row').filter({ hasText: '验收选项二' }).waitFor();
    return { refreshedRowAndLabelAPI: true };
  });
  await check('dictionary-item-cancel-delete-then-confirm', async () => {
    const row = page.locator('.dict-items .el-table__row').filter({ hasText: '验收选项二' });
    const count = report.writes.length; await row.getByRole('button', { name: /^删\s*除$/ }).click();
    await page.locator('.el-message-box').getByRole('button', { name: /^取\s*消$/ }).click();
    assert(report.writes.length === count && await row.isVisible(), 'Canceled delete changed data');
    await row.getByRole('button', { name: /^删\s*除$/ }).click(); await confirmDelete();
    await row.waitFor({ state: 'hidden' }); assert(itemDeleted, 'Own item not deleted');
    const labels = await api('/sys_dict_item/label/' + run); assert(labels.data.length === 0, 'Deleted item remains in label API');
    return { cancelDidNotWrite: true, confirmedDeleteReadback: true };
  });
  await check('dictionary-delete-clears-selected-context-and-cleanup', async () => {
    await page.locator('.dict-node-name').filter({ hasText: name + '改' }).hover();
    await page.getByRole('button', { name: '删除' + name + '改', exact: true }).click(); await confirmDelete();
    await page.getByText('请选择左侧字典查看字典项', { exact: true }).waitFor();
    assert(dictDeleted, 'Own dictionary not deleted');
    const after = await api('/sys_dict/list?dictName=' + encodeURIComponent(name)); assert(after.data.length === 0, 'Own dictionary remains');
    report.cleanup = { dictionaryAbsent: true, itemAbsent: true, existingDataModified: false };
  });
} catch (e) { report.failure = String(e).split('\n').slice(0, 4).join('\n'); console.log('FAILED', report.failure); }
finally {
  // Cleanup only IDs positively identified as belonging to this run; never bulk-delete.
  try {
    if (dictId && !dictDeleted) {
      const own = await api('/sys_dict/' + dictId);
      assert(own.data.dictType === run && own.data.dictName.startsWith(name), 'Cleanup ownership mismatch');
      const rows = await api('/sys_dict_item/page?dictId=' + dictId + '&dictType=' + run + '&current=1&size=10');
      for (const row of rows.data.list) {
        assert(row.name.startsWith('验收选项'), 'Unexpected data in dedicated dictionary');
        itemId = String(row.dictItemId); await api('/sys_dict_item/' + itemId, 'DELETE'); assert(itemDeleted, 'Cleanup item failed');
      }
      itemDeleted = true; await api('/sys_dict/' + dictId, 'DELETE'); assert(dictDeleted, 'Cleanup dictionary failed');
      const after = await api('/sys_dict/list?dictName=' + encodeURIComponent(name));
      report.cleanup = { dictionaryAbsent: after.data.length === 0, itemAbsent: true, existingDataModified: false, fallback: true };
    }
  } catch (e) { report.cleanup.error = String(e).split('\n')[0]; }
  await Promise.allSettled(pending); report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, process.env.REPORT_NAME || 'live-dictionary.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ checks: report.checks, writeCount: report.writes.length, cleanup: report.cleanup, pageErrors: report.pageErrors, failure: report.failure }));
  await page.close(); browser._connection.close(); process.exit(report.failure || report.cleanup.error ? 1 : 0);
}
