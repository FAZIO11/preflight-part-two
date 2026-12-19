import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { baseline, angles } from "../src/engine.js";
const args = [
  "--enable-unsafe-swiftshader",
  "--use-angle=swiftshader",
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-stream",
  "--disable-background-networking",
];
if (process.env.TAG_VIDEO)
  args.push(
    "--use-file-for-fake-video-capture=" + resolve(process.env.TAG_VIDEO),
  );
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || undefined,
  headless: true,
  args,
});
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on("pageerror", (e) => {
  console.log(e);
  errors.push(e);
});
const shot = async (n) => {
  if (process.env.SNAPSHOTS) {
    await p.waitForTimeout(350);
    await p.screenshot({ path: ".test/" + n + ".png" });
  }
};
const click = (id) => p.locator("#" + id).click();
const match = async (id, re) => assert.match(await p.innerText("#" + id), re);
const csv = (lift) => ({
  name: "part" + lift + ".csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    "t,A1,A2,A3,A4,A5,A6\n" +
      Array.from({ length: 181 }, (_, i) =>
        [i / 120, ...angles({ ...baseline, lift }, i / 120)].join(","),
      ).join("\n"),
  ),
});
try {
  const url = process.argv[2] || "http://127.0.0.1:4173/";
  if (url.startsWith("file:")) await p.context().setOffline(true);
  await p.goto(url + "#routes", { timeout: 90000 });
  await p.waitForSelector("#viewport canvas");
  await match("pickRoute", /Baseline/);
  await shot("baseAB");
  await click("previewRoute");
  await click("exampleBox");
  await match("pickRoute", /Raised/);
  await shot("raisedAB");
  await p.locator("#pairStats button").first().click();
  await shot("blockedAB");
  await click("previewRoute");
  await click("pictureBox");
  if (process.env.TAG_VIDEO) {
    await click("startcam");
    await p.waitForFunction(() =>
      document.querySelector("#notice").textContent.includes("Camera ready"),
    );
    await click("tag");
    console.log(await p.innerText("#notice"));
    await match("notice", /Pink marker found/);
    await shot("tagAB");
  } else {
    const box = await p.locator("#capture canvas").boundingBox();
    await p
      .locator("#capture canvas")
      .click({ position: { x: box.width * 0.5, y: box.height * 0.5 } });
  }
  await click("use");
  await match("pickRoute", /Raised/);
  console.log(await p.innerText("#demoPanel"));
  await shot("cameraAB");
  await click("selectRuns");
  await p.locator("#routeOne").setInputFiles(csv(0));
  await p.locator("#routeTwo").setInputFiles(csv(0));
  await click("loadPair");
  await p.waitForFunction(() =>
    document.querySelector("#routeError").textContent.includes("identical"),
  );
  await p.locator("#routeTwo").setInputFiles(csv(24));
  await click("loadPair");
  await p.waitForSelector("#modal", { state: "hidden" });
  await click("exampleBox");
  await match("pickRoute", /route 2/i);
  await click("dims");
  await p.locator("#heightCm").fill("60");
  await match("pickRoute", /Hold/);
  assert.equal(await p.isEnabled("#previewRoute"), false);
  await click("emptyBox");
  await click("resetDemo");
  await click("exampleBox");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(450);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (process.env.SNAPSHOTS)
    await p.screenshot({ path: ".test/mobileAB.png", fullPage: true });
  await click("work");
  await p.waitForSelector("#route");
  await click("duo");
  await match("pickRoute", /Raised/);
  assert.deepEqual(errors, []);
  console.log("A to B checks passed");
} finally {
  await b.close();
}
