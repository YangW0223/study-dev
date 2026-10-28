# back 客户 Logo 恢复（BF-117）

2026-10-28，用户明确要求恢复客户决定的 Logo，并让浏览器 favicon 使用菜单左上角同一图标。从品牌变更 369d15a 的父版本恢复 src/assets/logo-mini.svg；index.html 直接引用该 SVG，移除蓝书本 public/favicon.svg。

browser.mjs 在隔离 Vite 8903／Chrome 中加载真实布局，展开后点击折叠，左上角图片与 head favicon 请求均 HTTP 200、路径相同、内容与 git 中原客户 SVG 完全一致。result.json 记录散列，customer-logo.png 为实际截图；没有真实业务写入，浏览器自身标签栏外观仍待用户复核。

pnpm build 通过（build.log）；当前构建插件生成 dist.zip 后移除 dist，已直接读取 zip 的 dist/index.html 和 favicon 指向资源，build-result.json 的散列与原图一致。最初尝试读取 dist/index.html 时不存在，改查真实 zip 产物，未把未存在的文件当作已验证。全量 check.log 28 文件／214 条通过。
