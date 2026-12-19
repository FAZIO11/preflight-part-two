import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { boxGap, findTag } from "../src/obstacle.js";
import { compare, demoRoutes, defaultBox } from "../src/compare.js";
import { angles, baseline } from "../src/engine.js";
test("box gap includes link interiors, corners and stationary links", () => {
  const a = new Vector3(-1, 0, 0.13),
    b = new Vector3(1, 0, 0.13),
    box = { center: [0, 0], size: [0.4, 0.4, 0.3] };
  assert.equal(boxGap(a, b, 0.05, box), -0.05);
  const p = new Vector3(0.5, 0.6, 0.15);
  assert.ok(Math.abs(boxGap(p, p, 0.05, box) - 0.45) < 1e-8);
  a.z = 0.7;
  b.z = 0.7;
  assert.ok(Math.abs(boxGap(a, b, 0.05, box) - 0.35) < 1e-8);
});
test("two alternative paths preserve A and B. The same box can cause either or both to fail", () => {
  assert.equal(compare(demoRoutes, null).selected, 0);
  const { selected, results } = compare(demoRoutes, defaultBox);
  assert.equal(selected, 1);
  assert.equal(results[0].first.type, "box");
  assert.ok(results[1].nearest.box > 0.13);
  assert.equal(
    compare(demoRoutes, { ...defaultBox, center: [0.95, 0] }).selected,
    0,
  );
  assert.equal(
    compare(demoRoutes, { ...defaultBox, center: [0.48, -0.43] }).selected,
    -1,
  );
  assert.throws(() =>
    compare(demoRoutes, { ...defaultBox, size: [0, 0, NaN] }),
  );
});
test("CSV pair timing and endpoints are checked", () => {
  const pair = demoRoutes.map((p) => ({
    trace: Array.from({ length: 181 }, (_, i) => ({
      time: i / 120,
      q: angles({ ...baseline, ...p }, i / 120),
    })),
  }));
  assert.equal(compare(pair, defaultBox).selected, 1);
  pair[0].trace.at(-1).time += 1;
  assert.equal(compare(pair, defaultBox).selected, -1);
  pair[0].trace.at(-1).q[5] += 4;
  assert.throws(() => compare(pair, defaultBox), /differ/);
});
test("one centred pink tag, missing, multiple and cropped tags", () => {
  const data = new Uint8Array(40000);
  const frame = { data, width: 100, height: 100 };
  const paint = (x, y) => {
    for (let i = x; i < x + 9; i++)
      for (let j = y; j < y + 9; j++)
        data.set([225, 38, 162, 255], (j * 100 + i) * 4);
  };
  assert.throws(() => findTag(frame));
  paint(46, 46);
  assert.deepEqual(findTag(frame), [0.5, 0.5]);
  paint(20, 20);
  assert.throws(() => findTag(frame));
  data.fill(0);
  paint(0, 10);
  assert.throws(() => findTag(frame));
});
