#!/bin/sh
# 验收：连跑 3 轮完整 --strict，任一轮红就停止累计并保留日志。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
CLI=/Applications/wechatwebdevtools.app/Contents/MacOS/cli
DIST=/Users/yang/Desktop/Projects/emab/weapp-dist
for r in 1 2 3; do
  echo "=== strict-$r start=$(date '+%T')"
  pnpm e2e:strict > "/tmp/navgap/acc-strict-$r.log" 2>&1
  rc=$?
  if grep -q "启动开发者工具自动化连接 超时" "/tmp/navgap/acc-strict-$r.log"; then
    "$CLI" close --project "$DIST" >/dev/null 2>&1; sleep 30
    pnpm e2e:strict > "/tmp/navgap/acc-strict-$r.log" 2>&1; rc=$?
  fi
  echo "=== strict-$r exit=$rc end=$(date '+%T')"
  node /tmp/navgap/tally.mjs "/tmp/navgap/acc-strict-$r.log" "strict-$r" >> /tmp/navgap/accept-tally.jsonl
  grep -cE "页面内导航迟到落定|页面内导航重发后才落定" "/tmp/navgap/acc-strict-$r.log" | sed "s/^/strict-$r 第四条兜底触发=/"
  [ "$rc" -ne 0 ] && echo "--- strict-$r 未过，继续跑但单独标记"
  sleep 10
done
echo ALL_DONE $(date '+%T')
