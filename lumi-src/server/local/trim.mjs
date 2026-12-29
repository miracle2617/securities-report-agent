/** 앞뒤의 빈 소리를 잘라 답이 늦게 들리지 않게 한다 */
export function trim(x, rate) {
  const w = Math.round(rate * 0.01), loud = (i) => { let s = 0; for (let k = i; k < Math.min(x.length, i + w); k++) s += x[k] * x[k]; return s / w > 1e-5; };
  let a = 0, b = x.length; while (a + w < b && !loud(a)) a += w; while (b - w > a && !loud(b - w)) b -= w;
  return [Math.max(0, a - Math.round(rate * 0.05)), Math.min(x.length, b + Math.round(rate * 0.12))];
}
