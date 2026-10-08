#!/bin/bash
# BF-041 修法定稿后的第一轮 `--strict` 整轮验收（23 场景、逐场景隔离 ⇒ 23 次 launch）。
# 判据两条：① 结果本身（通过/失败/DATA/缺口/族计数）；② **打完汇总后进程自己退不退** ——
# 当初挂 1h56m 的就是"跑完但 strict 未过 ⇒ 走正常返回码路径"这条，现在它才第一次被定稿字节覆盖。
# 用 nohup 脱离，不绑在任何调用方的超时上。
set -u
cd /Users/yang/Desktop/Projects/emab/weapp || exit 1
set -a
. ./.env.e2e.local
set +a
export PATH="$HOME/.docker/bin:$PATH"

LOG=/tmp/mut/strict-round.log
WIT=/tmp/mut/strict-witness.log
: >"$LOG"
: >"$WIT"
START=$(date +%s)

snap() {
  {
    echo "--- $(date '+%H:%M:%S') $1"
    pgrep -fl "scripts/e2e/run.mjs" 2>/dev/null || echo "    无 run.mjs"
    pgrep -fl "MacOS/cli auto" 2>/dev/null || echo "    无 cli auto 父链"
    pgrep -fl "js/common/cli/index.js auto" 2>/dev/null | sed 's/^/    代理: /' || echo "    无自动化代理"
    stat -f "    产物哨兵 %Sm %N" -t "%Y-%m-%d %H:%M:%S" ../weapp-dist/app.js 2>/dev/null
  } >>"$WIT"
}

snap "开跑前"
pnpm e2e -- --strict >>"$LOG" 2>&1 &
RUNPID=$!
echo "wrapper pnpm pid=${RUNPID} start=$(date '+%H:%M:%S')" >>"$WIT"

DONE_AT=""
RC=""
while :; do
  NOW=$(date +%s)
  ELAPSED=$((NOW - START))
  if [ $ELAPSED -ge 2400 ]; then
    echo "WATCHDOG：整轮超 2400s 未结束" >>"$WIT"
    snap "超时 2400s"
    kill -TERM "$RUNPID" 2>/dev/null
    RC=124
    break
  fi
  if [ -z "$DONE_AT" ] && grep -qa "合计 " "$LOG"; then
    DONE_AT=$NOW
    echo "汇总行已落盘（第 ${ELAPSED}s），起 120s 排空窗口" >>"$WIT"
    snap "汇总行出现时"
  fi
  if ! kill -0 "$RUNPID" 2>/dev/null; then
    wait "$RUNPID"
    RC=$?
    if [ -n "$DONE_AT" ]; then
      echo "进程已自行退出：EXIT=${RC}，总耗时 ${ELAPSED}s，汇总行后 $((NOW - DONE_AT))s" >>"$WIT"
    else
      echo "进程退出但没见到汇总行：EXIT=${RC}，总耗时 ${ELAPSED}s（前置/校准中止？）" >>"$WIT"
    fi
    break
  fi
  if [ -n "$DONE_AT" ] && [ $((NOW - DONE_AT)) -ge 120 ]; then
    echo "收尾未自愈：汇总行之后 120s 进程仍在 ⇒ BF-041 这条路径没修好" >>"$WIT"
    snap "汇总后 120s"
    pkill -TERM -P "$RUNPID" 2>/dev/null
    kill -TERM "$RUNPID" 2>/dev/null
    RC=125
    break
  fi
  sleep 10
done

sleep 3
snap "结束后 3s"
echo "EXIT=${RC} elapsed=$(( $(date +%s) - START ))s" >>"$LOG"
