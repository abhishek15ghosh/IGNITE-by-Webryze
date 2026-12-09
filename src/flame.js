import { clamp, smooth } from "./experience.js";

const SIZE = 240;
const ROOT_Y = (SIZE * 31) / 36;
const limit = (n, m) => Math.max(-m, Math.min(m, n));

function noise(t, seed) {
  const hash = (i) => {
    const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return 2 * (v - Math.floor(v)) - 1;
  };
  const i = Math.floor(t);
  return hash(i) + (hash(i + 1) - hash(i)) * smooth(0, 1, t - i);
}

// A stable root, a slower column of hot gas, and a separate, faster tip.
export function combustion(
  frame,
  time,
  wind,
  reduced,
  weakness = 0,
  candle = false,
  downwind = 0,
  tipLag = wind,
) {
  const t = reduced ? 0 : time;
  const flow = reduced && !candle ? 0 : limit(wind + frame.gust, 1.5);
  const body = noise(t * 2.1, 2),
    pulse = noise(t * 4.7, 3);
  const tip = noise(t * 4.1, 5) + 0.35 * noise(t * 8.2, 8);
  const power = frame.flame * (1 - 0.54 * weakness);
  const heat = clamp(
    0.76 +
      0.065 * body +
      0.065 * pulse -
      0.34 * weakness -
      (candle ? 0.08 * downwind : 0),
  );
  // The elongated wick flame shears in cross-flow. Keep the small match
  // in its original coordinate system and preserve its approved response.
  const shear = candle ? Math.tanh(flow * 1.45) : flow;
  const eddy = candle ? Math.abs(shear) * (tip * 3.5 + pulse * 2.2) : 0;
  return {
    power,
    heat,
    candle,
    lean: candle ? shear : 0,
    height:
      78 *
      power *
      (candle ? 1 - 0.32 * downwind : 1) *
      (1 +
        0.066 * pulse +
        0.037 * body -
        (candle ? 0.38 : 0.12) * Math.abs(shear)),
    width:
      9.5 *
      Math.sqrt(power) *
      (candle ? 1 + 0.17 * downwind : 1) *
      (1 - 0.065 * pulse + 0.04 * Math.abs(flow)),
    shoulder: (shear * (candle ? 27 : 5.8) + body * 2.4 + eddy * 0.3) * power,
    tip:
      ((candle
        ? 93 * Math.tanh(1.5 * (0.48 * flow + 0.52 * (tipLag + frame.gust)))
        : shear * 25) +
        body * 4 +
        tip * 3.6 -
        1.1 +
        eddy) *
      (candle ? Math.sqrt(power) : power),
    skew: 0.1 * noise(t * 2.7, 9),
    intensity:
      frame.light *
      (0.935 + 0.031 * pulse + 0.023 * body) *
      (1 - 0.59 * weakness) *
      (candle ? 1 - 0.16 * Math.abs(shear) - 0.1 * Math.max(0, downwind) : 1),
    drift: flow + body * 0.09,
  };
}

function halo(ctx, x, y, width, height, stops) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [position, color] of stops) paint.addColorStop(position, color);
  ctx.fillStyle = paint;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function contour(ctx, w, h, waist, tip, skew, fill) {
  const l = w * (1 + skew),
    r = w * (1 - skew);
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(
    -l,
    0.7,
    -l * 1.16 + waist * 0.2,
    -h * 0.25,
    waist - l * 0.64,
    -h * 0.48,
  );
  ctx.bezierCurveTo(
    waist - l * 0.21,
    -h * 0.67,
    tip - l * 0.15,
    -h * 0.84,
    tip,
    -h,
  );
  ctx.bezierCurveTo(
    tip + r * 0.12,
    -h * 0.83,
    waist + r * 0.56,
    -h * 0.56,
    waist * 0.4 + r,
    -h * 0.34,
  );
  ctx.bezierCurveTo(r * 1.06, -h * 0.13, r * 0.53, 1.8, 0, 1);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Sample the two sides in the normal direction of a curved gas column.
// The root tangent stays vertical even when the tip is almost horizontal.
function wickContour(ctx, f, fill, start = 0, end = 1, thickness = 1) {
  const arch = Math.min(0.83, Math.abs(f.lean) * 0.91);
  const control = f.shoulder * 1.12;
  ctx.beginPath();
  const steps = 30;
  for (let i = 0; i <= 2 * steps; i++) {
    const side = i <= steps ? -1 : 1;
    const u = i <= steps ? i / steps : (2 * steps - i) / steps;
    const v = start + (end - start) * u,
      vv = v * v;
    const x = 3 * (1 - v) * vv * control + vv * v * f.tip;
    const y = -f.height * (v + arch * v * (1 - v));
    const dx = (6 * v - 9 * vv) * control + 3 * vv * f.tip;
    const dy = -f.height * (1 + arch * (1 - 2 * v));
    const radius =
      f.width *
      thickness *
      Math.pow(Math.sin(Math.PI * u), 0.76) *
      (1.4 - 0.94 * u) *
      (1 + side * f.skew);
    const offset = (side * radius) / (Math.hypot(dx, dy) || 1);
    const px = x - dy * offset,
      py = y + dx * offset;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Shared by both light sources. The caller establishes the coordinate system.
export function paintFire(ctx, f) {
  if (f.power < 0.004) return;
  const { height: h, tip, shoulder, width: w, skew, heat } = f;
  ctx.save();
  ctx.globalAlpha = Math.min(1, f.power * 3);
  halo(ctx, shoulder * 0.7, -h * 0.4, w * 5.4, h * 0.83, [
    [0, "rgba(255,177,67,.32)"],
    [0.3, "rgba(255,131,29,.15)"],
    [1, "rgba(255,87,8,0)"],
  ]);
  halo(ctx, shoulder * 0.55, -h * 0.37, w * 1.85, h * 0.65, [
    [0, "rgba(255,216,129,.75)"],
    [0.48, "rgba(255,164,43,.28)"],
    [1, "rgba(255,112,11,0)"],
  ]);
  const shell = ctx.createLinearGradient(0, -h, 0, 2);
  shell.addColorStop(0, `rgba(255,${Math.round(132 + heat * 45)},54,.87)`);
  shell.addColorStop(0.38, "#ffd77c");
  shell.addColorStop(0.68, `rgb(255,241,${Math.round(154 + heat * 48)})`);
  shell.addColorStop(0.83, "#ffdb8c");
  shell.addColorStop(0.94, "rgba(125,144,206,.82)");
  shell.addColorStop(1, "rgba(62,74,147,.23)");
  if (f.candle) wickContour(ctx, f, shell);
  else contour(ctx, w, h, shoulder, tip, skew, shell);
  if (!f.candle) ctx.translate(0, -h * 0.13);
  const core = ctx.createLinearGradient(0, -h * 0.62, 0, 0);
  core.addColorStop(0, "rgba(255,225,154,.35)");
  core.addColorStop(0.47, "#fff9cf");
  core.addColorStop(0.78, "#fff9dc");
  core.addColorStop(1, "rgba(255,215,125,.2)");
  if (f.candle) wickContour(ctx, f, core, 0.12, 0.76, 0.66);
  else
    contour(
      ctx,
      w * 0.67,
      h * 0.66,
      shoulder * 0.68,
      tip * 0.5,
      -skew * 0.8,
      core,
    );
  ctx.restore();
}

export class Flame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true });
    document.body.classList.toggle("no-canvas", !this.ctx);
    this.limit = matchMedia("(pointer:coarse)").matches ? 1.35 : 1.75;
    this.slowFrames = 0;
    this.cssSize = 0;
    this.embers = Array.from({ length: 7 }, (_, i) => ({
      start: i * 0.036,
      vx: Math.sin(i * 4.3) * (12 + i * 2),
      vy: 25 + ((i * 17) % 40),
      life: 0.28 + (i % 4) * 0.11,
      size: 0.45 + (i % 3) * 0.2,
    }));
    // Pre-softened optical density is stamped into a moving plume.
    this.vapour = document.createElement("canvas");
    this.vapour.width = this.vapour.height = 48;
    const brush = this.vapour.getContext("2d");
    if (brush)
      halo(brush, 24, 24, 24, 24, [
        [0, "rgba(209,208,204,.9)"],
        [0.45, "rgba(192,193,193,.54)"],
        [1, "rgba(160,162,166,0)"],
      ]);
  }
  resize(width = this.cssSize) {
    this.cssSize = width;
    const pixels = Math.max(
      1,
      Math.round(width * Math.min(devicePixelRatio || 1, this.limit)),
    );
    if (pixels !== this.canvas.width || pixels !== this.canvas.height)
      this.canvas.width = this.canvas.height = pixels;
  }
  airSource() {
    const b = this.canvas.getBoundingClientRect();
    return {
      x: b.left + b.width * (0.5 + (this.columnX || 0) / SIZE),
      y: b.top + (b.height * (ROOT_Y - (this.columnHeight || 38))) / SIZE,
      radius: Math.max(50, Math.min(150, b.width * 0.59)),
    };
  }
  observeCost(delta) {
    this.slowFrames =
      delta > 0.027 && delta < 0.15
        ? this.slowFrames + 1
        : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 38 && this.limit > 1) {
      this.limit = Math.max(1, this.limit - 0.25);
      this.slowFrames = 0;
      this.resize();
    }
  }
  draw(frame, flow, wind, downwind = 0) {
    this.columnX = 0.37 * flow.shoulder + 0.13 * flow.tip;
    this.columnHeight = 0.5 * flow.height * (1 + 0.36 * Math.abs(flow.lean));
    if (!this.ctx) {
      this.canvas.parentElement.style.setProperty("--flame", flow.power);
      return;
    }
    const ctx = this.ctx,
      scale = this.canvas.width / SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.translate(SIZE / 2, ROOT_Y);
    paintFire(ctx, flow);
    if (frame.coal > 0.001) {
      const hot = frame.coal;
      ctx.globalAlpha = hot * (1 - flow.power * 0.65);
      halo(ctx, 0.5, 0.4, 2.5 + hot * 2, 1.9 + hot, [
        [
          0,
          `rgb(255,${Math.round(45 + 145 * hot)},${Math.round(18 + 81 * hot)})`,
        ],
        [0.45, "#dc541f"],
        [1, "rgba(167,37,12,0)"],
      ]);
      ctx.globalAlpha = 1;
    }
    if (frame.sparks >= 0 && frame.sparks < 1) {
      for (const p of this.embers) {
        const age = frame.sparks - p.start;
        if (age < 0 || age >= p.life) continue;
        ctx.globalAlpha = (1 - age / p.life) * 0.85;
        ctx.fillStyle = "#ffd391";
        ctx.beginPath();
        ctx.ellipse(
          p.vx * age + wind * age * 12,
          -p.vy * age - 6 * age * age,
          p.size,
          p.size * 1.4,
          0.2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    if (frame.smoke > 0) this.drawSmoke(ctx, frame.smoke, wind, downwind);
    ctx.restore();
  }
  drawSmoke(ctx, t, wind, downwind) {
    // Sample emission time along the column; the leading edge survives after the source cools.
    const count = this.limit <= 1.25 ? 62 : 88,
      lifetime = 2.65;
    for (let i = 0; i < count; i++) {
      const age = (i / (count - 1)) * lifetime,
        birth = t - age;
      if (birth < 0 || birth > 1.2) continue;
      const density = (1 - smooth(0.4, 1.2, birth)) * smooth(0, 0.14, birth);
      const spread = 1.4 + age * 3.6;
      const bend =
        age *
        (4 * Math.sin(age * 4.1 - birth * 2.4) +
          4.3 * noise(age * 0.88 - birth, 11) +
          wind * 30);
      const x = bend + age * 2.3 * Math.sin(birth * 5 + age * 2.7);
      const y = -age * (50 + 4 * noise(birth, 6) - 13 * downwind);
      ctx.globalAlpha =
        0.18 * density * (1 - smooth(0.65, lifetime, age)) * (88 / count);
      ctx.drawImage(
        this.vapour,
        x - spread,
        y - spread * 0.72,
        2 * spread,
        1.44 * spread,
      );
    }
  }
}
