# LIVE 리서치 스트림 검증 스크린샷 (로컬)

2026-12-13, 이 개발 환경에서 **로컬 루프백**으로 실제 스트리밍한 화면입니다.
(공개 배포 후에는 같은 설정으로 다시 찍어 이 폴더를 교체합니다.)

| 파일 | 내용 |
|---|---|
| `01-live-desktop.jpg` | 데스크톱 1440×900 · 리포트 생성 직후 리서치 패널이 LIVE로 전환된 화면 |
| `02-live-panel.jpg` | 리서치 패널 확대 · `www.sec.gov · 원문렌더` 두 창 + LIVE 배지 |
| `03-live-modal.jpg` | "크게 보기" 큰 창(1440×900) · 실제 SEC 10-K 원문이 실시간으로 스크롤되는 상태 |
| `06-live-mobile-modal.jpg` | 모바일 390×844 · 큰 창(첫 프레임) |
| `08-live-mobile-modal-2.jpg` | 모바일 390×844 · 두 번째 창까지 수신된 상태 |
| `07-fallback-panel.jpg` | `?live=` 없이 열었을 때 · 기록 프레임 재생 폴백 |
| `09-live-frames-strip.jpg` | 한 에이전트의 **연속 12프레임**(scrollY 0→295) — 정지 화면이 아니라 실제로 스크롤되는 증거 |

측정(같은 실행, `RESEARCH_FPS=6`, `RESEARCH_STEPS=40`, 창 4개):

- 첫 프레임까지 **2.6 s** (데스크톱), 1.9 s (모바일) — SEC 403 → 원문 HTML 렌더 경로 포함
- 프레임 46~160장, 평균 **138 KB/프레임**(JPEG q55, 1024×640)
- 에이전트 4개가 동시에 `html-render` 모드로 스트리밍
- `?live=` 없음 → WebSocket 0개, 기록 재생(`8개 세션 · 프레임 40장`) 확인

재현:

```bash
# 1) 서버
RESEARCH_TOKEN=demo-token RESEARCH_STEPS=40 python3 server/live_research.py --port 8787
# 2) 정적 사이트
python3 -m http.server 8000
# 3) 브라우저
#    http://127.0.0.1:8000/?live=ws%3A%2F%2F127.0.0.1%3A8787%2Fstream%3Ft%3Ddemo-token
```
