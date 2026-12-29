# lumi-src — LUMI 기업분석 홀로그램 Q&A 소스

`lumi/`에 배포된 빌드 결과물의 소스입니다. 루미 원본(LUMI · 루미)의 3D 홀로그램(Stage·avatar·scene)을 그대로 두고,
대화 부분을 `src/equity/`의 실데이터 엔진(EquityData·EquityEngine)과 신경망 한국어 목소리·실시간 한글 입모양으로 바꿨습니다.

## 바뀐 점 (2026-12-29)

- **자연스러운 목소리**: `Supertonic 3` int8 신경망 TTS를 Web Worker(`src/equity/voice.worker.ts` → `src/web/supertonic.mjs`·`align.mjs`)에서
  44.1kHz로 직접 합성합니다(API 키 없음, 무료). 모델(약 139MB)은 `lumi/voice/`의 이진 조각에서 처음 한 번만 받아 Cache API에 두고
  다음 방문부터는 저장소에서 바로 읽습니다. 화면 머리글에 받는 진행률이 보이고, `설정 → 대화`에서 엔진·화자(10가지)·속도를 고릅니다.
  - 선택형 **OpenAI HD**(`gpt-4o-mini-tts`/`tts-1`, 기본 `coral`) — 사용자가 `OpenAI 대화형 모드`에 저장한 API 키로만 호출(PCM 24kHz 스트리밍).
  - 준비 중이거나 기본 음성만 있는 기기에서는 브라우저 한국어 음성(Web Speech)으로 자동 대체합니다.
- **끊김 없는 실시간 립싱크**: 합성된 실제 PCM과 발음 시각표(정렬 신경망 `src/web/align-net.json` + `src/voice/phones.ts`의 `MouthTrack`)를 받아
  `AudioContext.currentTime`(출력 지연 보정)을 유일한 시계로 재생합니다. 답을 18~32자 호흡 마디로 나눠 워커 대기줄에 미리 넣어 두고,
  첫 마디가 나오는 즉시 재생하면서 다음 마디를 이어 합성합니다(문장 사이 25ms). 소리 크기(loudness)로 턱 벌림을 조절하고
  ㅁ·ㅂ·ㅍ는 입술을 짧고 또렷하게 닫습니다.
- **빛 빗줄기 등장**: 페이지를 열거나 모델이 나타날 때 `src/scene/data-hologram.ts`의 커스텀 GLSL 안에서
  원경·중경·근경 세 겹 빛 빗줄기(시차·반짝임·빛 입자)가 위에서 아래로 쏟아지고, 스캔 전선이 지나는 높이부터 홀로그램이 피어나며
  바닥에 잔광·빛 입자가 안착한 뒤 약 3.4초에 걸쳐 평상 오라로 이어집니다. `prefers-reduced-motion`이면 건너뛰고,
  머리글의 `✦ 등장 다시 보기`(모바일은 `✦`) 또는 설정의 `✦ 빛 빗줄기 등장 다시 보기`로 언제든 다시 볼 수 있습니다.
  - 고해상도: `quality.ts`가 기기 배율을 최대 2.5배까지 반영하고 `고화질`은 4K 버퍼까지 허용합니다.

## 빌드

```bash
npm ci
mkdir -p public/models && cp ../lumi/models/lumi.glb public/models/lumi.glb   # 3D 모델(11MB)은 저장소 용량 때문에 여기 두지 않음
npm run build          # dist/ 생성 (public/models/lumi.glb, assets/ort-wasm-*.wasm 포함)
# dist/index.html, dist/assets/ 를 ../lumi/ 로 복사하고 dist/models/lumi.glb 는 ../lumi/models/ 로 (../lumi/data·voice·licenses 는 유지)
```

`../lumi/voice/`(Supertonic 3 int8 모델 조각, 약 139MB, `files.json`)는 아래처럼 다시 만들 수 있습니다.

```bash
node scripts/pack-voice.mjs <supertonic-3-int8-모델 폴더> ../lumi
# 모델: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
# 폴더 안: duration_predictor.int8.onnx, text_encoder.int8.onnx, vector_estimator.int8.onnx,
#          vocoder.int8.onnx, voice.bin, unicode_indexer.bin, LICENSE
```

## 데이터

- 검색 인덱스 `lumi/data/search-index.json`, 해외 연간 요약 `lumi/data/us-fundamentals.json`은
  저장소 루트에서 `python3 scripts/build_lumi_index.py`로 다시 만듭니다 (주간 갱신 뒤 실행).
- 재무·분기·공시·뉴스·리서치·섹터·제품 원본은 `../data/`의 실데이터를 브라우저에서 실시간으로 읽습니다.

## 검사

```bash
npx tsc --noEmit
npx vitest run
```
