#!/bin/sh
# 把「间隔毫秒」换算成「上一条业务导航是否落定」这条判据：600 / 1000 / 1500 三档细量。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
CLI=/Applications/wechatwebdevtools.app/Contents/MacOS/cli
DIST=/Users/yang/Desktop/Projects/emab/weapp-dist
BATCH=settle-20261001
for leg in 600 1500 1000; do
  for round in 1 2; do
    echo "=== leg=$leg round=$round start=$(date +%T) ==="
    E2E_KEEP_WINDOW=1 NAV_GAP_MS=$leg NAV_GAP_TRIALS=3 NAV_GAP_BATCH=$BATCH-r$round \
      pnpm e2e -- --only=02 --probe=probes/nav-gap-ladder.mjs \
      > "/tmp/navgap/v3-$leg-$round.log" 2>&1
    rc=$?
    echo "=== leg=$leg round=$round exit=$rc end=$(date +%T) ==="
    if [ "$rc" -ne 0 ]; then "$CLI" close --project "$DIST" >/dev/null 2>&1; sleep 25; else sleep 8; fi
  done
done
echo "ALL_DONE $(date +%T)"
