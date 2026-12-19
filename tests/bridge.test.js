import test from "node:test";
import assert from "node:assert/strict";
import { parseTrace, closestFrame } from "../src/trace.js";
import { bridgeHandler } from "../bridge/receiver.mjs";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { check, replan } from "../src/engine.js";
const sample = readFileSync("tests/kuka_main_run.csv", "utf8");
test("Time, six recorded axes and captured gaps survive review", () => {
  const trace = parseTrace(sample);
  const r = check({ trace });
  assert.equal(r.frames.length, 466);
  assert.equal(r.total, 7.512);
  assert.equal(r.issues.rate.i, 18);
  assert.equal(r.frames[18].time, 0.528);
  assert.equal(closestFrame(r.frames, 0.528), 18);
  assert.equal(replan(r), null);
  for (const [i, f] of r.frames.entries())
    assert.deepEqual(f.arms[0].q, trace[i].q);
  const header = "t,A1,A2,A3,A4,A5,A6\n";
  const gap = check({
    trace: parseTrace(header + "1,0,-90,90,0,0,0\n1.3,0,-90,90,0,0,225"),
  });
  assert.ok(gap.issues.gap && gap.issues.joint);
  for (const s of [
    "",
    "1,0,0,0,0,0,0",
    "1,NaN,0,0,0,0,0",
    "1,0,,0,0,0,0",
    "0,0,0,0,0,0,1",
    "2,0,0,0,0,0,0",
  ])
    assert.throws(() => parseTrace(header + "1,0,0,0,0,0,0\n" + s));
});
test(
  "One-use encrypted transfer with the Windows Python script on loopback",
  { skip: process.env.BRIDGE_TEST !== "1" },
  async () => {
    const rpc = bridgeHandler(() => ["127.0.0.1"]);
    const { id, kit } = await rpc({ op: "start", host: "127.0.0.1" });
    assert.ok(id && kit);
    const dir = mkdtempSync(join(tmpdir(), "pf-test-"));
    try {
      writeFileSync(join(dir, "bundle.zip"), Buffer.from(kit, "base64"));
      execFileSync("unzip", ["-q", "bundle.zip"], { cwd: dir });
      const send = () =>
        promisify(execFile)("python3", ["record.py", "--sample"], {
          cwd: dir,
          timeout: 10000,
        });
      const pair = JSON.parse(readFileSync(join(dir, "pair.json")));
      writeFileSync(
        join(dir, "pair.json"),
        JSON.stringify({ ...pair, token: "wrong" }),
      );
      await assert.rejects(send);
      assert.deepEqual(await rpc({ op: "poll", id }), {});
      writeFileSync(join(dir, "pair.json"), JSON.stringify(pair));
      await send();
      assert.ok((await rpc({ op: "poll", id: "wrong" })).error);
      const data = await rpc({ op: "poll", id });
      assert.equal(data.csv, sample);
      assert.ok(data.sample);
      await assert.rejects(send);
    } finally {
      await rpc({ op: "end", id });
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
