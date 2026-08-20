#!/usr/bin/env bash
# skill 内 python 脚本的统一入口：确保 .venv（含 pymilvus）存在后执行脚本。
# 用法: bash py.sh <脚本名.py> [脚本参数...]
#   例: bash py.sh export-milvus.py
#       bash py.sh import-milvus.py --replace xxx.jsonl.gz
# 首次运行会自动 python3 -m venv .venv && pip install pymilvus，无需手工准备环境。
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV="$DIR/.venv"

if [ $# -lt 1 ]; then
  echo "用法: bash py.sh <脚本名.py> [脚本参数...]" >&2
  exit 1
fi

if [ ! -x "$VENV/bin/python" ] || ! "$VENV/bin/python" -c 'import pymilvus, minio' 2>/dev/null; then
  echo "首次运行，正在创建 $VENV 并安装 pymilvus、minio ..." >&2
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install -q pymilvus minio
fi

exec "$VENV/bin/python" "$DIR/$1" "${@:2}"
