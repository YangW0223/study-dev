import { browserSuite, createPage, checkCase, waitUntil, assert, dir, origin } from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const target = path.dirname(fileURLToPath(import.meta.url));
const statuses = [['waiting', '待上传'], ['uploading', '上传中'], ['paused', '已暂停'], ['merging', '处理中'], ['completed', '已完成'], ['canceled', '已取消'], ['failed', '失败']];
await browserSuite('video-task-status-options', async ({ browser, report }) => {
  const { page, control } = await createPage(browser, report);
  control.rules.push({ path: '/sys_dict_item/label/task_status', data: [] });
  report.taskQueries = [];
  await page.route('**/api/video_upload_task/page*', async route => {
    const req = route.request(); assert(req.method() === 'GET', 'Only read task data');
    const u = new URL(req.url());
    const status = u.searchParams.get('taskStatus') || 'completed';
    report.taskQueries.push(Object.fromEntries(u.searchParams));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ code: 0, data: { list: [{ taskId: 'status-fixture', videoName: '状态筛选验证1028', taskStatus: status, uploadMode: 'single', fileSize: 1024, partCount: 1, uploadedChunks: 1 }], total: 1 } }) });
  });
  await page.goto(origin + '/course/video', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^查看上传任务/ }).click();
  const drawer = page.locator('.upload-tasks-drawer');
  await drawer.locator('.el-table__row').waitFor();
  const select = drawer.locator('.el-form-item').filter({ hasText: '任务状态' }).locator('.el-select');
  await checkCase(report, page, 'seven-chinese-options-and-query-values-with-empty-dictionary', async () => {
    await select.click();
    const options = page.getByRole('option');
    await options.first().waitFor();
    await page.waitForTimeout(350);
    assert(await options.count() === 7, 'Missing upload state options');
    await page.screenshot({ path: path.join(target, 'status-options-desktop.png') });
    await page.keyboard.press('Escape');
    for (const [value, label] of statuses) {
      await select.click();
      await page.getByRole('option', { name: label, exact: true }).click();
      const previous = report.taskQueries.length;
      await drawer.locator('.list-query-buttons').getByRole('button', { name: /^刷\s*新$/ }).click();
      await waitUntil(() => report.taskQueries.length > previous && report.taskQueries.at(-1).taskStatus === value, 'Query did not use ' + value);
      await waitUntil(async () => (await drawer.locator('.el-table__row .el-tag').textContent())?.trim() === label, 'Table label mismatches filter ' + label);
    }
    const previous = report.taskQueries.length;
    await drawer.locator('.list-query-buttons').getByRole('button', { name: /^重\s*置$/ }).click();
    await waitUntil(() => report.taskQueries.length > previous && !report.taskQueries.at(-1).taskStatus, 'Reset retains state filter');
    assert((await select.textContent()).includes('请选择任务状态'), 'Reset did not clear selected label');
    assert(!report.requests.some(r => r.path === '/sys_dict_item/label/task_status'), 'Unneeded task dictionary request');
    return { options: statuses, filteredRequests: report.taskQueries.length, taskDictionaryRequests: 0 };
  });
  await checkCase(report, page, 'mobile-dark-state-options-fit-and-select', async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => { document.documentElement.classList.add('dark'); document.documentElement.setAttribute('data-theme', 'dark'); });
    await page.waitForTimeout(350);
    await select.click();
    const option = page.getByRole('option', { name: '已完成', exact: true });
    await option.waitFor();
    await page.waitForTimeout(350);
    const rect = await page.locator('.el-select-dropdown:visible').boundingBox();
    assert(rect && rect.x >= 0 && rect.x + rect.width <= 361, 'Dropdown exceeds viewport');
    await page.screenshot({ path: path.join(target, 'status-options-mobile-dark.png') });
    await option.click();
    assert((await select.textContent()).includes('已完成'), 'Mobile selection failed');
    return { dropdown: rect, selectedLabel: '已完成' };
  });
});
fs.copyFileSync(path.join(dir, 'video-task-status-options.json'), path.join(target, 'browser.json'));
