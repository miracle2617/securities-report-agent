import * as THREE from 'three';

const W = 48, H = 28;

/** 머리 중심에서 바깥으로 쏜 광선으로 두상 거리표를 만든다. 머리카락이 피부를 뚫지 않게 하는 기준이다. */
export function buildRadiusMap(pos: ArrayLike<number>, index: ArrayLike<number>, center: THREE.Vector3): (dir: THREE.Vector3) => number {
  const n = index.length / 3, t = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [index[i * 3]! * 3, index[i * 3 + 1]! * 3, index[i * 3 + 2]! * 3];
    for (let k = 0; k < 3; k++) {
      const o = center.getComponent(k);
      t[i * 9 + k] = pos[a + k]! - o;
      t[i * 9 + 3 + k] = pos[b + k]! - pos[a + k]!;
      t[i * 9 + 6 + k] = pos[c + k]! - pos[a + k]!;
    }
  }
  const map = new Float32Array(W * H);
  const cast = (dx: number, dy: number, dz: number): number => {
    let best = 0;
    for (let o = 0; o < t.length; o += 9) {
      const ax = t[o]!, ay = t[o + 1]!, az = t[o + 2]!, ux = t[o + 3]!, uy = t[o + 4]!, uz = t[o + 5]!, vx = t[o + 6]!, vy = t[o + 7]!, vz = t[o + 8]!;
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-12) continue;
      const u = (-ax * px - ay * py - az * pz) / det; if (u < -0.001 || u > 1.001) continue;
      const qx = -ay * uz + az * uy, qy = -az * ux + ax * uz, qz = -ax * uy + ay * ux;
      const v = (dx * qx + dy * qy + dz * qz) / det; if (v < -0.001 || u + v > 1.001) continue;
      const d = (vx * qx + vy * qy + vz * qz) / det; if (d > best) best = d;
    }
    return best;
  };
  let sum = 0, cnt = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const th = (x / W) * Math.PI * 2, ph = ((y + 0.5) / H) * Math.PI, s = Math.sin(ph);
    const r = cast(Math.sin(th) * s, Math.cos(ph), Math.cos(th) * s);
    map[y * W + x] = r; if (r) { sum += r; cnt++; }
  }
  const mean = cnt ? sum / cnt : 0.1;
  for (let i = 0; i < map.length; i++) if (!map[i]) map[i] = map[i - W] || mean;
  return (d) => {
    const x = ((Math.atan2(d.x, d.z) / (Math.PI * 2) + 1) % 1) * W, y = Math.min(H - 1, Math.max(0, (Math.acos(Math.min(1, Math.max(-1, d.y))) / Math.PI) * H - 0.5));
    const x0 = Math.floor(x) % W, x1 = (x0 + 1) % W, y0 = Math.floor(y), y1 = Math.min(H - 1, y0 + 1), fx = x - Math.floor(x), fy = y - y0;
    return (map[y0 * W + x0]! * (1 - fx) + map[y0 * W + x1]! * fx) * (1 - fy) + (map[y1 * W + x0]! * (1 - fx) + map[y1 * W + x1]! * fx) * fy;
  };
}
