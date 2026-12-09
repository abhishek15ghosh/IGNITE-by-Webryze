import { clamp, smooth } from "./experience.js";

// Native scroll controls a continuous dolly toward the wick, a low pass over the
// wax and a pullback. Offsets use plate fractions so portrait and landscape agree.
const stops = [
  [0, 0, 0, 0],
  [0.23, 0.37, -0.004, 0.004],
  [0.51, 1, 0.012, 0.012],
  [0.76, 0.77, -0.015, -0.058],
  [1, 0.12, 0, 0],
];
export function cameraPose(progress, portrait) {
  const p = clamp(progress);
  const i = stops.findIndex((s, index) => index > 0 && p <= s[0]);
  const a = stops[i - 1],
    b = stops[i],
    t = smooth(a[0], b[0], p);
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return {
    scale: 1 + mix(1) * (portrait ? 0.57 : 0.86),
    x: mix(2),
    y: mix(3) * (portrait ? 0.72 : 1),
  };
}
