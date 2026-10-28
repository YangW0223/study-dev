import {browserSuite, createPage, checkCase, assert, waitUntil, permissions, origin, dir, fulfill, harness, open} from '../../BACK-UI-PENDING-VERIFICATION/20261028T095844/base.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const target=path.dirname(fileURLToPath(import.meta.url));
const setChecked=async(input,checked)=>{if(await input.isChecked()!==checked)await input.locator('..').click();};
const menus=[{id:'course',name:'课程管理',children:[{id:'knowledge',name:'知识管理',children:[{id:'view',name:'查看'},{id:'add',name:'新增'}]},{id:'question',name:'题目管理'}]},{id:'system',name:'系统管理'}];
await browserSuite('role-permission-after',async({browser,report})=>{
  const {page,control}=await createPage(browser,report,{perms:[...permissions,'sys_role_auth']});
  const ids={path:'/sys_role/menu_ids/A',data:['course','knowledge','view']};
  control.rules=[{path:'/sys_menu/tree',data:menus},ids,{path:'/sys_role/menu',method:'PUT',mode:'hold'}];
  await page.goto(origin+'/admin/role',{waitUntil:'networkidle'});
  const launch=async()=>{await page.getByRole('button',{name:/授\s*权/}).first().click();await waitUntil(async()=>!await panel().getByRole('button',{name:/确\s*认/}).isDisabled(),'权限加载未就绪');};
  const panel=()=>page.locator('.el-dialog:visible').last();
  const row=name=>panel().locator('.el-tree-node__content').filter({has:page.getByText(name,{exact:true})});
  const cb=name=>row(name).locator('input[type=checkbox]');
  const half=async name=>await row(name).locator('.el-checkbox__input').evaluate(e=>e.classList.contains('is-indeterminate'));
  const bulk=()=>panel().locator('.head-container-header-dropdown input[type=checkbox]');
  const search=()=>panel().getByPlaceholder('请输入菜单名称');
  await launch();
  await checkCase(report,page,'stored-ancestors-render-half-without-selecting-siblings',async()=>{
    await panel().getByRole('button',{name:'全部展开',exact:true}).click();
    assert(await half('课程管理')&&await half('知识管理'),'祖先未半选');
    assert(await cb('查看').isChecked()&&!await cb('新增').isChecked()&&!await cb('题目管理').isChecked(),'半选祖先导致额外授权');
    assert(await panel().locator('.permission-help').count()===0,'已移除说明仍显示');
    await cb('新增').waitFor({state:'attached'});
    await page.waitForTimeout(300);
    await page.screenshot({path:path.join(target,'desktop-half.png')});
  });
  await checkCase(report,page,'parent-selects-all-and-child-changes-parent-state',async()=>{
    await setChecked(cb('课程管理'),true);
    assert(await cb('查看').isChecked()&&await cb('新增').isChecked()&&await cb('题目管理').isChecked(),'父级未联动子级');
    await setChecked(cb('新增'),false);
    assert(await half('知识管理')&&await half('课程管理'),'子级部分选中未半选');
    await setChecked(cb('新增'),true);
    assert(await cb('知识管理').isChecked()&&await cb('课程管理').isChecked(),'子级全选未恢复父级全选');
    await setChecked(cb('系统管理'),true);
    assert(await bulk().isChecked(),'手动选齐后顶部全选未同步');
  });
  await checkCase(report,page,'filtered-leaf-uncheck-keeps-other-grants',async()=>{
    await search().fill(' 查看 ');
    assert(await panel().getByText('全选匹配项',{exact:true}).isVisible(),'搜索批量范围名称不明确');
    await setChecked(bulk(),false);
    await search().fill('');
    assert(!await cb('查看').isChecked()&&await cb('新增').isChecked()&&await cb('题目管理').isChecked()&&await cb('系统管理').isChecked(),'搜索取消影响了其他权限');
    assert(await half('课程管理')&&await half('知识管理'),'搜索取消后祖先未半选');
  });
  await checkCase(report,page,'filtered-parent-cascades-within-branch-and-keeps-siblings',async()=>{
    await search().fill('知识管理');
    await setChecked(bulk(),true);
    await setChecked(bulk(),false);
    await search().fill('');
    assert(!await cb('知识管理').isChecked()&&!await cb('查看').isChecked()&&!await cb('新增').isChecked(),'搜索父级未联动清除子级');
    assert(await cb('题目管理').isChecked()&&await cb('系统管理').isChecked()&&await half('课程管理'),'其他分支授权丢失');
  });
  await checkCase(report,page,'no-match-disables-bulk-and-does-not-clear-grants',async()=>{
    await search().fill('没有这个菜单');
    assert(await bulk().isDisabled(),'无匹配仍可全选');
    await search().fill('');
    assert(await cb('题目管理').isChecked()&&await cb('系统管理').isChecked(),'无匹配清掉已有授权');
  });
  await checkCase(report,page,'save-includes-half-ancestors-and-reopen-preserves-half',async()=>{
    await panel().getByRole('button',{name:/确\s*认/}).click();
    await waitUntil(()=>control.held.length===1,'未捕获保存请求');
    const request=control.held.shift();
    assert(request.body.roleId==='A','保存角色错误');
    assert(JSON.stringify([...request.body.menuIds].sort())===JSON.stringify(['course','question','system']),'保存遗漏半选祖先或多授权 '+JSON.stringify(request.body));
    ids.data=request.body.menuIds;
    await fulfill(request,'fixture-saved');
    await panel().waitFor({state:'hidden'}).catch(()=>{});
    await launch();
    await panel().getByRole('button',{name:'全部展开',exact:true}).click().catch(()=>{});
    assert(await half('课程管理')&&!await cb('查看').isChecked()&&!await cb('新增').isChecked(),'保存重开把半选祖先变为全选');
  });
  await checkCase(report,page,'expand-collapse-buttons-follow-actual-tree',async()=>{
    await panel().getByRole('button',{name:'全部折叠',exact:true}).click();
    assert(await panel().getByRole('button',{name:'全部折叠',exact:true}).isDisabled(),'已折叠仍可全部折叠');
    await row('课程管理').locator('.el-tree-node__expand-icon').click();
    assert(!await panel().getByRole('button',{name:'全部折叠',exact:true}).isDisabled(),'手动展开未更新按钮');
    await panel().getByRole('button',{name:'全部展开',exact:true}).click();
    assert(await panel().getByRole('button',{name:'全部展开',exact:true}).isDisabled(),'已展开仍可全部展开');
  });
  for(const [width,height] of [[360,640],[700,600],[1440,900]]){
    await checkCase(report,page,`dialog-controls-fit-${width}`,async()=>{
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      for(const locator of [panel(),search(),bulk(),panel().getByRole('button',{name:/确\s*认/})]){
        const box=await locator.boundingBox();
        assert(box&&box.x>=0&&box.x+box.width<=width+1,'横向越界 '+JSON.stringify(box));
      }
      const confirmBox=await panel().getByRole('button',{name:/确\s*认/}).boundingBox();
      assert(confirmBox.y+confirmBox.height<=height,'确认按钮超出视口');
      if(width===360)await page.screenshot({path:path.join(target,'mobile-half.png')});
    });
  }
  await checkCase(report,page,'dark-theme-permission-controls',async()=>{
    await page.evaluate(()=>{document.documentElement.classList.add('dark');document.documentElement.setAttribute('data-theme','dark');});
    await page.waitForTimeout(300);
    const background=await panel().evaluate(e=>getComputedStyle(e).backgroundColor);
    assert(background!=='rgb(255, 255, 255)','未实际启用深色主题 '+background);
    assert(await half('课程管理'),'深色模式半选丢失');
    await page.screenshot({path:path.join(target,'dark-half.png')});
  });
  const other=await createPage(browser,report);
  other.control.rules=[{path:'/sys_menu/tree',data:menus}];
  await checkCase(report,other.page,'other-picker-still-supports-independent-checking',async()=>{
    await harness(other.page,'QueryTree',{checkStrictly:true});
    await setChecked(other.page.locator('.el-tree-node__content').filter({has:other.page.getByText('课程管理',{exact:true})}).locator('input[type=checkbox]'),true);
    const selected=await other.page.evaluate(()=>window.qa.getInstance().getCheckedNodes().map(n=>n.id));
    assert(JSON.stringify(selected)===JSON.stringify(['course']),'其他调用方独立勾选被改变');
  });
});
fs.renameSync(path.join(dir,'role-permission-after.json'),path.join(target,'after.json'));
