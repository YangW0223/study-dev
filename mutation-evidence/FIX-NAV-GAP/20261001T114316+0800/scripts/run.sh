#!/bin/sh
# 控制跳转间隔阶梯：一次进程一条腿一个样本，串行跑（IDE 与 ../weapp-dist 是单点资源）。
# 顺序刻意先跑两端（600 / 21000），拐点趋势先立住，再补中间档。
# 600 档只补 5 次：smoke 那次（gap 实测 624ms，degrade=1）已经是本腿的第一个有效样本。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
mkdir -p /tmp/navgap

for leg in 600 21000 1500 3000 6000; do
  count=6
  [ "$leg" = 600 ] && count=5
  for i in 1 2 3 4 5 6; do
    [ "$i" -gt "$count" ] && break
    echo "=== leg=$leg trial=$i start=$(date +%T) ==="
    NAV_GAP_MS=$leg NAV_GAP_TRIAL=$leg-$i \
      pnpm e2e -- --only=02 --probe=probes/nav-gap-ladder.mjs \
      > "/tmp/navgap/$leg-$i.log" 2>&1
    echo "=== leg=$leg trial=$i exit=$? end=$(date +%T) ==="
  done
done

echo "ALL_DONE $(date +%T)"
