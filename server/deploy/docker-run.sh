#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# 라이브 리서치 서버를 Docker가 있는 아무 리눅스 서버에 올리는 스크립트.
# (Oracle Always Free 인스턴스에는 cloud-init이 이미 이 일을 한다 — 이 파일은
#  다른 VPS·집 서버·로컬 점검용)
#
# 사용:
#   RESEARCH_TOKEN=$(openssl rand -hex 24) bash server/deploy/docker-run.sh
#   SITE_HOST=1-2-3-4.sslip.io bash server/deploy/docker-run.sh --tls
#
# 하는 일
#   1) 이 저장소의 server/Dockerfile 로 이미지 빌드
#   2) 127.0.0.1:8787 에 컨테이너 기동(--restart=always)
#   3) --tls 이면 Caddy를 host 네트워크로 띄워 https/wss 443 서비스
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TOKEN="${RESEARCH_TOKEN:-}"
TLS=0
[ "${1:-}" = "--tls" ] && TLS=1

if [ -z "$TOKEN" ]; then
  echo "RESEARCH_TOKEN 이 비어 있습니다. 예: RESEARCH_TOKEN=\$(openssl rand -hex 24) bash $0"
  exit 1
fi

mkdir -p /opt/live
cat > /opt/live/live.env <<EOF
RESEARCH_TOKEN=$TOKEN
RESEARCH_MAX_AGENTS=${RESEARCH_MAX_AGENTS:-4}
RESEARCH_MAX_SESSIONS=${RESEARCH_MAX_SESSIONS:-2}
RESEARCH_SESSION_SECONDS=${RESEARCH_SESSION_SECONDS:-90}
RESEARCH_FPS=${RESEARCH_FPS:-6}
RESEARCH_STEPS=${RESEARCH_STEPS:-40}
RESEARCH_ALLOW_ORIGINS=${RESEARCH_ALLOW_ORIGINS:-https://miracle2617.github.io}
EOF
chmod 600 /opt/live/live.env

echo "==> 이미지 빌드 (첫 빌드 3~6분)"
docker build -t live-research:latest -f "$ROOT/server/Dockerfile" "$ROOT"

echo "==> 라이브 서버 기동 (127.0.0.1:8787)"
docker rm -f live-research >/dev/null 2>&1 || true
docker run -d --name live-research --restart=always --init \
  --log-opt max-size=10m --log-opt max-file=2 \
  --env-file /opt/live/live.env \
  --memory 8g --shm-size 1g \
  -p 127.0.0.1:8787:8787 \
  live-research:latest

sleep 4
curl -fsS http://127.0.0.1:8787/health | head -c 400; echo

if [ "$TLS" = "1" ]; then
  HOSTNAME_="${SITE_HOST:-$(curl -fsS https://ifconfig.me | tr '.' '-').sslip.io}"
  cat > /opt/live/Caddyfile <<EOF
{
  admin off
}
$HOSTNAME_ {
  encode zstd gzip
  reverse_proxy 127.0.0.1:8787
  header {
    Access-Control-Allow-Origin "https://miracle2617.github.io"
    -Server
  }
}
EOF
  docker rm -f live-edge >/dev/null 2>&1 || true
  docker run -d --name live-edge --restart=always --network host \
    -v /opt/live/Caddyfile:/etc/caddy/Caddyfile:ro \
    -v caddy_data:/data -v caddy_config:/config \
    caddy:2-alpine
  echo "==> https://$HOSTNAME_/health 로 확인하세요 (인증서 발급 1~2분)"
  echo "    프론트: https://miracle2617.github.io/securities-report-agent/?live=$(python3 -c "import urllib.parse;print(urllib.parse.quote('wss://$HOSTNAME_/stream?t=$TOKEN',safe=''))")"
else
  echo "==> 서버는 127.0.0.1:8787 에만 붙어 있습니다. TLS는 --tls 로 켜세요."
  echo "    점검: python3 server/deploy/smoke_test.py ws://127.0.0.1:8787/stream --token \$RESEARCH_TOKEN"
fi
