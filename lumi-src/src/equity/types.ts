export type Market = 'kr' | 'us';

export interface IndexEntry {
  k: string;
  m: Market;
  n: string;
  en?: string;
  mk?: string;
  ex?: string;
  a: string[];
}

export interface CompanyRef {
  market: Market;
  key: string;
  name: string;
  en?: string;
  ticker?: string;
  code?: string;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface MetricItem {
  label: string;
  value: string;
  sub?: string;
  tone?: 'up' | 'down' | 'flat';
}

export interface ListItem {
  title: string;
  meta?: string;
  text?: string;
  url?: string;
  tag?: string;
}

export type Block =
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'metrics'; items: MetricItem[] }
  | { type: 'table'; cols: string[]; rows: string[][]; note?: string; compact?: boolean }
  | { type: 'list'; title?: string; items: ListItem[] }
  | { type: 'missing'; text: string }
  | { type: 'chips'; label?: string; items: string[] };

export interface QAAnswer {
  intent: string[];
  title: string;
  subtitle?: string;
  say: string;
  blocks: Block[];
  sources: SourceLink[];
  chips: string[];
  company?: CompanyRef;
  /** 카드에 넣지 않고 OpenAI 대화형 모드에만 넘기는 실데이터 요약 (숫자·근거 그대로) */
  facts?: unknown;
  datasets: string[];
  asOf?: string;
}

export interface LatencyInfo {
  firstFeedbackMs: number;
  answerMs: number;
  lookupMs: number;
  dataMs: number;
  speechStartMs: number | null;
  cached: boolean;
}
