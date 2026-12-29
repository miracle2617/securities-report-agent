# 에셋과 출처

| 파일 | 무엇 | 출처 | 라이선스 |
|---|---|---|---|
| `public/models/lumi.glb` | 루미 얼굴(뼈대, 표정 46개, 안구, 속눈썹, 치아, 혀) | [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) `da5f95a607f5e6b37755b38d3385d7f2853732e5` 의 OBJ를 `scripts/build-avatar.mjs`로 변형 | MIT |
| `src/avatar/canonical-face.json` | 모델 파일이 없을 때 쓰는 기본 얼굴의 정점 | [MediaPipe](https://github.com/google-ai-edge/mediapipe) v0.10.21 `canonical_face_model.obj` | Apache-2.0 |
| `refs/LUMI_DataHologram.png` | 화면 모습의 기준 사진 | 사용자가 대화에서 준 그림 | 권리 미확인. 비교·보정용이며 빌드 결과에 들어가지 않음 |
| `src/avatar/photo-tone.ts` | 위 사진의 흐린 밝기만 남긴 128×72칸 표 | `scripts/fit-tone.mjs`가 계산 | 위 사진에서 나온 값 |
| `three` 0.188.0 | 3D 그리기 | npm | MIT |
| `../lumi/voice/*` (약 139MB) | Supertonic 3 int8 목소리 모델 조각(`files.json`·`*.bin`, 모델은 바꾸지 않고 이진 조각으로 나눠 담음) + `LICENSE` | GitHub `k2-fsa/sherpa-onnx` 릴리스 `tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2` (Supertone Inc.) | 가중치 OpenRAIL-M(남을 속이거나 해치는 일 등에 쓰지 못함), 코드 MIT |
| `../lumi/licenses/VOICE-NOTICE.txt` | 목소리·발음 찾기·실행기 출처와 사용 제한 고지 | 원본 루미 프로젝트 | 위와 같음 |
| `src/web/supertonic.mjs` · `align.mjs` · `align-net.json` · `voice.worker.ts` | 브라우저에서 Supertonic 3를 실행하고 발음 시각을 찾는 코드(원본 루미와 같음) | 원본 루미 프로젝트 | 코드 MIT. `align-net.json`은 `korean_mfa` v3.0.0(CC BY 4.0)이 찾은 시각으로 가르친 직접 만든 작은 신경망 |
| `onnxruntime-web` 1.31.1 (`../lumi/assets/ort-wasm-*.wasm`) | 목소리·정렬 신경망 실행기 | npm | MIT |
| `server/local/korean.mjs` · `trim.mjs` · `persona.mjs` | 읽을 말 변환·소리 나는 대로 적기·앞뒤 빈 소리 자르기(원본 루미와 같음) | 원본 루미 프로젝트 | 원본과 같음 |

라이선스 사본은 `assets/licenses/`와 `../lumi/licenses/`에 있습니다.

웹(기업분석 Q&A) 쪽 목소리은 `설정 → 대화`의 OpenAI HD 모드에서 사용자가 저장한 본인 키로만 OpenAI API를 호출합니다(기본은 브라우저 안 Supertonic 3 합성).
목소리는 AI가 만든 소리입니다. 실제 사람의 말인 것처럼 속이는 데 쓰지 마세요.

## 무료 대화에 쓰는 AI

저장소와 빌드 결과에는 들어 있지 않습니다. 사용자가 ‘무료 AI 받기’를 누르면 아래 주소에서 받고, 미리 적어 둔 지문(sha256)과 같은지 확인합니다.

| 하는 일 | 무엇 | 받는 곳 | 라이선스 |
|---|---|---|---|
| 답 만들기 | Gemma 4 E2B-it QAT Q4 (Google) | Docker Hub `ai/gemma4` | Apache-2.0 |
| 목소리 | Supertonic 3 int8 (Supertone) | GitHub `k2-fsa/sherpa-onnx` 릴리스 `tts-models` | 가중치 OpenRAIL-M(남을 속이거나 해치는 일 등에 쓰지 못함), 코드 MIT |
| 발음 시각 찾기 | Montreal Forced Aligner `korean_mfa` v3.0.0 | GitHub `MontrealCorpusTools/mfa-models` 릴리스 | CC BY 4.0. 원본 모델은 그대로 쓰고, 발음 사전은 새로 만들었습니다 |
| 답 AI 실행 | `node-llama-cpp` 3.22.5 | npm | MIT |
| 목소리·발음 실행 | `sherpa-onnx-node` 2.0.4 | npm | Apache-2.0 |

웹판(`npm run build:web`)에는 위 목소리 모델이 글자로 옮겨져 함께 들어갑니다(모델은 바꾸지 않음). 발음 시각은 `src/web/align-net.json`이 찾습니다. 직접 만든 작은 신경망이고, `korean_mfa`(CC BY 4.0)가 찾은 시각으로 가르쳤습니다. 실행은 `onnxruntime-web` 1.31.1(MIT)이 맡습니다. 출처와 사용 제한은 `assets/licenses/VOICE-NOTICE.txt`에 있고, 웹판에도 함께 들어갑니다.

목소리는 AI가 만든 소리입니다. 실제 사람의 말인 것처럼 속이는 데 쓰지 마세요.

## 바꾼 내용

- **lumi.glb**: 여러 생김새 성분을 섞고 코·입술·턱을 다듬어 루미만의 비율을 만들었습니다. 특정 인물을 본뜨지 않았습니다. 턱 회전, 목·머리 뼈, 눈 깜빡임 중간 모양, 가림 정보(`_MASK`), 속눈썹·눈썹 털을 새로 만들어 붙였습니다.
- **canonical-face.json**: 정점 번호는 그대로 두고 소수점 넷째 자리로 반올림했습니다. 두상·목·눈·입안은 실행할 때 코드로 만듭니다.
- 머리카락, 빛 조각, 배경, 진주빛 재질은 모두 코드로 그립니다. 그림 텍스처나 글꼴 파일은 쓰지 않습니다.

## 기준 사진에 대해

기본 화면은 사용자가 준 사진의 명암 배치를 재서 3D 얼굴에 입힌 것입니다. 사진의 권리는 확인하지 못했습니다. 바깥에 공개하거나 판매하기 전에 사진의 권리를 확인해 주세요. 표를 쓰지 않으려면 설정에서 ‘진주빛 인물’을 고르거나, 다른 사진으로 `scripts/fit-tone.mjs`를 다시 실행하면 됩니다.

## 다시 만들기

```bash
git clone https://github.com/ICT-VGL/ICT-FaceKit <폴더>
git -C <폴더> checkout da5f95a607f5e6b37755b38d3385d7f2853732e5
node scripts/build-avatar.mjs <폴더>

npm run dev                    # 켜 둔 채로 다른 창에서
node scripts/fit-tone.mjs 8    # 사진의 명암을 다시 맞춤
```
