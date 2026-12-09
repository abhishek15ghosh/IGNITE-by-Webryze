import { clamp, smooth } from "./experience.js";

// Input deposits a signed gust. The render clock transports it to the flame;
// holding the cursor still never supplies more wind.
export class Airflow {
  constructor() {
    this.reset();
  }

  reset() {
    this.release();
    this.clock = this.impulse = this.velocity = this.strain = 0;
    this.lift = this.verticalImpulse = this.tipWind = 0;
    this.lastInput = -Infinity;
  }

  release() {
    this.last = null;
    this.dirX = this.dirY = this.stroke = 0;
  }

  move(x, y, stamp, source) {
    const previous = this.last;
    if (!previous) {
      this.last = { x, y, stamp };
      this.stroke = this.dirX = this.dirY = 0;
      return;
    }
    const dx = x - previous.x,
      dy = y - previous.y;
    const length2 = dx * dx + dy * dy;
    if (length2 < 0.04 || stamp - previous.stamp < 1) return;
    this.last = { x, y, stamp };
    const radius = source.radius;
    const t = clamp(
      ((source.x - previous.x) * dx + (source.y - previous.y) * dy) / length2,
    );
    const distance = Math.hypot(
      previous.x + t * dx - source.x,
      previous.y + t * dy - source.y,
    );
    const near = 1 - smooth(0.45, 1.95, distance / radius);
    // A first movement after resting may arrive as one coalesced segment.
    // Use a conservative transfer for that sample. Its speed is unknown, so
    // only subsequent timestamped samples may contribute to extinction.
    const fromRest = stamp - previous.stamp > 280;
    const dt = fromRest
      ? 0.09
      : Math.max(0.001, Math.min(0.16, (stamp - previous.stamp) / 1000));
    const length = Math.sqrt(length2);
    const speed = length / dt,
      nx = dx / length,
      ny = dy / length;
    const strength =
      near * Math.tanh(speed / (radius * 2.55)) * (fromRest ? 0.72 : 1);
    const response = 1 - Math.exp(-dt * 24 - length / (radius * 0.25));
    this.impulse += (nx * strength - this.impulse) * response;
    this.verticalImpulse += (ny * strength - this.verticalImpulse) * response;
    if (near > 0.05) this.lastInput = this.clock;

    // A reversal starts a new stroke; tiny changes of heading cannot make
    // a single sweep count twice. Duration and swept distance both matter.
    if (nx * this.dirX + ny * this.dirY < -0.25 || stamp - previous.stamp > 160)
      this.stroke = 0;
    this.dirX = nx;
    this.dirY = ny;
    const work = (length / radius) * near * smooth(1.15, 3.45, speed / radius);
    const dose = fromRest ? 0 : Math.min(0.48 - this.stroke, work * 0.36);
    this.stroke += dose;
    this.strain = clamp(this.strain + dose);
  }

  step(dt) {
    this.clock += dt;
    const decay = Math.exp(-dt * 4.7);
    if (this.clock - this.lastInput > 0.085) {
      this.impulse *= decay;
      this.verticalImpulse *= decay;
    }
    const momentum = 1 - Math.exp(-dt * 21);
    this.velocity += (this.impulse - this.velocity) * momentum;
    this.lift += (this.verticalImpulse - this.lift) * momentum;
    this.tipWind += (this.velocity - this.tipWind) * (1 - Math.exp(-dt * 13));
    this.strain *= Math.exp(-dt * 0.56);
    return this.strain > 0.91;
  }
}
