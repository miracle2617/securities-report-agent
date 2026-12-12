# 라이브 리서치 스트리머 (선택 모듈)
#
# 정적 GitHub Pages 사이트는 외부 사이트를 브라우저에서 직접 열 수 없다(CORS·보안).
# 이 컨테이너는 서버에서 headless Chromium으로 실제 페이지를 열고, 화면을 WebSocket으로
# 프론트에 흘려보낸다. 결제·배포는 하지 않았고, 아래 명령으로 로컬 검증만 마쳤다.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    RESEARCH_MAX_AGENTS=4 \
    RESEARCH_SESSION_SECONDS=90 \
    RESEARCH_FPS=6

# Chromium 실행에 필요한 최소 런타임 라이브러리
RUN apt-get update && apt-get install -y --no-install-recommends \
      libnspr4 libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
      libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 \
      libcairo2 libasound2 fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt && python -m playwright install chromium

COPY server/ /app/server/

EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import socket,sys;s=socket.create_connection(('127.0.0.1',8787),3);s.close()" || exit 1

CMD ["python", "server/live_research.py", "--port", "8787"]
