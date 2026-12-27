import type { MouthShape } from '../avatar/behavior';

export type ConnectionState = 'idle' | 'connecting' | 'ready' | 'recovering' | 'error' | 'closed';
export type TurnState = 'waiting' | 'listening' | 'thinking' | 'speaking' | 'interrupted';
export type VadPreset = 'server' | 'server_patient' | 'semantic';

export const ERROR_TEXT = {
  no_key: '서버에 API 키가 없어요. 프로젝트의 .env 파일에 키를 넣고 서버를 다시 시작해 주세요.',
  auth: 'API 키가 올바르지 않아요. .env의 키를 확인한 뒤 서버를 다시 시작해 주세요.',
  forbidden: '이 키로는 음성 대화를 쓸 권한이 없어요. OpenAI 계정의 권한과 지역을 확인해 주세요.',
  quota: 'OpenAI 사용 한도나 잔액을 다 썼어요. 결제 설정을 확인해 주세요.',
  rate_limited: '요청이 너무 잦아요. 잠시 뒤에 다시 눌러 주세요.',
  model_unavailable: '고른 음성 모델을 쓸 수 없어요. 설정에서 다른 모델을 골라 주세요.',
  voice_unavailable: '고른 목소리를 쓸 수 없어요. 설정에서 다른 목소리를 골라 주세요.',
  timeout: '음성 서비스가 제때 답하지 않았어요. 잠시 뒤 다시 연결해 주세요.',
  upstream: '음성 서비스에 문제가 있어요. 잠시 뒤 다시 연결해 주세요.',
  upstream_network: '음성 서비스에 닿지 못했어요. 인터넷 연결을 확인해 주세요.',
  gateway_down: '루미 서버가 꺼져 있어요. npm run dev로 다시 시작해 주세요.',
  bad_origin: '허용되지 않은 주소에서 열었어요. 안내된 주소(127.0.0.1)로 접속해 주세요.',
  lost: '연결이 끊겼어요. 마이크를 껐어요. 다시 연결하면 새 대화로 시작해요.',
  mic_denied: '마이크가 막혀 있어요. 글로 질문하면 목소리로 답해 드려요.',
  mic_missing: '마이크를 찾지 못했어요. 글로 질문하면 목소리로 답해 드려요.',
  mic_busy: '다른 앱이 마이크를 쓰고 있어요. 그 앱을 닫거나 글로 질문해 주세요.',
  unsupported: '이 브라우저는 음성 대화를 지원하지 않아요. 최신 Chrome이나 Edge를 써 주세요.',
  response_failed: '답변을 만들지 못했어요. 한 번 더 말씀해 주세요.',
  local_missing: '무료 AI를 아직 받지 않았어요. 아래 버튼을 한 번만 눌러 주세요.',
  local_network: '파일을 받다가 끊겼어요. 인터넷을 확인하고 다시 눌러 주세요. 받던 곳부터 이어서 받아요.',
  local_disk: '저장 공간이 모자라요. 4GB쯤 비운 뒤 다시 눌러 주세요.',
  local_hash: '받은 파일이 원본과 달라서 지웠어요. 다시 눌러 주세요.',
  local_unpack: '받은 파일을 풀지 못했어요. README의 "무료 대화가 안 될 때"를 봐 주세요.',
  local_engine: '이 컴퓨터에서 무료 AI를 켜지 못했어요. 메모리가 4GB쯤 비어 있는지 보고, 안 되면 npm install을 다시 해 주세요.',
  web_claude: '이 화면에서는 Claude에게 물어볼 수 없어요. Claude에 로그인한 뒤 claude.ai나 Claude 앱에서 이 페이지를 열어 주세요.',
  web_denied: 'Claude를 쓰는 것을 허락하지 않아서 답할 수 없어요. 화면을 새로 고치고 다시 물어본 뒤 허용을 눌러 주세요.',
  web_limit: '지금은 Claude를 너무 많이 썼어요. 조금 쉬었다가 다시 물어봐 주세요.',
  web_refused: '이 질문에는 답해 드릴 수 없어요. 다른 이야기를 해 볼까요?',
  web_voice: '이 기기에서 목소리를 켜지 못했어요. 다른 앱이나 탭을 닫고 화면을 새로 고쳐 주세요.',
  local_failed: '답을 만들다가 문제가 생겼어요. 한 번 더 물어봐 주세요.',
} as const;
export type ErrorCode = keyof typeof ERROR_TEXT;
export class VoiceError extends Error { constructor(readonly code: ErrorCode) { super(ERROR_TEXT[code]); } }

export interface Caption { id: string; role: 'lumi' | 'user'; text: string; final: boolean; interrupted: boolean }

export type VoiceEvent =
  | { type: 'connection'; state: ConnectionState; error?: ErrorCode }
  | { type: 'turn'; state: TurnState }
  | { type: 'caption'; caption: Caption }
  | { type: 'notice'; code: ErrorCode }
  | { type: 'playback-blocked'; blocked: boolean }
  | { type: 'mic'; open: boolean; muted: boolean }
  | { type: 'stage'; name: string };

export interface ConnectOptions { microphone: boolean; greeting: boolean; model?: string; voice?: string; vad: VadPreset; transcribe: boolean }

/** 다른 음성 엔진으로 바꿀 때 지켜야 할 약속 */
export interface VoiceProvider {
  connect(o: ConnectOptions): Promise<void>;
  sendText(text: string): void;
  mute(on: boolean): void;
  /** 버튼·Esc로 말을 멈춘다. 마이크 상태는 그대로 둔다. */
  interrupt(): void;
  close(): void;
  subscribe(fn: (e: VoiceEvent) => void): () => void;
  /** 화면을 그릴 때마다 부른다 */
  tick(dt: number): void;
  /** 발음 시각을 아는 음성만 준다. 없거나 null이면 소리 크기로 입을 움직인다. offset은 초 */
  mouth?(offset: number): Readonly<MouthShape> | null;
  resources(): Record<string, unknown>;
  /** 루미의 소리. 화면은 여기서만 입 모양을 얻는다. */
  readonly output: AudioOutputLike;
}
export interface AudioOutputLike { silence(): void; restore(): void; level(): number }
