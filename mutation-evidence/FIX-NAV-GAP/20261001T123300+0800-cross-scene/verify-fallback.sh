#!/bin/sh
# 验证第四条兜底：两轮 gate + 一轮 strict，逐轮压成指标行。
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
CLI=/Applications/wechatwebdevtools.app/Contents/MacOS/cli
DIST=/Users/yang/Desktop/Projects/emab/weapp-dist
run_round() {
  mode="$1"; tag="$2"
  echo "=== $tag start=$(date '+%T')"
  pnpm "e2e:$mode" > "/tmp/navgap/vf-$tag.log" 2>&1
  rc=$?
  if grep -q "启动开发者工具自动化连接 超时" "/tmp/navgap/vf-$tag.log"; then
    echo "--- launch 卡死，关窗重试"
    "$CLI" close --project "$DIST" >/dev/null 2>&1
    sleep 30
    pnpm "e2e:$mode" > "/tmp/navgap/vf-$tag.log" 2>&1
    rc=$?
  fi
  echo "=== $tag exit=$rc end=$(date '+%T')"
  node /tmp/navgap/tally.mjs "/tmp/navgap/vf-$tag.log" "$tag" >> /tmp/navgap/verify-tally.jsonl
  grep -cE "页面内导航迟到落定|页面内导航重发后才落定" "/tmp/navgap/vf-$tag.log" | sed "s/^/$tag 第四条兜底救回次数=/"
  sleep 12
}
run_round gate g1
run_round gate g2
run_round strict s1
echo ALL_DONE $(date '+%T')
