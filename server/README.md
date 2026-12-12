# 라이브 리서치 스트리머 — 실행·배포 준비 문서

> **상태(2026-12-13)**: 로컬에서 실제 동작 검증 완료. **공개 배포는 아직입니다**(무료 호스팅은 계정 가입 필요).
> 무료 배포 패키지와 절차는 [`deploy/DEPLOY.md`](deploy/DEPLOY.md) 참고.
> 정적 사이트(`https://miracle2617.github.io/securities-report-agent/`)는 이 서버 없이도
> **기록 프레임 재생**으로 동작하며, 서버가 연결되면 같은 패널이 **LIVE**로 전환됩니다.

## 무엇을 하는가

- 클라이언트가 `{ticker, sources:[{agent, url}]}`를 WebSocket으로 보내면
- 서버가 headless Chromium으로 **실제 페이지를 열고**, 스크롤·커서 이동을 하며
- 5~10fps로 JPEG 프레임 + `{url, title, x, y, scrollY, section, extract, mode, ts}`를 함께 전송합니다.
- 12개 에이전트 중 동시 3~4개 창만 열고, 세션은 요청 단위로 열고 닫습니다(기본 90초).
- SEC이 headless 브라우저를 403으로 막는 경우, 서버가 **실제 원문 HTML을 받아 그대로 렌더링**하고
  `mode: "html-render"`로 표시합니다(가짜 화면 아님, 원문 그대로).

## 로컬 실행

```bash
pip install -r server/requirements.txt
python -m playwright install chromium
python server/live_research.py --port 8787
# 다른 터미널에서 점검(표준 라이브러리만 사용)
python server/test_client.py "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001045810&type=10-K&count=10"
```

검증 결과(로컬): `hello → frame×6 → done`, 첫 프레임 65KB JPEG, `section: "Filings search tools"`.
SEC 10-K 본문은 `mode: html-render`로 실제 원문이 렌더링됩니다.

## 프론트 연결

정적 페이지에서 LIVE를 켜려면 URL에 서버 주소를 붙입니다.

```
https://miracle2617.github.io/securities-report-agent/?live=wss://<서버주소>/stream
```

연결 실패·타임아웃 시 프론트는 자동으로 **기록 프레임 재생**으로 폴백합니다(끊긴 화면 방지).
`live` 파라미터가 없으면 항상 기록 재생입니다.

## 환경변수

| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` | `8787` | 수신 포트 |
| `RESEARCH_ALLOW_DOMAINS` | sec.gov, data.sec.gov, dart.fss.or.kr, finance.naver.com, 각 사 IR 등 | **허용 도메인 화이트리스트**. 여기 없는 URL은 열지 않음(오픈 프록시·SSRF 방지) |
| `RESEARCH_MAX_AGENTS` | `4` | 동시에 열 페이지 수(메모리 한도) |
| `RESEARCH_SESSION_SECONDS` | `90` | 세션 최대 수명(이후 브라우저 컨텍스트 종료) |
| `RESEARCH_FPS` | `6` | 초당 프레임 수 |
| `RESEARCH_STEPS` | `40` | 한 페이지를 몇 단계로 나눠 스크롤·촬영할지(클수록 오래 움직임) |
| `RESEARCH_TOKEN` | 비어 있음 | **공개 배포 시 필수.** `?t=<token>` 이 맞아야 세션을 연다. 비우면 인증 없음(로컬 전용) |
| `RESEARCH_ALLOW_ORIGINS` | `https://miracle2617.github.io` | 브라우저 Origin 화이트리스트(콤마 구분). 밖의 Origin은 403 |
| `RESEARCH_MAX_SESSIONS` | `2` | 동시 WebSocket 세션 상한 |

## 엔드포인트

| 경로 | 설명 |
|---|---|
| `WS /stream?t=<token>` | 라이브 스트림. `hello → frame×N → done` |
| `GET /health` | 상태 JSON(가동 시간, 상한, 화이트리스트, 통계). CORS는 github.io만 |
| `GET /` | 안내 JSON |

## 보안

- 도메인 화이트리스트 밖 요청은 **거부**(`type:"error"`).
- 토큰(`RESEARCH_TOKEN`) + Origin 화이트리스트로 공개 주소를 보호한다. 토큰은 저장소에 커밋하지 않는다.
- 동시 세션 수(`RESEARCH_MAX_SESSIONS`)와 세션당 창 수(`RESEARCH_MAX_AGENTS`)를 제한한다.
- 로그는 방문 URL·프레임 수만 남기고 IP·User-Agent 등 사용자 정보는 남기지 않는다.
- 인증이 필요한 페이지·로그인 세션은 사용하지 않습니다(공개 페이지만).
- 요청당 브라우저 컨텍스트를 새로 만들고 세션 종료 시 닫습니다(쿠키·좀비 프로세스 누적 방지).
- 프레임은 사용자 화면으로만 전송하며 서버에 저장하지 않습니다.

## 호스팅 비교(예상 비용, 2026-12 기준 공개 가격)

| 후보 | 무료/최저 | 특징 | 주의 |
|---|---|---|---|
| **Fly.io** | 무료 체험 크레딧 후 소형 머신 약 **$5~7/월**(shared-cpu-1x 256MB) + 트래픽 | Dockerfile 그대로 배포, WebSocket 지원, 지역 선택 | Chromium 메모리 때문에 **512MB 이상 권장**(약 $7~10/월) |
| **Oracle Cloud Free Tier** | **무료**(Always Free ARM 4 OCPU/24GB) | 장기 무료, Docker 설치 후 systemd로 상시 운영 | 가입 심사·리전 대기, ARM 이미지 호환 확인 필요 |
| **Cloudflare Containers** | 유료(Workers Paid **$5/월** + 컨테이너 사용량) | 엣지 배포, WebSocket 지원 | 아직 베타 성격, 콜드스타트·실행시간 제한 확인 필요 |

**권장**: 먼저 **Oracle Always Free**(비용 0)로 상시 운영 → 트래픽·안정성 문제가 생기면 Fly.io 512MB로 이동.
동시 사용자가 늘면 에이전트 동시 수(`RESEARCH_MAX_AGENTS`)를 2로 낮추고 세션을 큐로 처리하세요.

## 배포 절차(명령 한 줄 수준)

무료 후보를 실제 가격·정책까지 확인한 표와 원클릭 패키지는 [`deploy/DEPLOY.md`](deploy/DEPLOY.md) 에 있다.
요약: **Oracle Cloud Always Free**(ARM 2 OCPU/12GB, 카드 인증만·청구 없음)만 조건(무료·Chromium·상시·WebSocket)을 만족한다.

```bash
# Oracle: 인스턴스 생성 시 server/deploy/oracle-cloud-init.yaml 붙여넣기 (토큰 치환 후)
# 또는 어떤 Docker 서버에서든:
RESEARCH_TOKEN=$(openssl rand -hex 24) SITE_HOST=1-2-3-4.sslip.io bash server/deploy/docker-run.sh --tls

# 배포 후 점검
python3 server/deploy/smoke_test.py wss://1-2-3-4.sslip.io/stream --token $RESEARCH_TOKEN --save /tmp/frame.jpg
```

```bash
# Fly.io (유료, 예시)
fly launch --dockerfile server/Dockerfile --name securities-live --memory 512
fly secrets set RESEARCH_MAX_AGENTS=4 RESEARCH_FPS=6
fly deploy
```

배포 후 프론트 URL: `?live=wss://securities-live.fly.dev/stream`

## 한계

- 서버가 없으면 LIVE는 동작하지 않습니다(정적 호스팅 제약). 그때는 기록 재생으로 폴백합니다.
- SEC은 자동화 브라우저를 차단하므로 `html-render` 모드가 기본입니다(원문 HTML 그대로).
- DART는 인증키가 없어 국내 공시 원문은 열지 않습니다(키 확보 시 화이트리스트에 `dart.fss.or.kr` 유지).
