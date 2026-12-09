import test from "node:test";
import assert from "node:assert/strict";
import { Airflow } from "../src/airflow.js";
import { cameraPose } from "../src/camera.js";
import { combustion } from "../src/flame.js";
import { BreathDetector } from "../src/breath.js";

test("only repeated fast crossings near the heat source extinguish it", () => {
  function passes(y, count) {
    const air = new Airflow(),
      src = { x: 0, y: 0, radius: 80 };
    let elapsed = 0,
      trigger = false;
    for (let n = 0; n < count; n++)
      for (let k = 0; k <= 12; k++) {
        const x = (n % 2 ? -1 : 1) * (-70 + (140 * k) / 12);
        air.move(x, y, elapsed, src);
        trigger = air.step(0.016) || trigger;
        elapsed += 16;
      }
    return { air, trigger };
  }
  assert.equal(passes(0, 1).trigger, false);
  assert.equal(passes(300, 10).trigger, false);
  const { air, trigger } = passes(0, 7);
  assert.equal(trigger, true);
  for (let i = 0; i < 160; i++) air.step(0.016);
  assert.ok(Math.abs(air.velocity) < 0.001);
  assert.ok(air.strain < 0.24);
});
test("camera reaches the wick then pulls back continuously on both layouts", () => {
  for (const portrait of [false, true]) {
    assert.equal(cameraPose(0, portrait).scale, 1);
    assert.ok(
      cameraPose(0.51, portrait).scale > cameraPose(1, portrait).scale + 0.4,
    );
    for (let i = 1; i <= 1000; i++)
      assert.ok(
        Math.abs(
          cameraPose(i / 1000, portrait).scale -
            cameraPose((i - 1) / 1000, portrait).scale,
        ) < 0.01,
      );
  }
});
test("fuel loss lowers flame energy and reduced motion is time invariant", () => {
  const frame = { flame: 1, light: 1, gust: 0 };
  const steady = combustion(frame, 10, 0, false);
  const weak = combustion(frame, 10, 0.8, false, 0.9);
  assert.ok(weak.intensity < steady.intensity * 0.6);
  assert.ok(weak.height < steady.height * 0.6);
  assert.deepEqual(
    combustion(frame, 8, 1, true),
    combustion(frame, 2, -1, true),
  );
});
test("the breath detector calibrates against ambient noise and ignores short impulses", () => {
  const detector = new BreathDetector(),
    wave = new Float32Array(2048),
    bins = new Float32Array(1024).fill(-60);
  let seed = 27;
  for (let i = 0; i < wave.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    wave[i] = (seed / 4294967296 - 0.5) * 0.06;
  }
  for (let i = 0; i < 45; i++)
    assert.equal(detector.sample(wave, bins, 48000, 0.05).blow, false);
  const louder = wave.map((v) => v * 7);
  for (let i = 0; i < 5; i++)
    assert.equal(detector.sample(louder, bins, 48000, 0.05).blow, false);
  for (let i = 0; i < 12; i++) detector.sample(wave, bins, 48000, 0.05);
  assert.equal(detector.hold, 0);
  let blow = false;
  for (let i = 0; i < 40; i++)
    blow ||= detector.sample(louder, bins, 48000, 0.05).blow;
  assert.ok(blow);
});

test("short off-center strokes push in either direction and repeated swipes build strain", () => {
  const air = new Airflow(),
    source = { x: 0, y: 0, radius: 110 };
  let t = 0;
  function sweep(from, to, count, dt) {
    air.release();
    let blew = false;
    for (let i = 0; i <= count; i++) {
      air.move(from + ((to - from) * i) / count, 18, t, source);
      blew = air.step(dt) || blew;
      t += dt * 1000;
    }
    return blew;
  }
  assert.equal(sweep(5, 95, 12, 0.017), false);
  assert.ok(air.velocity > 0.65);
  for (let i = 0; i < 90; i++) air.step(0.017);
  assert.ok(Math.abs(air.velocity) < 0.01);
  assert.equal(sweep(95, 5, 12, 0.017), false);
  assert.ok(air.velocity < -0.65);
  air.reset();
  let blow = false;
  for (let i = 0; i < 9; i++) blow = sweep(12, 104, 9, 0.014) || blow;
  assert.ok(blow);
  air.reset();
  assert.equal(sweep(-800, 800, 2, 0.017), false);
  air.reset();
  source.radius = 150;
  let repeated = false;
  for (let pass = 0; pass < 8; pass++) {
    const side = pass % 2 ? 1 : -1;
    repeated = sweep(-65 * side, 65 * side, 10, 0.028) || repeated;
  }
  assert.ok(
    repeated,
    "moderate repeated strokes still build pressure at a lower event rate",
  );
});

test("a slow local stroke bends the flame without accumulating extinction pressure", () => {
  const air = new Airflow(),
    src = { x: 0, y: 0, radius: 100 };
  for (let i = 0; i < 65; i++) {
    air.move(-40 + i, 0, i * 17, src);
    air.step(0.017);
  }
  assert.ok(air.velocity > 0.16 && air.velocity < 0.32);
  assert.equal(air.strain, 0);
});

test("diagonal strokes preserve both components across display and input rates", () => {
  for (const hz of [30, 60, 120, 240]) {
    const field = new Airflow(),
      src = { x: 0, y: 0, radius: 100 };
    for (let i = 0; i <= hz; i++) {
      const t = i / hz;
      field.move(-45 + 90 * t, 45 - 90 * t, t * 1000, src);
      field.step(1 / hz);
    }
    assert.ok(field.velocity > 0.26 && field.velocity < 0.4);
    assert.ok(Math.abs(field.velocity + field.lift) < 0.002);
    assert.ok(Math.abs(field.tipWind - field.velocity) < 0.005);
  }
});

test("the first coalesced movement after a pause transfers wind without counting as fanning", () => {
  const field = new Airflow(),
    src = { x: 0, y: 0, radius: 100 };
  field.move(-70, 0, 0, src);
  field.move(70, 0, 1400, src);
  assert.ok(field.impulse > 0.5);
  assert.equal(field.strain, 0);
});
