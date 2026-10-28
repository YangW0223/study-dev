import {browserSuite,createPage,harness,open,checkCase,waitUntil,assert,detail,dir} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const target=path.dirname(fileURLToPath(import.meta.url));
await browserSuite('image-draft-before',async({browser,report})=>{
const {page,control}=await createPage(browser,report);control.rules=[{path:'/content/A',data:{...detail('A'),coverImage:'https://invalid.test/original-cover.png'}},{path:'/content',method:'PUT',mode:'error'}];
await harness(page,'Content');await open(page,'openDialog','A');
await checkCase(report,page,'remove-cover-failed-save-must-not-delete-file',async()=>{
await page.locator('.el-dialog input[placeholder="请输入标题"]').waitFor();
await page.evaluate(()=>{window.vm=window.qa.getInstance().$.setupState;window.img=window.vm.uploadImgRef.$.setupState;window.img.onDelete(window.img.fileList[0]);});
assert(await page.evaluate(()=>window.vm.form.coverImage===''),'封面引用未移除');
await page.evaluate(()=>window.vm.clickConfirm());
assert(report.requests.filter(r=>r.path.startsWith('/sys_file/batch_name/')&&r.method==='DELETE').length===0,'内容保存失败前已删除旧图片');
});});
fs.copyFileSync(path.join(dir,'image-draft-before.json'),path.join(target,'before.json'));
