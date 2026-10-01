#!/usr/bin/env bash
# D：模块练习「逐题提交 → 提交报告 → 落库后读回」的 MySQL 对账 IT。
#
# 起一个只服务于本次测试的独立 MySQL 8（动态端口、随机 root 口令、不挂 dev 数据卷），
# 从仓库自带的 sql/ 重建表结构，然后用环境变量把连接传给 IT。
# 缺 Docker 或缺变量一律直接失败，绝不回连 dev 库（application-dev.yml 指向 study-mysql:3307）。
#
# 用法：bash scripts/test-report-mysql.sh [-o] [其他 Maven 选项]
#   -o 透传给 Maven（离线复用本地仓库缓存）
#
# 重建表结构用两步：sql/study_system.schema.sql.gz（基线 30 表）+ sql/2026*.sql 迁移。
# 迁移**必须按 D 序号**执行而不是文件名时间序：20260819_d28 要 `after cover_image`，
# 而 cover_image 是 20260819_d8 才加的，按文件名排序 d28 会排在 d8 前面直接报错。
# 2026-09-26 实测：D 序号序 0 失败、36 张表，且与运行中的 dev 库结构逐字段一致（只差 AUTO_INCREMENT）。
set -euo pipefail

project_dir="/Users/yang/Desktop/Projects/emab/study"
mysql_image="${STUDY_TEST_MYSQL_IMAGE:-mysql:8}"
database="${STUDY_TEST_MYSQL_DATABASE:-study_system}"
container_id=""
root_password="it-$RANDOM$RANDOM"

cleanup() {
  if [[ -n "$container_id" ]]; then
    docker rm -f "$container_id" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

command -v docker >/dev/null
command -v mvn >/dev/null
docker info >/dev/null

cd "$project_dir"

container_id="$(docker run -d --rm -p 127.0.0.1::3306 \
  -e MYSQL_ROOT_PASSWORD="$root_password" \
  -e TZ=Asia/Shanghai \
  "$mysql_image" --character-set-server=utf8mb4 --collation-server=utf8mb4_general_ci)"

echo "waiting for isolated mysql ($mysql_image) ..."
ready=false
for ((attempt = 0; attempt < 90; attempt++)); do
  if docker exec "$container_id" mysqladmin ping -h127.0.0.1 -uroot -p"$root_password" \
      --silent >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "独立 MySQL 未在 180 秒内就绪，容器：$container_id" >&2
  exit 1
fi

mysql_address="$(docker port "$container_id" 3306/tcp)"
mysql_port="${mysql_address##*:}"
echo "isolated mysql 127.0.0.1:${mysql_port} container ${container_id}（退出即删除，不挂 dev 数据卷）"

# 基线结构：dump 里自带 CREATE DATABASE study_system / USE，因此库名与生产一致
gunzip -c sql/study_system.schema.sql.gz \
  | docker exec -i "$container_id" sh -c "exec mysql -uroot -p'$root_password' --default-character-set=utf8mb4" \
  >/dev/null 2>&1

# 迁移：按 D 序号，而不是文件名时间序
for migration in $(ls sql/2026*.sql | sed -E 's/.*_d([0-9]+)_.*/\1 &/' | sort -n | awk '{print $2}'); do
  if ! docker exec -i "$container_id" sh -c \
      "exec mysql -uroot -p'$root_password' --default-character-set=utf8mb4 $database" \
      < "$migration" >/dev/null 2>&1; then
    echo "迁移 $migration 应用到独立库失败：按 D 序号顺序执行时不该失败，先看是不是新加的迁移依赖没排好" >&2
    exit 1
  fi
done

tables="$(docker exec "$container_id" sh -c \
  "exec mysql -N -uroot -p'$root_password' -e \"select count(*) from information_schema.tables where table_schema='$database'\"" \
  2>/dev/null | tr -d '[:space:]')"
echo "独立库表数量：$tables"

export STUDY_TEST_MYSQL_URL="jdbc:mysql://127.0.0.1:${mysql_port}/${database}?characterEncoding=utf8&zeroDateTimeBehavior=convertToNull&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai&nullCatalogMeansCurrent=true"
export STUDY_TEST_MYSQL_USER=root
export STUDY_TEST_MYSQL_PASSWORD="$root_password"

mvn -B -ntp -pl study-biz -am "$@" \
  -Dtest=ModuleReportMysqlIT,StudyReportAdviceTimestampMysqlIT -Dsurefire.failIfNoSpecifiedTests=false test

echo "D 项 IT 完成；本次数据由 IT 自己按命名空间清理，容器随脚本退出删除。"
