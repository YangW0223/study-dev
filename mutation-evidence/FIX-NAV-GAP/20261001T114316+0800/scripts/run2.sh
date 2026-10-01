#!/bin/sh
# 间隔阶梯第二批：一次 launch 跑同腿 3 个样本，收尾保留 IDE 窗口（E2E_KEEP_WINDOW=1）。
# 上一批 5 次 launch 卡了 2 次（automator.launch 180s 超时），关窗再重开就是卡死来源。
# launch/场景失败时先 cli close 清掉半开窗口，再走下一轮，避免下一轮撞同一个死窗。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
CLI=/Applications/wechatwebdevtools.app/Contents/MacOS/cli
DIST=/Users/yang/Desktop/Projects/emab/weapp-dist
BATCH=20261001T0930

for leg in 600 21000 1500 3000 6000; do
  for round in 1 2; do
    echo "=== leg=$leg round=$round start=$(date +%T) ==="
    E2E_KEEP_WINDOW=1 NAV_GAP_MS=$leg NAV_GAP_TRIALS=3 NAV_GAP_BATCH=$BATCH-r$round \
      pnpm e2e -- --only=02 --probe=probes/nav-gap-ladder.mjs \
      > "/tmp/navgap/v2-$leg-$round.log" 2>&1
    rc=$?
    echo "=== leg=$leg round=$round exit=$rc end=$(date +%T) ==="
    if [ "$rc" -ne 0 ]; then
      echo "--- 本轮非零退出：先关窗清半开状态"
      "$CLI" close --project "$DIST" > /dev/null 2>&1
      sleep 25
    else
      sleep 10
    fi
  done
done

echo "ALL_DONE $(date +%T)"
