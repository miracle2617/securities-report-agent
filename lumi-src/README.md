# lumi-src — LUMI 기업분석 홀로그램 Q&A 소스

`lumi/`에 배포된 빌드 결과물의 소스입니다. 루미 원본(LUMI · 루미)의 3D 홀로그램(Stage·avatar·scene)을 그대로 두고,
대화 부분을 `src/equity/`의 실데이터 엔진(EquityData·EquityEngine)과 브라우저 한국어 음성·한글 자모 입모양(SpeechEngine·visemes)으로 바꿨습니다.

## 빌드
```bash
npm ci
npm run build          # dist/ 생성 (public/models/lumi.glb 포함)
# dist/index.html, dist/assets/, dist/models/ 를 ../lumi/ 로 복사 (../lumi/data/ 는 유지)
```
3D 모델 `public/models/lumi.glb`(11MB)는 저장소 용량 때문에 여기 넣지 않았습니다.
빌드 전에 `lumi/models/lumi.glb`를 `lumi-src/public/models/lumi.glb`로 복사해 주세요.

## 데이터
- 검색 인덱스 `lumi/data/search-index.json`, 해외 연간 요약 `lumi/data/us-fundamentals.json`은
  저장소 루트에서 `python3 scripts/build_lumi_index.py`로 다시 만듭니다 (주간 갱신 뒤 실행).
- 재무·분기·공시·뉴스·리서치·섹터·제품 원본은 `../data/`의 실데이터를 브라우저에서 실시간으로 읽습니다.
