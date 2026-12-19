// Run after npm run build, or supply a deployed URL as the first argument.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || undefined,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const target = process.argv[2] || pathToFileURL("dist/index.html").href;
  if (target.startsWith("file:")) await p.context().setOffline(true);
  const click = (id) => p.locator("#" + id).click();
  const expectText = async (id, pattern) =>
    assert.match(await p.innerText("#" + id), pattern);
  await p.goto(target, { timeout: 90000 });
  await p.waitForSelector("#viewport canvas");
  await expectText("metrics", /4.1 cm/);
  await click("route");
  await expectText("metrics", /24.2 cm/);
  await click("approve");
  await click("logs");
  await p.locator("#entries button").first().click();
  await click("back");
  await expectText("verdict", /Hand at risk/);
  await click("cam");
  await p.locator("#bottle").check();
  const box = await p.locator("#capture canvas").boundingBox();
  await p
    .locator("#capture canvas")
    .click({ position: { x: box.width * 0.5, y: box.height * 0.48 } });
  await click("use");
  await expectText("verdict", /Bottle in path/);
  if (process.env.SNAPSHOTS) await p.screenshot({ path: ".test/bottle.png" });
  await click("route");
  await expectText("verdict", /Checks passed/);
  console.log("Bottle", await p.innerText("#action"));
  await p.selectOption("#plan", "1");
  await expectText("verdict", /Path conflict/);
  await click("route");
  await expectText("verdict", /1.05 s/);
  await p.selectOption("#plan", "3");
  await click("route");
  await expectText("action", /No passing path/);
  await click("tests");
  await expectText("title", /10\/10 matched/);
  await p.locator('[data-case="5"]').click();
  await expectText("verdict", /overlaps the hand/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  if (process.env.SNAPSHOTS) {
    await p.screenshot({ path: ".test/phone.png", fullPage: true });
    console.log(
      await p.evaluate(() => [
        document.documentElement.scrollWidth,
        ...Array.from(document.querySelectorAll("body *"))
          .filter((x) => x.getBoundingClientRect().right > innerWidth)
          .map((x) => [
            x.id,
            x.tagName,
            Math.round(x.getBoundingClientRect().right),
          ]),
      ]),
    );
  }
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Browser checks passed",
    target.startsWith("file:") ? "offline" : target,
  );
} finally {
  await browser.close();
}
