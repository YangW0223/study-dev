# back 知识图谱绘制异常补充验证（2026-10-28）

补充原 UI 图谱异常分支，不修改知识管理布局或源码。真实 G6 Graph.prototype.render 受控拒绝，页面显示“知识图谱加载失败”与重试；恢复原绘制函数后重试生成 Canvas；绘制等待时真正卸载 app，再拒绝绘制 Promise，不追加运行时错误。

result.json 三项全部通过，0 页面异常／业务写入。message-expectation-fixture-failed.json 保留首次错误期待具体异常文案的报告；产品原约定展示通用加载失败，纠正断言后通过，没有为通过脚本改变提示或绘制行为。
