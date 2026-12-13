# 기업분석 에이전트_박영준 · EQUITY RESEARCH STUDIO

프롬프트 한 줄로 **국내·해외 전 종목 기업분석 리포트**를 만드는 12-에이전트 웹앱입니다.
화면은 A4 지면 그대로 미리보기, 인쇄는 PDF, 내보내기는 **Word(.docx)** 와
**PowerPoint(.pptx)** 입니다. 두 파일의 차트·표는 그림이 아니라 문서 안에서 직접
편집할 수 있는 **네이티브 개체**입니다.

- 라이브: https://miracle2617.github.io/securities-report-agent/
- 저장소: https://github.com/miracle2617/securities-report-agent
- 외부 CDN·번들러·유료 라이브러리 없음. 정적 파일과 Pretendard 가변폰트만으로 동작합니다.

---

## 1. 지면 구조 (화면 · PDF · DOCX · PPTX 공통)

| 페이지 | 내용 |
| --- | --- |
| 01 표지 | 다크(#13141D) 지면 · `INDUSTRY & EQUITY RESEARCH` · 로즈 포인트 · 기업명 · 2줄 헤드라인 · 3줄 덱 · 4단 KPI |
| 02 목차 | `CONTENTS 목차` · 4대 목차 + 인텔리전스 + 부록(번호·태그·제목·설명·페이지) · `이 보고서에 대하여` · `한 문장 요약` · **데이터 상태(SEC 실측 / 추정)** |
| 03 Executive Summary | 헤드라인 + 리드 + 세 줄 요약 · 6칸 KPI · 세 가지 전환 · 질문 배너 |
| 04~ 01. 기업 설명 및 사업 구조 | 시장 규모(TAM/SAM/SOM) 표 + 시장 성장 차트 · 사업부문 비중 · 부문별 매출 추이 · 지역별 매출표 · 밸류체인 3단계 |
| 02. 재무구조 및 밸류에이션 | 연간 손익·이익률 차트 · 손익 요약 · 분기 손익 · 원가/판관비 구조 · 재무상태표 · KPI 4종 · 영업이익 vs 현금흐름 차트 · 주주환원 · 밸류에이션 · 추정 범위(시나리오) |
| 03. 제품 구성 및 설명 | 제품 라인업(정가·실판매가·스펙·타깃) · 가격 차트 · 브랜드 포트폴리오 · 기술·제품 계보 |
| 04. 동종업계 및 산업 전망 | 피어 밸류에이션 차트 · 동종업계 비교표 · 규모×영업이익률 산점도 · 산업 전망 · 4대 성장 축 · 시나리오 카드 · 리스크 매트릭스(7항목) |
| 05. 인텔리전스 | **실측** 외신·공시·뉴스 카드(매체·날짜·원문 링크·구분 배지) + 이슈 분포 칩 + 촉매·리스크 후보 |
| 부록 | 기준과 회계 · 인용 자료 2열 · 주요 지표 요약 · 용어 · 면책 |

페이지 수는 고정하지 않습니다. **4대 목차의 모든 항목이 빠짐없이 들어가고 각 지면이 내용으로
차면** 자연스럽게 12~15쪽이 됩니다. 섹션 순서와 템플릿은 프롬프트와 무관하게 고정이며,
프롬프트 의도(밸류에이션/제품/외신/리스크)는 강조점과 서술 분량만 바꿉니다.

## 2. 12개 에이전트

| No | 에이전트 | 담당 지면 |
| --- | --- | --- |
| 01 | 시장·입지·점유율 분석가 | TAM/SAM/SOM, 점유율, 시장 성장 차트 |
| 02 | 사업·제품 믹스·지역 분석가 | 부문별 매출 추이, 지역 구성 |
| 03 | 밸류체인·공급망 분석가 | 3단계 밸류체인, 원가 연결 |
| 04 | 제품·기술 라인업 분석가 | 라인업 표, 기술 계보 |
| 05 | 가격·브랜드 전략 분석가 | 정가/실판매가 차트, 브랜드 포트폴리오 |
| 06 | 손익·원가·마진 분석가 | 손익 요약, 분기 손익, 원가 구조 |
| 07 | 재무상태·현금흐름·주주환원 분석가 | 재무상태표, KPI 4종, 현금흐름, 주주환원 |
| 08 | 밸류에이션·컨센서스 분석가 | 목표주가 산정, 추정 범위·시나리오 |
| 09 | 동종업계·산업전망·리스크 분석가 | 피어 표·차트, 산점도, 성장 축, 리스크 매트릭스 |
| 10 | 외신·공시·콜 & 수석 에디터 | 인텔리전스 카드, 부록, A4 조판 |
| 11 | 수급·주주구조·거버넌스 분석가 | 지분·수급·주주환원·거버넌스 |
| 12 | 데이터 검증·팩트체크 | 표 칸수·빈칸·단위·합계·떨임 검사 |

## 2-1. 에이전트 데이터 신경망 (NEURAL DATA NETWORK)

AGENT PIPELINE 아래 **신경망 보기** 버튼(또는 리포트 도구막대의 **신경망**)을 누르면,
에이전트가 모으는 데이터가 **입력 → 은닉 → 은닉 → 출력** 4층 신경망으로 열립니다 (`neural.js`).
뉴런은 카드가 아니라 원형 점이고, 층 사이는 **밀집 연결(dense)** — 모든 뉴런이 모든 뉴런과 선으로 이어집니다.

| 층 | 뉴런 | 내용 |
| --- | --- | --- |
| 01 INPUT | 12 | 프롬프트·티커, SEC EDGAR 10-K·10-Q, 네이버금융 집계, DART 공시(원문 미연결), 회사 IR·실적발표, 한국거래소, 컨센서스·시나리오, 외신·뉴스, 컨퍼런스 콜, 업계 통계·공공 데이터, 유통 채널 가격, 참고 자료(REFERENCE) |
| 02 HIDDEN 1 | 11 | 01~11 에이전트 — 이름·번호는 `SRS.AGENTS` 그대로 |
| 03 HIDDEN 2 | 5 | `verifyReport` 의 실제 검사 5항목(표 칸수·빈 값·말줄임·단위 혼입·비중 합계) |
| 04 OUTPUT | 1 | 리포트 종합 — A4 지면 · DOCX · PPTX · PDF |

- **선의 의미**: 옅은 선 = 가중치가 거의 없는 연결(그 경로로 실제 데이터가 오가지 않음).
  굵고 밝은 선 = 실제 데이터 경로. 굵기·발광·펄스 밀도 = **소스 등급 × 그 에이전트가 낸 값의 양**.
  은닉1 뉴런에 링이 있으면 **교차검증 2경로 이상**(등급 0.7 이상 소스 2개 이상) 통과.
- **활성**: 실행 중인 뉴런·그 경로만 밝아지고 입자가 빨라집니다. 에이전트가 끝나면 리플,
  검증(12)이 끝나면 네트워크 전체가 한 번 크게 깨어납니다. 끝나면 강도 메시로 차분해집니다.
  보고서를 만들지 않을 때도 입자는 계속 흐르고(1초마다 임의 시냅스에 작은 신호) 뉴런은 호흡합니다.
- **검증 실패**: `verifyReport` 가 경고를 내면 그 표를 만든 에이전트와 실패한 검사 뉴런이 빨간 점선 링·
  경고 펄스로 표시되고, 출력 뉴런은 금색으로 안정되지 않습니다. 화면에만 표시하고 **보고서 본문은 건드리지 않습니다**.
  DART 처럼 원문을 열지 못한 소스는 빨강이 아니라 호박색 점선 '미연결'로 구분합니다.
- **클릭 상세**: 뉴런을 클릭하면 오른쪽 패널에 담당 단계·읽은 소스(가중치)·확보한 값(리포트의 실제 수치)·
  수집 문서(URL)·출처 각주·검증 결과가 펼쳐집니다. 없는 값은 '미확인'으로 표시합니다.
- **조작**: 휠 확대/축소(1~3.2×) · 드래그 패닝 · 더블클릭 초기화 · 검색(`/`) · 타임라인 스크럽(생성 과정 되감기) ·
  PNG · 캔버스 녹화(webm) · 에이전트 카드와 양방향 하이라이트.
- **성능**: 배경·정적 시냅스는 오프스크린 캐시, 입자는 Path2D 로 묶어 한 번에, 확대 중에만 벡터로 직접.
  DPR 2 우선, 프레임이 무너지면 자동으로 1.75→1.5→1.25 로 내립니다(중앙값 기준).
  모달이 열려 있을 때만 rAF, `prefers-reduced-motion` 에서는 정적 1프레임, 탭이 가려지면 정지.
  실측(헤드리스 소프트웨어 렌더 1600×1000): 대기 60fps · 생성/타이핑 중 35~50fps.

## 3. 실데이터 원칙

- **미국 종목**: `data/us-financials.json` (SEC EDGAR companyfacts 10-K 스냅샷)에서
  실제 재무를 읽어 손익 표·차트·KPI를 채우고 `SEC 실측 · FY25 10-K` 배지를 답니다.
  스냅샷은 `scripts/sec_refresh.py` 가 만들고 `.github/workflows/sec-refresh.yml` 이 주 1회 갱신합니다.
  (브라우저에서 data.sec.gov 를 직접 부르면 CORS 로 막히므로, 같은 오리진의 스냅샷을 씁니다.)
- **국내 종목**: DART 오픈API 인증키가 설정되지 않으면 실측을 확인하지 못하므로
  화면·표·부록에 **`DART 미확인 · 추정`** 을 표시합니다. 추정치는 실측처럼 보이지 않게
  표 캡션·각주에 `내장 추정` 배지를 붙입니다.
- **허구 수치 금지**: 증권사 이름을 붙인 가짜 컨센서스 표를 제거하고, 자체 시나리오
  (보수/기준/낙관)로 대체했습니다. 인텔리전스 카드는 실시간 수집 전까지 `예시` 배지로 표시합니다.
- 모든 표·차트에 출처와 기준일을 캡션으로 표기하고, 부록에 인용 자료를 유지합니다.

## 4. 내보내기

| 형식 | 특징 |
| --- | --- |
| PDF | 브라우저 인쇄(A4, `@page margin:0`). 배포·보관용 고정 포맷 |
| DOCX | Word 네이티브 DrawingML 차트 + 임베디드 xlsx(차트 데이터 편집) + 네이티브 표(셀 직접 편집). 모든 본문은 단락·제목 스타일로 들어가 표·차트·그림까지 Word에서 그대로 고칠 수 있다 |
| PPTX | 슬라이드 표지·목차·요약·4대 목차·부록. 차트 8종 네이티브, 표 네이티브. PowerPoint에서 직접 편집 |

## 5. 파일

```
index.html            화면 골격 · 캐시 버스팅 ?v=29
styles.css            A4 지면 · 표 · 차트 · 인쇄 규칙
app.js                파이프라인 UI · 지면 렌더러 · Canvas 차트 · 스튜디오
agents-data.js        프리셋 7종 + 자유 프롬프트 엔진 + SEC 반영 + 4대 목차 데이터
docx-exporter.js      OOXML(.docx) 빌더 · 네이티브 차트 8종
pptx-exporter.js      OOXML(.pptx) 빌더 · 네이티브 차트/표
data/us-financials.json  SEC 10-K 스냅샷
data/intel/{kr,us}/*.json  종목별 실측 뉴스·외신·수시공시(64샤드, 지연 로드)
scripts/collect_intel.py   인텔리전스 수집기
scripts/sec_refresh.py   스냅샷 생성기
```

## 6. 검증

`python3` + Playwright(Chromium)로 4개 종목을 생성해 지면 수·PDF 페이지 수·표/차트 개수·
콘솔 오류·가로 오버플로를 확인하고, DOCX는 `python-docx`, PPTX는 `python-pptx`로
재오픈해 네이티브 차트·표 개수를 확인합니다.

> 모든 수치는 참고용이며 투자 권유가 아닙니다. 프리셋·자유 프롬프트의 추정치는
> 공시 원문으로 대체해야 합니다.

---

## 6. 실데이터 파이프라인 (2026-12 개편)

리포트는 **① 판매 품목 확정 → ② 부문 구성 → ③ 제품이 겹치는 경쟁사 선정 → ④ 분석** 순서로 만듭니다.
숫자가 없는 칸은 난수·자리표시자로 채우지 않고 `—` / `미확인`으로 표시합니다.

| 데이터 | 출처 | 갱신 |
| --- | --- | --- |
| 미국 재무(전 종목 5,293사) | SEC EDGAR `company_tickers_exchange` + `api/xbrl/frames`(10-K·10-Q) | `python3 scripts/build_company_data.py --us-only --merge` |
| 미국 업종(SIC)·경쟁 후보 | SEC DERA financial statement data set `sub.txt` | 위 명령에 포함 |
| 국내 재무·시세·컨센서스·증권사 리포트 | 네이버금융 기업분석 API(집계·FnGuide) | `python3 scripts/naver_refresh.py` |
| 국내 전 종목 이름·종목코드(4,327건) | 네이버금융 시세 목록 | `build_company_data.py` |
| 품목·부문·피어 큐레이션 | `data/company-seed.json` (사업보고서 주요 제품 기준) | 수동 검수 |

- 산출물: `data/company-data.js` (`window.SRS_REAL`) — 회사별 캐시. `meta.generatedAt`·`asOf`를 함께 저장하고,
  화면 상단 배지가 기준일과 **갱신 필요(30일 초과)** 여부를 표시합니다.
- 캐시보다 최신 공시가 우선합니다. `build_company_data.py`를 다시 돌리면 실측값이 캐시를 덮어씁니다.
- 국내 재무는 DART 원문 대조 전이므로 화면에 **`네이버금융 집계 · DART 미대조`**로 표기합니다.

### DART 인증키 넣는 방법 (3줄)
1. https://opendart.fss.or.kr 에서 인증키(40자리)를 발급받습니다.
2. 로컬은 `export DART_KEY=...`, GitHub은 **Settings → Secrets and variables → Actions → New repository secret** 에 `DART_KEY`로 저장합니다(저장소에 커밋 금지).
3. `python3 scripts/build_company_data.py --us-only --merge` 후 `scripts/naver_refresh.py`를 실행하면 국내 종목이 DART 사업보고서의 주요 제품·부문 매출 기준으로 재생성됩니다.

### 자동 갱신
- GitHub App에 `workflows` 권한이 없어 `.github/workflows/*.yml` 푸시가 거부됩니다(실제 확인).
  대신 `scripts/data-refresh.workflow.yml`을 GitHub 웹 **Add file → Create new file**로 `.github/workflows/data-refresh.yml`에 붙여 넣으면 매일 장 마감 후 스냅샷이 커밋됩니다.
- 워크플로를 못 올리는 동안은 위 두 명령을 직접 실행해 커밋하면 됩니다(스냅샷 기준일이 배지에 표시됨).

---

## 6. 전 종목 데이터 수집 (2026-12)

국내 2,671종목(코스피·코스닥 보통주, ETF/ETN 제외)과 미국 유니버스(나스닥 ∪ S&P 500 ∪ 다우)에 대해
재무·밸류에이션·제품 구성을 수집합니다. 모두 **공개 화면 + 무료 API**, 인증키 불필요입니다.

| 파일 | 내용 | 생성 스크립트 |
| --- | --- | --- |
| `data/companies-kr.json` | 국내 2,671종목 재무(3개년+분기)·밸류에이션·동일업종·리포트 제목 | `scripts/collect_kr.py` |
| `data/companies-products.json` | 국내 제품 구성(제품명·구성비)·사업개요 원문·출처 URL | `scripts/collect_kr.py` |
| `data/us-universe.json` | 미국 유니버스(나스닥/S&P500/다우 태그) | `scripts/us_universe.py` |
| `data/us-extra.json` | 미국 부채·현금흐름·감가상각 프레임 + 시세 기반 밸류에이션 | `scripts/collect_us.py --frames --prices` |
| `data/companies-products-us.json` | 미국 10-K Item 1 제품·사업개요 발췌 | `scripts/collect_us.py --products` |
| `data/company-data.js` | 위 파일을 합친 앱 데이터(`window.SRS_REAL`) | `scripts/merge_universe.py` |
| `data/qa-numbers-last.json` | 수치 교차검증 결과 | `scripts/qa_numbers.py` |

### 출처 등급
- `sourceGrade: "primary"` — SEC 10-K Item 1 원문. 주간 갱신 액션이 자동 반영해도 되는 값입니다.
- `sourceGrade: "aggregator"` — 네이버금융(FnGuide) 요약. `DART 미대조`로 표기하며, 자동 반영하지 말고 제안으로 보냅니다.

### 제품 스키마 (국내·해외 공통)
```json
{"name":"태양광 모듈","sharePct":82.64,"description":null,"use":null,
 "source":"네이버금융 주요제품 매출구성(FnGuide)","sourceUrl":"https://navercomp...","asOf":"2026-12-13","sourceGrade":"aggregator"}
```
비중을 모르면 `sharePct: null`(화면 `비중 미확인`). 구성비 합계가 100%가 아니면 리포트에 `일부 공시`로 표시합니다.

### 재현
```bash
python3 scripts/us_universe.py                 # 미국 유니버스
python3 scripts/collect_us.py --frames --prices # 미국 재무 보강 + 시세
python3 scripts/collect_us.py --products --limit 400  # 10-K 제품(반복 실행으로 이어서)
python3 scripts/collect_kr.py --offset 0 --limit 200  # 국내(반복 실행으로 이어서)
python3 scripts/merge_universe.py               # company-data.js 재생성
python3 scripts/qa_numbers.py                   # 수치 게이트
python3 scripts/report_probe.py --prompts "피노(033790) 기업분석 리포트 작성해줘"
```

## 7. ADR·IFRS(20-F) 커버리지 확충 (2026-12-13)

미국 유니버스 4,676종목 중 재무가 붙은 종목은 2,931개뿐이었습니다. 원인은 세 가지였습니다.

1. `api/xbrl/frames`(us-gaap)는 **USD 단위만** 색인 → EUR·SEK·GBP로 보고하는 20-F 제출사 누락
2. 매출 태그가 `Revenues`가 아닌 회사(전력 `RegulatedAndUnregulatedOperatingRevenue`, 은행 `RevenuesNetOfInterestExpense`, BDC `GrossInvestmentIncomeOperating`) 누락
3. SPAC·워런트·유닛은 재무가 없는 것이 정상인데 분모에 포함

`scripts/collect_adr_ifrs.py`가 이 셋을 나눠 처리합니다.

```bash
python3 scripts/collect_adr_ifrs.py --scan        # 누락 종목 submissions(폼 종류·SIC·도메인)
python3 scripts/collect_adr_ifrs.py --classify    # SPAC·트러스트·워런트·유닛 분리
python3 scripts/collect_adr_ifrs.py --facts       # companyfacts(us-gaap·ifrs-full, 보고 통화 그대로)
python3 scripts/collect_adr_ifrs.py --item4       # 20-F Item 4 사업 개요·품목
python3 scripts/collect_adr_ifrs.py --ir          # 회사 공식 IR·제품 페이지 대조
python3 scripts/collect_adr_ifrs.py --merge       # company-data.js·extras·coverage-report.json 반영
python3 scripts/collect_adr_ifrs.py --status      # 수집 현황
```

### 원칙
- **환산 금지**: EUR 보고 회사는 `currency: "EUR"`, 표 단위 `EUR 백만`으로 싣고 리포트에 보고 통화를 명시합니다.
  보고 통화가 바뀐 회사(예: Genmab DKK→USD)는 **최신 연차보고서 통화**만 쓰고 과거 연도는 비웁니다.
- **지어낸 값 금지**: 매출 태그가 없으면 비우고 `meta.noFin`에 사유를 남깁니다. UI는 그 사유를 그대로 보여 줍니다.
- **항등식 검증**: 자산=부채+자본, 매출−원가=매출총이익을 통과한 값만 표에 싣습니다. 부채 태그가 없으면 자산−자본으로 채우되 `derived`로 표시합니다.
- **2경로**: 사업 설명·제품은 ① 20-F `Item 4. Information on the Company` ② 회사 공식 사이트(IR·제품 페이지)를 모두 확인하고,
  품목별로 `일치(2경로)` / `20-F만` / `IR만`을 기록합니다. 사이트가 403·타임아웃이면 `IR 미확인(사유)`로 남깁니다.

### 결과 (2026-12-13 실행)
| 항목 | 값 |
| --- | --- |
| 유니버스 | 4,676 |
| 운영 실체 | 3,895 (SPAC·트러스트 264 · 워런트·유닛·라이트 517 제외) |
| 재무 확보 | **3,712** (2,931 → +781) |
| 20-F/40-F(IFRS 포함) | 724 |
| ADR(20-F/40-F) 791종목 중 사업설명 확보 | **588** (20-F Item 4 187 · 회사 IR 401) |
| ADR 판매 품목 확보 / 회사 사이트에서 20-F 품목 확인 | 353 / **115** |
| 항등식 검증 통과 | 740개사 2,408건 (미통과 273건은 값 제외) |
| 여전히 비어 있는 운영 종목 | 183 (사유별: 재무태그 없음 101 · XBRL 태그 자체 없음 67 · 수집 실패 15) |

### 파생 파일
| 파일 | 내용 |
| --- | --- |
| `data/collect-adr/scan.json` | 누락·전체 종목의 SEC 제출 유형·SIC·도메인 |
| `data/collect-adr/entity-types.json` | 비운영 종목 분류(사유 포함) |
| `data/collect-adr/facts.json` | companyfacts 추출 시계열(통화·태그·분기) |
| `data/collect-adr/item4.json` | 20-F Item 4 사업 개요·품목·시장·고객·비중 |
| `data/collect-adr/ir.json` | 회사 사이트 설명·제품 페이지·20-F 대조 결과 |
| `data/coverage-report.json` | `us.universeTotal`·`operating`·`matchedFin`·`stillMissing[]` |

### 자동 갱신 등록 (아직 꺼져 있음)
`.github/workflows/`에 파일이 없어 **자동 갱신은 실행되지 않습니다.** GitHub App 권한(`workflows`)이 없어 푸시로는 등록할 수 없습니다.
1. GitHub 웹 → 저장소 → **Add file → Create new file**
2. 파일 이름 `.github/workflows/data-refresh.yml`
3. `scripts/data-refresh.workflow.yml` 내용을 그대로 붙여 넣고 **Commit** (웹 커밋은 App 권한 제약을 받지 않습니다)
4. Actions 탭에서 **Run workflow**로 1회 수동 실행해 성공 확인

등록 전까지 리포트 상단 배지는 `데이터 기준일 … · 갱신 필요(N일 전)`로 오래된 데이터를 표시합니다.

## 8. 뉴스·외신·수시공시 인텔리전스 (2026-12-13)

공시·IR·SEC 재무만으로는 "왜 오늘 이 종목이 움직였나"를 설명할 수 없습니다. 그래서
**국내 전 종목 + 미국 전 종목**의 최근 보도·외신·수시공시를 실제 응답으로 수집해
리포트 05장(인텔리전스)에 붙였습니다.

| 항목 | 값 |
| --- | --- |
| 대상 | 국내 2,671종목 · 미국 6,125종목(운영 실체 5,939 + 큐레이션 ADR) = **8,796종목** |
| 자료 확보 | 국내 **2,670/2,671** · 미국 **5,939/6,125** (0건 187종목은 최근 보도·공시 자체가 없음) |
| 수록 건수 | **43,858건** (뉴스 28,983 · 공시 13,707 · 외신 1,168) |
| 저장 | `data/intel/{kr,us}/{00~63}.json` — 티커 글자코드 합 % 64 샤드. 리포트를 만들 때 **해당 샤드 1개만** fetch |
| 크기 | 19MB (샤드 최대 414KB, gzip 전송 시 ~100KB) |

### 소스와 엔드포인트 (인증키 불필요)

| 소스 | 엔드포인트 | 얻는 것 |
| --- | --- | --- |
| 네이버금융 종목뉴스 | `m.stock.naver.com/api/news/stock/{code}` | 제목·**본문 요약**·매체·원문 링크(직접) |
| 네이버금융 공시 | `m.stock.naver.com/api/stock/{code}/disclosure` | KOSCOM 공시 목록(제목·일시) |
| Google News RSS | `news.google.com/rss/search?q=…&hl=ko|en-US` | 매체·날짜·링크(블룸버그·로이터·Investing.com·WSJ·FT 포함) |
| Yahoo Finance RSS | `feeds.finance.yahoo.com/rss/2.0/headline?s=TICKER` | 제목·**스니펫**·원문 링크 |
| SEC EDGAR full-text | `efts.sec.gov/LATEST/search-index?forms=8-K|6-K` | 최근 8-K·6-K와 **보고 항목 코드**(2.02 실적, 1.01 계약, 5.02 인사 …) |

### 선별 규칙
- 종목당 **최대 6건**, 같은 카테고리 **최대 2건**, 공시 **최대 2건**(뉴스가 밀리지 않게).
- 카테고리 7종으로 분류: 실적 / 수주 / 신제품 / M&A / 규제·리스크 / 밸류에이션·수급 / 산업·정책.
- 거르는 것: 특징주·시황·마감·급등락 기사, 이동평균·주가 등락형 기사, 같은 사건 중복(제목 토큰 3개 이상 겹침).
- 남기는 것: 8-K는 **항목 중요도 순**(2.02 실적 > 1.01 계약 > 5.02 인사), 국내 공시는 잠정실적·공급계약·소송·합병 우선.
- **지어내지 않음**: 요약이 없는 기사(Google News·SEC)는 요약 없이 저장하고 화면에 `요약 미수집 — 원문에서 확인`으로 표시합니다.
  기사 본문을 추정해 쓰지 않습니다.

### 리포트에서 쓰이는 방식
1. `runPipeline`이 프롬프트에서 종목을 해석해 샤드 1개를 미리 받습니다(실패해도 리포트는 그대로 생성).
2. `SRS.applyIntel()`이 인텔리전스 항목·섹션 리드·이슈 분포를 채우고, `규제·리스크` 보도는 **주요 리스크**에 `보도 리스크 —`로 추가합니다.
3. 카드에는 `유형 · 카테고리 · 실측 배지 · 매체 · 날짜 · 원문 보기 ↗`가 붙고, 섹션 말미에 **촉매 후보**와 **리스크 후보**를 따로 모읍니다.
4. Live AI 모드에서는 수집분을 프롬프트에 넣어 모델이 실측 기사·공시를 우선 인용하게 합니다.

### 접근이 막힌 곳 (우회하지 않고 기록)
| 매체 | 상태 | 대응 |
| --- | --- | --- |
| Investing.com | `HTTP 403` (원문 직접 수집 차단) | Google News RSS에 색인된 Investing.com 기사 제목·링크만 수록 |
| Bloomberg / WSJ / FT / Barron's | 유료 페이월 | 제목·매체·날짜·링크만 수록, 본문 없음 |
| DART 원문 | 오픈API 인증키 필요 | 네이버금융 공시 목록(KOSCOM)으로 대체 — 공시 **제목**까지 |
| 국내 종목의 외신 | 한글 사명↔영문 사명 매핑 없음 | 국내 종목은 국내 보도만 수록(외신 커버리지는 미국 종목에 집중) |

### 재수집
```bash
python3 scripts/collect_intel.py --market all --workers 8   # 이어받기(이미 받은 종목은 원응답 캐시 재사용)
python3 scripts/collect_intel.py --market kr --limit 200    # 일부만 점검
python3 scripts/collect_intel.py --market us --fresh        # 원응답 캐시 무시하고 새로
```
샤드 경로 규칙은 수집기와 앱이 **같은 함수**(`bucket = Σ문자코드 % 64`)를 씁니다. 규칙을 바꾸면
`scripts/collect_intel.py`와 `agents-data.js`의 `SRS.intelBucket`을 함께 고쳐야 합니다.

---
