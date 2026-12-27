import { type HologramStore, parseHologramArgs, TOOL_NAME } from '../state/hologram';
import type { ToolCall } from './turns';

/** 등록된 화면 도구 하나만 실행한다. 파일·시스템·외부 기기에는 닿지 않는다. */
export function runTool(store: HologramStore, call: ToolCall): Record<string, unknown> {
  const state = (): Record<string, unknown> => ({ ...store.get() });
  if (call.name !== TOOL_NAME) return { ok: false, error: '지원하지 않는 도구입니다.', state: state() };
  let raw: unknown; try { raw = JSON.parse(call.args); } catch { return { ok: false, error: '인자를 읽을 수 없습니다.', state: state() }; }
  const r = parseHologramArgs(raw); if (!r.ok) return { ok: false, error: r.error, state: state() };
  return { ok: true, applied: r.patch, state: { ...store.apply(r.patch) } };
}
