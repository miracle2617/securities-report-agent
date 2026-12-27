import type { QAAnswer } from './types';

export interface OpenAIConfig { key: string; model: string }

const SYSTEM = `너는 한국 기업분석 에이전트의 홀로그램 진행자 '루미'다.
아래 [실데이터 근거]에 적힌 값만 사용해서 한국어 3~5문장으로 자연스럽게 말해라.
절대 규칙:
1. 근거에 없는 숫자·공시·뉴스·전망을 지어내지 마라. 없으면 "확인된 데이터 없음"이라고 말해라.
2. 통화 단위를 지켜라. USD·EUR 등 해외 종목 금액에 '원'을 붙이지 마라(달러·유로 그대로). 보고 통화를 바꿔 말하지 마라.
3. 숫자는 근거의 숫자를 그대로 쓰고 임의 반올림·환산하지 마라.
4. 마크다운 기호(#, *, -), URL, 이모지를 쓰지 마라. 소리 내어 읽기 좋은 짧은 문장으로 말해라.
5. 첫 문장에서 질문에 바로 답해라. "살펴보겠습니다", "결론적으로" 같은 군더더기 없이 말해라.`;

function trimFacts(answer: QAAnswer): string {
  let s = '';
  try { s = JSON.stringify(answer.facts ?? {}); } catch { s = ''; }
  if (s.length > 14000) s = s.slice(0, 14000);
  return s;
}

/** 선택형 BYOK 모드: 사용자가 넣은 OpenAI 키로 이미 수집한 실데이터 근거만 넘겨 대화형 문장을 만든다 */
export async function converseOpenAI(question: string, answer: QAAnswer, cfg: OpenAIConfig, signal?: AbortSignal): Promise<string> {
  const body = {
    model: cfg.model || 'gpt-4o-mini',
    temperature: 0.2,
    max_tokens: 400,
    messages: [
      { role: 'system', content: SYSTEM },
      {
        role: 'user',
        content: `질문: ${question}\n제목: ${answer.title}\n부제: ${answer.subtitle ?? ''}\n\n[기본 요약]\n${answer.say}\n\n[실데이터 근거 JSON]\n${trimFacts(answer)}`,
      },
    ],
  };
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify(body),
    signal,
  });
  if (!r.ok) {
    let msg = `HTTP ${r.status}`;
    try { const j = (await r.json()) as { error?: { message?: string } }; if (j?.error?.message) msg = j.error.message; } catch { /* noop */ }
    if (r.status === 401) msg = 'API 키가 올바르지 않음';
    else if (r.status === 429) msg = '사용 한도 또는 잔액 부족';
    throw new Error(msg);
  }
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return (j.choices?.[0]?.message?.content ?? '').trim();
}
