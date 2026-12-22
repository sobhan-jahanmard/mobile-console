// Small helpers the match and the picture share
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** An angle between -PI and PI */
export const turn = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
export const angle = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
/** How far p is from the line a-b, and how far along it (0 to 1) */
export function beside(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1e-6, k = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l, 0, 1);
  return { d: Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k), k };
}
