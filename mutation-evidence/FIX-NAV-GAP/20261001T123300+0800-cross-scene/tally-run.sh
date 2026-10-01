#!/bin/sh
# 再攒 4 轮完整门禁，每轮压成一行指标进 tally.jsonl；launch 卡死则关窗重试一次。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
CLI=/Applications/wechatwebdevtools.app/Contents/MacOS/cli
DIST=/Users/yang/Desktop/Projects/emab/weapp-dist
for r in 1 2 3 4; do
  echo "=== round=$r start=$(date +%T)"
  pnpm e2e:gate > "/tmp/navgap/g4-$r.log" 2>&1
  rc=$?
  if grep -q "启动开发者工具自动化连接 超时" "/tmp/navgap/g4-$r.log"; then
    echo "--- launch 卡死，关窗重试"
    "$CLI" close --project "$DIST" >/dev/null 2>&1
    sleep 30
    pnpm e2e:gate > "/tmp/navgap/g4-$r.log" 2>&1
    rc=$?
  fi
  node /tmp/navgap/tally.mjs "/tmp/navgap/g4-$r.log" "g4-$r" >> /tmp/navgap/tally.jsonl
  echo "=== round=$r exit=$rc end=$(date +%T)"
  sleep 12
done
echo ALL_DONE $(date +%T)
