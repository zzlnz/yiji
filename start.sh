#!/usr/bin/env bash
# ================================================================
# 衣集 · 一键启动/停止脚本
# 用法: ./start.sh [start|stop|status|logs]
# 默认 start
# ================================================================
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$ROOT/backend"
CLIENT_DIR="$ROOT/frontend"
RUNTIME_DIR="$ROOT/.runtime"
SERVER_LOG="$RUNTIME_DIR/server.log"
VITE_LOG="$RUNTIME_DIR/vite.log"
SERVER_PID="$RUNTIME_DIR/server.pid"
VITE_PID="$RUNTIME_DIR/vite.pid"
mkdir -p "$RUNTIME_DIR"

# 自动加载 backend/.env（如果存在）
if [ -f "$SERVER_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$SERVER_DIR/.env"
  set +a
fi

PORT="${PORT:-3030}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_NAME="${DB_NAME:-micro_mall}"

# ---------- 颜色 ----------
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

log()    { echo -e "${GREEN}[OK]${NC} $*"; }
warn()   { echo -e "${YELLOW}[!]${NC} $*"; }
err()    { echo -e "${RED}[ERR]${NC} $*"; exit 1; }
step()   { echo -e "${CYAN}➜${NC} $*"; }

# ---------- stop ----------
do_stop() {
  echo "正在停止服务..."
  for f in "$SERVER_PID" "$VITE_PID"; do
    if [ -f "$f" ]; then
      pid=$(cat "$f")
      if kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null && sleep 1 && kill -9 "$pid" 2>/dev/null || true
        echo "  已停止 PID $pid"
      fi
      rm -f "$f"
    fi
  done
  # 兜底：按进程名杀
  pkill -f "node --watch src/index.js" 2>/dev/null || true
  pkill -f "node $SERVER_DIR/src/index.js" 2>/dev/null || true
  pkill -f "vite" 2>/dev/null || true
  sleep 1
  echo "✅ 已停止"
}

# ---------- status ----------
do_status() {
  s_running=false; v_running=false
  if [ -f "$SERVER_PID" ] && kill -0 "$(cat "$SERVER_PID")" 2>/dev/null; then s_running=true; fi
  if [ -f "$VITE_PID" ] && kill -0 "$(cat "$VITE_PID")" 2>/dev/null; then v_running=true; fi

  echo "===================================="
  echo " 衣集 · 服务状态"
  echo "===================================="
  echo -n " 后端 (3030) : "; $s_running && echo -e "${GREEN}运行中${NC} (PID $(cat "$SERVER_PID"))" || echo -e "${RED}未启动${NC}"
  echo -n " 前端 (6100) : "; $v_running && echo -e "${GREEN}运行中${NC} (PID $(cat "$VITE_PID"))" || echo -e "${RED}未启动${NC}"
  echo "===================================="

  if $s_running; then
    hc=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3030/api/health 2>/dev/null || echo "000")
    echo "  /api/health : HTTP $hc"
  fi
}

# ---------- 依赖检查 ----------
check_node() {
  step "检查 Node.js"
  if ! command -v node &>/dev/null; then
    err "未安装 Node.js，请先安装 Node ≥ 18 (https://nodejs.org)"
  fi
  local ver=$(node -v | sed 's/v//' | cut -d. -f1)
  if [ "$ver" -lt 18 ]; then
    err "Node 版本太低，当前 v$(node -v)，需要 ≥ 18"
  fi
  log "Node.js $(node -v)"

  if ! command -v npm &>/dev/null; then
    err "npm 不可用"
  fi
  log "npm $(npm -v)"
}

check_db() {
  step "检查数据库 (MySQL)"
  local MYSQL_BIN="mysql"
  if [ -x "/opt/homebrew/opt/mysql@8.4/bin/mysql" ]; then
    MYSQL_BIN="/opt/homebrew/opt/mysql@8.4/bin/mysql"
  fi
  if ! command -v "$MYSQL_BIN" &>/dev/null && [ ! -x "$MYSQL_BIN" ]; then
    warn "未找到 mysql 客户端，请确认 MySQL 已安装并启动（可通过 backend/.env 配置连接参数）"
    return
  fi
  if [ -z "${DB_PASSWORD:-}" ]; then
    warn "未检测到 DB_PASSWORD 环境变量，跳过脚本侧 MySQL 连通性探活（请先参考 backend/.env.example 创建 backend/.env）"
    return
  fi
  if MYSQL_PWD="$DB_PASSWORD" "$MYSQL_BIN" -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -e "USE \`$DB_NAME\`;" &>/dev/null; then
    local cnt
    cnt=$(MYSQL_PWD="$DB_PASSWORD" "$MYSQL_BIN" -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -N -e "SELECT COUNT(*) FROM \`$DB_NAME\`.product;" 2>/dev/null)
    log "MySQL 连接正常，${DB_NAME} 商品数 ${cnt:-?}"
  else
    warn "无法连接 MySQL(${DB_NAME})。请先启动 MySQL 并导入初始化脚本：mysql --default-character-set=utf8mb4 -u$DB_USER -p < backend/sql/seed.example.sql"
  fi
}

# ---------- 安装依赖 ----------
install_deps() {
  if [ ! -d "$SERVER_DIR/node_modules" ]; then
    step "安装后端依赖 (首次运行)"
    cd "$SERVER_DIR" && npm install --silent && log "后端依赖安装完成"
  else
    log "后端依赖已存在"
  fi

  if [ ! -d "$CLIENT_DIR/node_modules" ]; then
    step "安装前端依赖 (首次运行)"
    cd "$CLIENT_DIR" && npm install --silent && log "前端依赖安装完成"
  else
    log "前端依赖已存在"
  fi
}

# ---------- 启动后端 ----------
start_server() {
  step "启动后端 (端口 3030)"
  cd "$SERVER_DIR"

  # 杀掉残留
  if [ -f "$SERVER_PID" ]; then
    kill -9 "$(cat "$SERVER_PID")" 2>/dev/null || true
    rm -f "$SERVER_PID"
  fi

  nohup node src/index.js > "$SERVER_LOG" 2>&1 &
  local pid=$!
  echo "$pid" > "$SERVER_PID"

  # 等待启动 (最多 15s)
  local waited=0
  while [ $waited -lt 15 ]; do
    sleep 1
    waited=$((waited + 1))
    if curl -s -o /dev/null -w '%{http_code}' http://localhost:3030/api/health 2>/dev/null | grep -q 200; then
      log "后端已启动 (PID $pid, 耗时 ${waited}s)"
      return
    fi
  done

  err "后端启动超时（${waited}s），看日志: tail -f $SERVER_LOG"
}

# ---------- 启动前端 ----------
start_client() {
  step "启动前端 (端口 6100)"
  cd "$CLIENT_DIR"

  if [ -f "$VITE_PID" ]; then
    kill -9 "$(cat "$VITE_PID")" 2>/dev/null || true
    rm -f "$VITE_PID"
  fi

  nohup npm run dev > "$VITE_LOG" 2>&1 &
  local pid=$!
  echo "$pid" > "$VITE_PID"

  local waited=0
  while [ $waited -lt 20 ]; do
    sleep 1
    waited=$((waited + 1))
    if curl -s -o /dev/null -w '%{http_code}' http://localhost:6100/ 2>/dev/null | grep -q 200; then
      log "前端已启动 (PID $pid, 耗时 ${waited}s)"
      return
    fi
  done

  err "前端启动超时（${waited}s），看日志: tail -f $VITE_LOG"
}

# ---------- 打印 banner ----------
banner() {
  cat <<'EOF'
====================================
 衣集 YIJI · 启动完成
====================================

 前端 (Vite)  : http://localhost:6100
 后台管理      : http://localhost:6100/admin/login
 后端 (API)   : http://localhost:3030/api
 数据库       : MySQL (配置见 backend/.env)

 说明:
   首次启动请先复制 backend/.env.example 为 backend/.env 并导入 backend/sql/seed.example.sql

 管理命令:
   ./start.sh stop     停止
   ./start.sh status   状态
   tail -f .runtime/server.log 后端日志
   tail -f .runtime/vite.log   前端日志
====================================
EOF
}

# ---------- main ----------
case "${1:-start}" in
  stop)   do_stop;;
  status) do_status;;
  logs)   tail -f "$SERVER_LOG" "$VITE_LOG";;
  start|"")
    cd "$ROOT"
    check_node
    check_db
    install_deps
    do_stop 2>/dev/null || true
    start_server
    start_client
    banner
    ;;
  *)
    echo "用法: $0 [start|stop|status|logs]"
    exit 1
    ;;
esac
