import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
const dir = mkdtempSync(join(tmpdir(), "preflight-ui-"));
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || undefined,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const click = (id) => p.locator("#" + id).click();
try {
  await p.goto(process.argv[2] || "http://127.0.0.1:4173/", { timeout: 90000 });
  await click("runs");
  if (process.env.PREFLIGHT_LOOPBACK_TEST === "1") {
    await p.waitForSelector("#host");
    assert.equal(await p.inputValue("#host"), "127.0.0.1");
    await click("receive");
    const zip = p.waitForEvent("download");
    await click("kit");
    await (await zip).saveAs(join(dir, "test.zip"));
    execFileSync("unzip", ["-q", "test.zip"], { cwd: dir });
    const log = execFileSync("python3", ["record.py", "--sample"], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.match(log, /Received by Preflight/);
    await p.waitForSelector("#replayRun");
    assert.match(await p.innerText("#source"), /Transfer test/);
    console.log("One-use transfer complete");
  } else await click("example");
  await p.waitForSelector("#replayRun");
  assert.equal(await p.locator("#approve,#route").count(), 0);
  assert.match(await p.innerText("#metrics"), /466/);
  assert.match(await p.innerText("#checks"), /0.528/);
  if (process.env.SNAPSHOTS) await p.screenshot({ path: ".test/sim.png" });
  await p.locator('[data-jump="18"]').click();
  assert.equal(await p.inputValue("#seek"), "528");
  await click("replayRun");
  await click("cam");
  await p.locator("#bottle").check();
  const box = await p.locator("#capture canvas").boundingBox();
  await p
    .locator("#capture canvas")
    .click({ position: { x: box.width * 0.5, y: box.height * 0.4 } });
  await click("use");
  assert.match(await p.innerText("#checks"), /Bottle contact/);
  assert.match(await p.innerText("#metrics"), /466/);
  const review = p.waitForEvent("download");
  await click("save");
  const doc = JSON.parse(readFileSync(await (await review).path(), "utf8"));
  assert.equal(doc.trajectory.length, 466);
  assert.equal(doc.durationSeconds, 7.512);
  assert.equal(doc.markerType, "bottle");
  console.log("Recorded run with marker:", doc.issues);
  await click("runs");
  await p
    .locator("#runfile")
    .setInputFiles({
      name: "bad.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("bad"),
    });
  await p.waitForFunction(() =>
    document.querySelector("#runstatus").textContent.includes("Expected"),
  );
  await p.locator("#runfile").setInputFiles("tests/kuka_main_run.csv");
  await p.waitForSelector("#replayRun");
  assert.match(await p.innerText("#source"), /Imported CSV/);
  await p.selectOption("#plan", "0");
  await click("route");
  await p.waitForSelector("#approve");
  assert.deepEqual(errors, []);
  console.log(
    "Replay, export, CSV validation and synthetic scenario switching passed",
  );
} finally {
  await b.close();
  rmSync(dir, { recursive: true, force: true });
}
