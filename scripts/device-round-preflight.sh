#!/usr/bin/env bash
# 真机回归轮的前置自检（只读，不写任何数据、不 kill 任何进程）
#
# 用法：  bash study-dev/scripts/device-round-preflight.sh
#         STUDENT_MOBILE=138xxx bash study-dev/scripts/device-round-preflight.sh   # 顺带查当天批次形态
#
# 为什么要脚本：2026-09-28～29 连着吃过三类亏，全部都能在开跑前 30 秒查出来 ——
#   ① 手机挂着**旧开发版**（时间戳新、内容陈旧，见 weapp/AGENTS.md「静默陈旧」）；
#   ② 本机 IP 漂移导致包里烧的是死地址（DHCP，重跑 pnpm build:weapp:device 即可）；
#   ③ 两边登的**不是同一个学员**（RV-5 那次顶替永远不生效；本轮 again 需要按手机号反查 student_id）。
# 判据一律落在**产物字面量**上，不落在 mtime 上。

set -uo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)     # 工作区根（emab/）
WEAPP="${ROOT}/weapp"
DBP=${MYSQL_ROOT_PASSWORD:-R7czTnCHYmpoe36x}  # dev 口令，取自 study-biz/application-dev.yml
FAIL=0
ok()   { printf '  [OK]   %s\n' "$1"; }
warn() { printf '  [WARN] %s\n' "$1"; }
bad()  { printf '  [FAIL] %s\n' "$1"; FAIL=$((FAIL+1)); }

echo "== 1. 后端与容器 =="
if curl -sf -o /dev/null --max-time 5 http://localhost:2097/v3/api-docs; then
  ok "dev 后端在线（/v3/api-docs 200），PID=$(lsof -nP -iTCP:2097 -sTCP:LISTEN -t | head -1) 起于 $(lsof -nP -iTCP:2097 -sTCP:LISTEN -t | head -1 | xargs -I{} ps -p {} -o lstart= | tr -s ' ')"
else
  bad "后端没起来或 /v3/api-docs 不可达 —— 本轮全部卡片都不能开跑"
fi
# 手机走局域网访问，必须监听 *:2097 而不是只 127.0.0.1
if lsof -nP -iTCP:2097 -sTCP:LISTEN 2>/dev/null | grep -qF '*:2097'; then
  ok "监听 *:2097（手机可达）"
else
  bad "后端没有监听所有网卡，手机访问不到"
fi
UP=$(docker ps --format '{{.Names}}' 2>/dev/null | tr '\n' ' ')
for c in study-mysql study-redis study-minio study-milvus; do
  case " ${UP} " in *" $c "*) ok "容器 $c 在跑";; *) bad "容器 $c 没在跑";; esac
done

echo "== 2. 本机 IP 与包内烧的地址是否一致 =="
IP=$(ifconfig | awk '/inet /{print $2}' | grep -v '^127\.' | grep '^192\.168\.' | head -1)
[ -n "${IP}" ] && ok "当前局域网 IP=${IP}（手机必须连同一个 Wi-Fi/同一路由）" || bad "取不到 192.168.x 地址"
BURNED=$(grep -rho "http://192\.168\.[0-9]*\.[0-9]*:2097" "${WEAPP}/dist"/*.js 2>/dev/null | sort -u | tr '\n' ' ')
if [ -z "${BURNED}" ]; then
  bad "weapp/dist 里查不到局域网 API_BASE —— 包没打或打的是占位地址，先跑 pnpm build:weapp:device"
elif [ -n "${IP}" ] && ! printf '%s' "${BURNED}" | grep -qF "${IP}"; then
  bad "包内地址 (${BURNED}) ≠ 当前 IP (${IP}) → DHCP 漂了，重跑 pnpm build:weapp:device 再出码"
else
  ok "包内 API_BASE 与当前 IP 一致：${BURNED}"
fi

echo "== 3. 包新鲜度：按字面量核，不看时间戳 =="
# 中文串在产物里是 \uXXXX 转义，所以判据一律挑 ASCII 字面量
check_literal() {
  local lit="$1" desc="$2"
  if grep -rq -- "${lit}" "${WEAPP}/dist" --include='*.js' 2>/dev/null; then
    ok "含「${desc}」的字面量 ${lit}"
  else
    bad "缺「${desc}」的字面量 ${lit} —— 包是旧的或增量构建没吃到（按 AGENTS.md 只清自己那个桶后重打）"
  fi
}
check_literal "request:fail idle timeout" "BF-036 空闲看门狗"
check_literal "focusChapterId" "BF-033 图谱点节跳详情"
check_literal "MODULE_CONTINUE_GUARD_MS\|advanceInFlight" "BF-010 防误触守卫"
ls -l "${WEAPP}/dist/app.js" 2>/dev/null | awk '{print "        （参考）dist/app.js mtime = "$6" "$7" "$8" —— 只作参考，不作判据"}'

echo "== 4. 图片源站（RV-2 那一格要用） =="
if [ -n "${IP}" ]; then
  CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://${IP}:9001/" 2>/dev/null)
  case "${CODE}" in 403|200) ok "MinIO 经局域网可达（${IP}:9001 → ${CODE}；403 是匿名访问的正常响应）";; *) bad "MinIO 局域网不可达（${CODE}）";; esac
fi

echo "== 5. 登的是哪个账号（本轮必须写回台账） =="
if [ -n "${STUDENT_MOBILE:-}" ]; then
  SID=$(docker exec study-mysql mysql -uroot -p"${DBP}" -N -e \
    "select concat(student_id,'|',knowledge_level) from study_system.student_info where mobile='${STUDENT_MOBILE}';" 2>/dev/null | head -1)
  [ -n "${SID}" ] && ok "STUDENT_MOBILE → student_id|level = ${SID}（设备号与测试号是两个学员，别混）" \
    || bad "按手机号查不到学员 —— 先确认这是库里的号，不要带着身份不明的会话开跑"
  docker exec study-mysql mysql -uroot -p"${DBP}" --default-character-set=utf8mb4 -N -e \
    "select concat('        当天批次: ',question_classify,' × ',count(*),' 批 / ',coalesce(sum(do_question_count),0),' 题')
       from study_system.do_question_result_info
      where student_id=(select student_id from study_system.student_info where mobile='${STUDENT_MOBILE}')
        and date(create_time)=curdate() group by question_classify;" 2>/dev/null \
    || warn "当天批次查不动（不影响开跑，只影响 RV-12 的对照基线）"
  echo "        RV-12 的判据要求「当天只做过模块练习」；上面若出现 knowledge_point 就需要换日期或换号"
else
  warn "没传 STUDENT_MOBILE：跳过账号核对（RV-12/RV-16/RV-17 的写库影响都要记在具体学员身上，建议传）"
fi

echo
if [ "$FAIL" -eq 0 ]; then
  echo "前置自检通过 —— 按 真机回归清单.md §3a 的顺序开跑（本轮：RV-12 → RV-16 → RV-17）"
else
  echo "前置自检有 $FAIL 项不通过 —— 先修再跑，否则整轮结论作废（§4 第 3 条的三层排除）"
fi
exit $((FAIL>0))
