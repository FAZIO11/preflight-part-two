import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fk, point } from "../src/kinematics.js";
import { benchmark, check, replan } from "../src/engine.js";
test("Forward kinematics against all recorded KUKA tool positions", () => {
  const rows = readFileSync("tests/kuka_main_run.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1);
  assert.equal(rows.length, 466);
  let worst = 0;
  for (const row of rows) {
    const a = row.split(",").map(Number);
    const p = point(fk(a.slice(1, 7))[6], -0.0943).multiplyScalar(1000);
    worst = Math.max(worst, Math.hypot(p.x - a[7], p.y - a[8], p.z - a[9]));
  }
  console.log("Largest tool-position error (mm)", worst);
  assert.ok(worst < 0.001);
});
test("Five controls, five planted faults", () => {
  const rows = benchmark();
  console.table(rows);
  assert.equal(rows.length, 10);
  assert.ok(rows.every((r) => r.match));
});
test("New plan is checked again, start and end do not change", () => {
  for (const scenario of [
    {},
    { dual: true, hand: null },
    { fault: "table", hand: null },
  ]) {
    const r = check(scenario),
      n = replan(r);
    assert.ok(!r.ok && n.ok && check(n.plan).ok);
    for (const index of [0, -1])
      for (const [j, a] of r.frames.at(index).arms.entries())
        assert.ok(a.tip.distanceTo(n.frames.at(index).arms[j].tip) < 1e-6);
  }
});
test("Cannot replan an invalid joint or overlapping start", () => {
  assert.equal(replan(check({ fault: "joint" })), null);
  assert.equal(
    replan(check({ hand: check({}).frames[0].arms[0].tip.toArray() })),
    null,
  );
  assert.throws(() => check({ hand: [1, NaN, 1] }));
});
import { mapPlane, mapped, combine } from "../src/projection.js";
test("Perspective correction and disagreement between two snapshots", () => {
  const corners = [
    [0.2, 0.1],
    [0.8, 0.1],
    [1, 0.9],
    [0, 0.9],
  ];
  const map = mapPlane(corners);
  assert.ok(Math.abs(map([0.5, 0.4])[1] - 0.5) < 1e-8);
  assert.throws(() =>
    mapPlane([corners[0], corners[0], corners[2], corners[3]]),
  );
  assert.equal(combine(mapped([0.5, 0.5]), mapped([0.1, 0.1])).position, null);
  assert.ok(combine(mapped([0.5, 0.5]), mapped([0.52, 0.5])).position);
});
test("Bottle can block the gripper even at low speed. Moving or clearing it resolves contact", () => {
  const r = check({ bottle: [0.638, 0], hand: null, duration: 6 });
  assert.equal(r.first.type, "bottle");
  assert.ok(r.nearest.bottle < 0);
  const n = replan(r);
  assert.ok(n.ok && n.nearest.bottle > 0);
  assert.deepEqual(n.plan.bottle, r.plan.bottle);
  assert.ok(check({ hand: null, bottle: [0.95, 0] }).ok);
  assert.throws(() => check({ bottle: [1, null] }));
});
