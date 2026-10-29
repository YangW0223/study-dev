# BACK 知识目录长标题（2026-10-29，UI90／BF-153）

用户截图询问标题过长处理。原CSS已有单行ellipsis和原生title，测量发现自定义行width100%加上展开箭头，使更多按钮超出行边缘24px；不能将根因简单描述为没有省略号。

- [before.json](before.json)：更多右边缘573、内容行右边缘549，超出24px。
- [after.json](after.json)：同一几何条件通过。[extra.json](extra.json)：300px目录、260px最窄、360px手机、更多菜单新增节、只读权限5项通过。
- [局部预览](directory-preview.png)、[桌面](directory-300.png)、[最窄](directory-260.png)、[手机](directory-mobile.png)已目视检查。
- [check.log](check.log)：Node24全量54文件／347条通过；纯局部CSS没有新增镜像单测。
- [extra-fixture-first.json](extra-fixture-first.json)保留初次只读断言误判：v-auths隐藏按钮仍可能存在DOM，最终按实际可见性判断；展开动画完成后再保存稳定截图。

只改知识管理details/index.vue自定义行剩余宽度和右侧防压缩，原原生title悬停全文、单行省略、字段、节点操作和权限保持。公共QueryTree其他使用处不受影响。

独立8911、全部API拦截，0页面异常／0真实写入。用户实际目录视觉待验，未提交／部署。
