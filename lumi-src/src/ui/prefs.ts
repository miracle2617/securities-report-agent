import type { RenderStyle } from '../avatar/driver';
import type { QualityMode } from '../scene/quality';
import type { VadPreset } from '../voice/types';

/** 화면 취향만 저장한다. 대화·이름·소리·키는 저장하지 않는다. */
export type EngineName = 'local' | 'openai';
export interface Prefs { engine: EngineName; localVoice: number; style: RenderStyle; quality: QualityMode; captions: boolean; captionSize: number; greeting: boolean; userCaptions: boolean; model: string; voice: string; vad: VadPreset; lipOffset: number; motion: 'system' | 'reduce' | 'full' }
const DEFAULTS: Prefs = { engine: 'local', localVoice: 0, style: 'data', quality: 'auto', captions: true, captionSize: 1, greeting: true, userCaptions: false, model: '', voice: '', vad: 'server', lipOffset: 0, motion: 'system' };
const KEY = 'lumi.prefs.v1';

export function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>, p: Prefs = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS) as (keyof Prefs)[]) if (typeof raw[k] === typeof DEFAULTS[k]) (p as unknown as Record<string, unknown>)[k] = raw[k];
    if (!['local', 'openai'].includes(p.engine)) p.engine = 'local'; if (!Number.isInteger(p.localVoice) || p.localVoice < 0 || p.localVoice > 9) p.localVoice = 0;
    if (!['data', 'portrait'].includes(p.style)) p.style = 'data'; if (!['auto', 'high', 'balanced', 'low'].includes(p.quality)) p.quality = 'auto'; if (!['server', 'server_patient', 'semantic'].includes(p.vad)) p.vad = 'server';
    p.captionSize = Math.min(1.8, Math.max(0.8, p.captionSize)); return p;
  } catch { return { ...DEFAULTS }; }
}
export function savePrefs(p: Prefs): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 저장 공간이 막혀도 앱은 돈다 */ } }
