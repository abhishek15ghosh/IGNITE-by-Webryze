import test from "node:test";
import assert from "node:assert/strict";
import { Experience } from "../src/experience.js";

test("rapid input can enter each transition only once", () => {
  const changes = [];
  const experience = new Experience((state) => changes.push(state));
  for (let i = 0; i < 50; i++) experience.interact();
  assert.deepEqual(changes, ["IGNITING"]);
  experience.update(2, false);
  for (let i = 0; i < 50; i++) experience.interact();
  assert.deepEqual(changes, ["IGNITING", "BURNING", "EXTINGUISHING"]);
  experience.update(4, false);
  experience.interact();
  assert.deepEqual(changes.slice(-2), ["EXTINGUISHED", "IGNITING"]);
  assert.equal(experience.elapsed, 0);
});

test("the wick catches before the body reaches full exposure", () => {
  const experience = new Experience(() => {});
  experience.interact();
  experience.update(0.17, false);
  const wick = experience.sample(false);
  assert.ok(wick.coal > 0.8);
  assert.equal(wick.flame, 0);
  experience.update(0.4, false);
  const catching = experience.sample(false);
  assert.ok(catching.flame > 0 && catching.flame < 0.6);
  assert.ok(catching.light < 0.3);
});

test("the flame dies before the glowing wick and smoke disappear", () => {
  const experience = new Experience(() => {});
  experience.interact();
  experience.update(2, false);
  experience.interact();
  experience.update(0.85, false);
  const afterglow = experience.sample(false);
  assert.equal(afterglow.flame, 0);
  assert.ok(afterglow.coal > 0 && afterglow.smoke > 0);
  experience.update(4, false);
  assert.equal(experience.sample(false).light, 0);
  assert.equal(experience.sample(false).coal, 0);
});

test("reduced motion preserves the complete repeatable state sequence", () => {
  const changes = [];
  const experience = new Experience((state) => changes.push(state));
  for (let i = 0; i < 2; i++) {
    experience.interact();
    assert.equal(experience.sample(true).sparks, -1);
    experience.update(0.2, true);
    assert.equal(experience.sample(true).flame, 1);
    experience.interact();
    assert.equal(experience.sample(true).smoke, -1);
    experience.update(0.21, true);
    assert.equal(experience.state, "EXTINGUISHED");
  }
  assert.equal(changes.length, 8);
});
