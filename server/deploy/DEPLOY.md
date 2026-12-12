# 라이브 리서치 서버 — 무료 배포 안내 (2026-12 기준)

이 문서는 `server/live_research.py`(실제 Chromium으로 외부 페이지를 열어 화면을 WebSocket으로
흘려보내는 모듈)를 **돈을 들이지 않고** 인터넷에 올리는 방법을 정리한 것입니다.

- 지금 상태: **로컬 검증 완료**(`hello → frame → done`, 아래 측정값). **공개 배포는 아직 안 됨** —
  무료로 쓸 수 있는 호스팅이 전부 **계정 가입**을 요구하고, 가입은 사용자 본인만 할 수 있습니다.
- 그래서 이 폴더에는 **가입 직후 바로 쓸 수 있는 원클릭 패키지**(cloud-init, 기동 스크립트,
  점검 스크립트)가 들어 있습니다. 가입만 되면 나머지는 명령 한 번(또는 콘솔 붙여넣기 한 번)입니다.

---

## 1. 무료 호스팅 후보 — 실제로 확인한 결과

| 후보 | 무료로 가능? | Chromium(1GB+) | WebSocket | 상시 가동 | 결론 |
|---|---|---|---|---|---|
| **Oracle Cloud Always Free** (VM.Standard.A1.Flex, ARM) | 가능 — 2 OCPU / 12GB / 200GB, 기간 제한 없음 | ✅ (8GB 할당) | ✅ | ✅ | **채택** (카드 인증만 필요, 청구 없음) |
| Hugging Face Spaces (Docker) | ❌ 2026-12 문서: Docker/Gradio Space는 **PRO(유료)** 필요, 무료 계정은 Static Space만 | — | — | — | 제외 |
| Render Free | 계정만 (카드 불필요) | ❌ **512MB** RAM | ✅ (2026-02부터 WS 메시지도 절전 방지) | ❌ 15분 무요청 시 절전, 콜드스타트 ~1분 | 제외 (메모리 부족) |
| Fly.io | ❌ 무료 등급 없음 (유료 전환) | — | — | — | 제외 (유료) |
| Cloudflare Containers | ❌ Workers Paid $5/월 필요 | — | ✅ | — | 제외 (유료) |
| Koyeb / Northflank 무료 | 512MB 급 | ❌ | ✅ | ❌ | 제외 (메모리 부족) |
| Google Cloud Run 무료 한도 | 카드 필요 + 월 사용량 한도(1GB 기준 약 100시간) | ✅ | ✅ | ❌ (상시 아님) | 제외 |

근거 링크
- Oracle Always Free 자원: <https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm>
  (2026-06-12부터 A1 무료 한도가 **4 OCPU/24GB → 2 OCPU/12GB**로 축소)
- Oracle 가입 시 카드: <https://www.oracle.com/cloud/free/faq/> — 신원 확인용, 소액 승인 보류(3~5일 내 자동 해제), **청구 없음**
- HF Spaces 요금/수면: <https://huggingface.co/docs/hub/spaces-overview>, <https://huggingface.co/docs/huggingface_hub/guides/manage-spaces>
- Render 무료 한도: <https://render.com/docs/free>

> **결론: 무료 + Chromium + 상시 + WebSocket 을 모두 만족하는 건 Oracle Always Free 하나뿐입니다.**

---

## 2. 사용자가 해야 할 단 한 단계 — 가입

1. <https://signup.oraclecloud.com> 접속
2. 이메일 인증 → 비밀번호 → **홈 리전: South Korea Central (Seoul)** 또는 Japan East (Tokyo)
3. 주소·전화번호 입력(전화 인증 있음)
4. **카드 인증**: 해외 결제 가능한 신용/체크카드(Visa/Mastercard/Amex). 선불·가상카드는 거절됨.
   - 실제 청구는 없고, 신원 확인용 **일시 승인 보류**만 생깁니다(3~5일 내 자동 해제).
   - **유료 전환은 하지 않습니다.** Always Free 자원만 씁니다.
5. 계정 생성 완료 후 콘솔 주소(`https://cloud.oracle.com/?tenant=...`)가 나옵니다.

가입이 되면 다음 둘 중 하나로 진행합니다.

- **(A) 제가 콘솔에서 전부 세팅**: 사용자는 콘솔 로그인만 해 주면 됩니다(로그인 정보는 앱의
  vault `login` 카드로 저장 → 제가 로그인해서 인스턴스 생성·방화벽·배포까지 수행).
- **(B) 사용자가 인스턴스만 만들고 붙여넣기**: 아래 3단계.

### (B) 인스턴스 만들면서 cloud-init 붙여넣기 (5분)

1. 콘솔 → **Compute → Instances → Create instance**
2. 이름 `live-research`, 이미지 **Canonical Ubuntu 22.04** (aarch64), Shape
   **VM.Standard.A1.Flex — 2 OCPU / 12GB** (Always Free 한도), **공인 IPv4 할당**
3. **Show advanced options → Management → Cloud-init script → Paste cloud-init script** 에
   `server/deploy/oracle-cloud-init.yaml` 내용을 붙여넣고, 파일 안의 `__RESEARCH_TOKEN__`을
   임의의 긴 문자열로 바꿔 둡니다(`openssl rand -hex 24`).
4. 생성 후 **Networking → VCN → Security Lists → Default Security List** 에서 인그레스 규칙 2개 추가
   - TCP 80, 0.0.0.0/0 (Let's Encrypt 인증서 발급용)
   - TCP 443, 0.0.0.0/0 (https/wss)
   (22번은 기본으로 열려 있음)
5. 3~6분 뒤 인스턴스 SSH에서:
   ```bash
   cat /opt/live/url.txt          # https://<ip>.sslip.io / wss://<ip>.sslip.io/stream
   cat /opt/live/selfcheck.txt    # 자체 점검 결과(JSON)
   ```

> 도메인을 사지 않아도 `1-2-3-4.sslip.io` 가 그 IP로 해석되므로 Let's Encrypt 인증서를
> 자동 발급받아 **wss://**(TLS)로 붙일 수 있습니다. GitHub Pages가 https라서 ws://는 브라우저가 막습니다.

---

## 3. 배포 후 확인

```bash
# 헬스체크
python3 server/deploy/smoke_test.py https://1-2-3-4.sslip.io --token <TOKEN>

# 실제 스트림(첫 프레임 저장 + fps/지연 측정)
python3 server/deploy/smoke_test.py wss://1-2-3-4.sslip.io/stream --token <TOKEN> \
    --ticker NVDA --save /tmp/live-frame.jpg
```

성공 기준: `health.ok=true`, `hello{agents:2}`, `frames>0`, `modes`에 `html-render` 또는 `browser`,
`first_frame_s` 수 초, 저장된 JPEG가 실제 페이지 화면.

### 프론트에 넣는 파라미터

```
https://miracle2617.github.io/securities-report-agent/?live=<url-encoded wss URL>
```

예(인코딩된 형태 그대로 붙여넣기):

```
https://miracle2617.github.io/securities-report-agent/?live=wss%3A%2F%2F1-2-3-4.sslip.io%2Fstream%3Ft%3D<TOKEN>
```

`?live=` 가 없거나 서버가 죽어 있으면 프론트는 자동으로 **기록 프레임 재생**으로 폴백합니다.
토큰은 저장소에 커밋하지 않습니다(북마크/파라미터로만).

---

## 4. 보안 설정 (서버에 들어 있는 것)

| 항목 | 설정 | 환경변수 / 위치 |
|---|---|---|
| 도메인 화이트리스트 | sec.gov, data.sec.gov, naver 금융, 각 사 IR 등 19개만 열림. 그 밖의 URL은 `error`로 거부(오픈 프록시·SSRF 방지) | `RESEARCH_ALLOW_DOMAINS` |
| 토큰 인증 | 없거나 틀리면 세션 거부. `?t=<token>` 또는 `Sec-WebSocket-Protocol: bearer.<token>` | `RESEARCH_TOKEN` |
| Origin 제한 | 브라우저에서 온 요청은 `https://miracle2617.github.io` 만 허용(403) | `RESEARCH_ALLOW_ORIGINS` |
| 동시 창/세션 상한 | 세션당 페이지 4개, 동시 세션 2개, 세션 90초 | `RESEARCH_MAX_AGENTS`, `RESEARCH_MAX_SESSIONS`, `RESEARCH_SESSION_SECONDS` |
| 로그 | 방문 URL·에이전트·프레임 수만. IP·User-Agent·사용자 정보 없음 | 표준출력(컨테이너 로그) |
| 프레임 저장 | 서버에 저장 안 함(메모리에서 전송 후 폐기) | — |
| 컨테이너 | 호스트에는 `127.0.0.1:8787` 로만 노출, 외부는 Caddy(443) 경유 | `boot.sh` / `docker-run.sh` |
| 권한 | 컨테이너 `--memory 8g`, `--no-sandbox`(컨테이너 내부 Chromium 표준) | — |
| 공개 엔드포인트 | `/health`(상태 JSON, CORS는 github.io만), `/`(안내) | — |

---

## 5. 로컬 측정값 (2026-12-13, 이 개발 환경 기준)

| 항목 | 값 |
|---|---|
| 첫 프레임까지 | 2.7~4.1 s (SEC 403 → 원문 HTML 렌더 경로 포함) |
| 프레임 | JPEG 6fps × 4창, 평균 148~155 KB/프레임 |
| 세션 길이 | `RESEARCH_STEPS=24` → 약 7초, `40` → 약 12초(권장) |
| 모드 | SEC은 `html-render`(headless 차단 우회, 원문 그대로), 네이버금융은 `browser` |
| 프로토콜 | `hello → frame×N → done` 확인 |
| 보안 | 토큰 없음 → `error`, 다른 Origin → HTTP 403 확인 |

> 이 수치는 **로컬 루프백** 측정입니다. 배포 후에는 같은 스크립트(`smoke_test.py`)로
> 네트워크 지연이 포함된 값을 다시 재서 `screenshots/live/` 에 남깁니다.

---

## 6. 문제 해결

- **인증서 발급 실패**: 보안 목록에 TCP 80 인그레스가 있는지 확인. `docker logs live-edge`.
- **IP가 바뀜**(인스턴스 stop/start): `bash /opt/live/boot.sh` 재실행 → 새 `sslip.io` 주소 생성.
  가급적 **Reserved Public IP** 를 붙여 고정하세요.
- **`동시 세션 상한 초과`**: 기본 2세션. 필요하면 `RESEARCH_MAX_SESSIONS` 조정(메모리 12GB 기준 3~4까지 가능).
- **ARM에서 이미지 빌드 실패**: `docker build` 는 인스턴스에서 직접 하므로 아키텍처 문제 없음
  (Docker Hub의 `python:3.12-slim`, `caddy:2-alpine` 모두 arm64 지원).
- **인스턴스 생성 시 `Out of host capacity`**: 다른 가용 도메인/리전 재시도(Always Free A1은 인기 지역에서 자주 만석).
