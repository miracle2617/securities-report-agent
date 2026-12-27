import { type HologramColor, type HologramPatch, type HologramState, LIMITS } from '../state/hologram';

const COLOR: [RegExp, HologramColor, string][] = [[/보라|자주|퍼플/, 'violet', '보라색으로'], [/금색|금빛|황금|노란|노랑|골드/, 'gold', '금색으로'], [/청백|하늘색|흰색|하얀|하얗|원래\s?색|기본\s?색/, 'ice', '청백색으로'], [/파란|파랑|파랗|푸른|블루/, 'blue', '파란색으로']];
const ASK = /(바꿔|바꾸|변해|변신|만들어|해\s?줘|해\s?주|해\s?봐|해\s?볼래|되어|돼\s?줘|하자|부탁|보여\s?줘|봐\s?줘|돌려|돌아|줄래|주세요|줘)/;
const clamp = (v: number, [a, b]: readonly [number, number]): number => Math.round(Math.min(b, Math.max(a, v)) * 100) / 100;

/** "보라색으로 바꿔 줘"처럼 화면을 바꿔 달라는 부탁만 골라낸다. 묻는 말("보라색은 왜 신비로워?")은 건드리지 않는다. */
export function lookRequest(text: string, now: Readonly<HologramState>): { patch: HologramPatch; reply: string } | null {
  const t = text.trim(); if (t.length > 40 || /(왜|뭐|무엇|어떤|어떻게|누구|언제|어디|까\?|나요|니\?|가\?)/.test(t)) return null;
  const patch: HologramPatch = {}, did: string[] = [], ask = ASK.test(t);
  const color = COLOR.find(([r]) => r.test(t)); if (color && (ask || /(으로|로)[.!~\s]*$/.test(t))) { patch.color = color[1]; did.push(`${color[2]} 바꿨어요`); }
  const little = /조금|살짝|약간/.test(t) ? 0.15 : /많이|아주|훨씬|확/.test(t) ? 0.4 : 0.25;
  if (/어둡게|어두워\s?져|밝기.*(낮|줄)|불.*줄/.test(t)) { patch.brightness = clamp(now.brightness - little, LIMITS.brightness); did.push('조금 어둡게 했어요'); }
  else if (/밝게|밝아\s?져|환하게|밝기.*(높|올)/.test(t)) { patch.brightness = clamp(now.brightness + little, LIMITS.brightness); did.push('더 밝게 했어요'); }
  const look = /(봐|보세요|봐요|돌려|돌아|향해|쳐다)/.test(t);
  if (look && /정면|앞을|앞으로|나를|날\s|이쪽|여기/.test(t)) { patch.yaw = 0; did.push('정면을 보고 있어요'); } else if (look && /오른/.test(t)) { patch.yaw = 22; did.push('화면 오른쪽을 볼게요'); } else if (look && /왼/.test(t)) { patch.yaw = -22; did.push('화면 왼쪽을 볼게요'); }
  if (/(웃어|미소|웃는\s?얼굴|스마일)/.test(t) && (ask || /웃어/.test(t))) { patch.gesture = 'smile'; did.push('이렇게 웃어 볼게요'); } else if (/끄덕/.test(t)) { patch.gesture = 'nod'; did.push('고개를 끄덕였어요'); }
  if (/(처음|원래)\s?(모습|상태|대로)/.test(t) && (ask || /로[.!\s]*$/.test(t))) return { patch: { color: 'ice', brightness: 1, yaw: 0, gesture: 'neutral' }, reply: '네, 처음 모습으로 돌아왔어요.' };
  return did.length ? { patch, reply: `네, ${did.map((d, i) => (i < did.length - 1 ? d.replace(/꿨어요$/, '꾸고').replace(/했어요$/, '하고').replace(/있어요$/, '있고').replace(/볼게요$/, '보고').replace(/였어요$/, '이고') : d)).join(', ')}.` } : null;
}
