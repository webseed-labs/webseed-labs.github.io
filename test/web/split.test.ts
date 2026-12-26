// The lab page's layout in Chrome: the split fills the screen at any size, and the divider between
// the instructions and the workspace moves and is remembered. On the fixture site's guided lab;
// the disk is never fetched: these tests need only the page.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { MSG } from "../../site/client/messages.ts";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, type Chrome, withoutDisk } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let noJs: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  noJs = await openChrome({ javaScriptEnabled: false });
  // The first visit installs the service worker and reloads once; get that out of the way.
  const page = await open(1366, 768);
  await page.close();
});
after(async () => {
  await chrome?.close();
  await noJs?.close();
  await server?.close();
});

async function open(width: number, height: number, browser = chrome): Promise<Page> {
  const page = await browser.context.newPage();
  await page.setViewportSize({ width, height });
  await withoutDisk(page);
  await page.goto(`${server.url}/labs/guided/`);
  if (browser === chrome) await page.waitForFunction(() => crossOriginIsolated && document.getElementById("divider")?.getAttribute("role") === "separator", null, { timeout: 30_000 });
  return page;
}

/** The layout as drawn: the instructions' and the workspace's boxes, the divider's state, and whether the page scrolls. */
const layout = (page: Page) =>
  page.evaluate(async () => {
    // Chrome fires resize, which the divider follows, with the next frame.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const box = (id: string) => {
      const r = document.querySelector(id)!.getBoundingClientRect();
      // The edges are rounded on their own: y and h rounded apart can add up to a pixel more (a bar of 108.56 px).
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom), right: Math.round(r.right) };
    };
    const d = document.getElementById("divider")!;
    return {
      instructions: box("#instructions"),
      workspace: box(".workspace"),
      orientation: d.getAttribute("aria-orientation"),
      now: Number(d.getAttribute("aria-valuenow")),
      scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
      stored: [localStorage.getItem("webseed:split-x"), localStorage.getItem("webseed:split-y")],
    };
  });

async function forget(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("webseed:split-x");
    localStorage.removeItem("webseed:split-y");
  });
}

test("at every size the split fills the screen and the page never scrolls; wide or landscape, side by side, else stacked", async () => {
  const page = await open(1366, 768);
  await forget(page);
  for (const [width, height, side] of [[320, 640, false], [390, 844, false], [844, 390, true], [768, 1024, false], [1024, 768, true], [1366, 768, true], [2560, 1300, true]] as const) {
    await page.setViewportSize({ width, height });
    const l = await layout(page);
    const at = `${width}x${height}`;
    assert.equal(l.scrolls, false, `${at}: the page scrolls`);
    assert.equal(l.instructions.bottom <= height && l.workspace.bottom === height, true, `${at}: ${JSON.stringify(l)}`);
    if (side) {
      assert.equal(l.orientation, "vertical", at);
      assert.ok(l.workspace.x > l.instructions.right - 1 && l.workspace.right === width, `${at}: ${JSON.stringify(l)}`);
    } else {
      assert.equal(l.orientation, "horizontal", at);
      assert.ok(l.workspace.y > l.instructions.bottom - 1 && l.workspace.w === width, `${at}: ${JSON.stringify(l)}`);
    }
  }
  await page.close();
});

test("the divider moves with the keyboard and a drag, stays within bounds, and the page remembers it", async () => {
  const page = await open(1366, 768);
  await forget(page);
  await page.reload();
  await page.waitForFunction(() => document.getElementById("divider")?.getAttribute("role") === "separator");
  const divider = page.getByRole("separator", { name: MSG.split.label });
  const start = await layout(page);
  assert.equal(start.now, 40);

  await divider.focus();
  await page.keyboard.press("ArrowRight");
  assert.equal((await layout(page)).now, 42);
  await page.keyboard.press("Shift+ArrowLeft");
  assert.equal((await layout(page)).now, 32);
  await page.keyboard.press("Home");
  const least = await layout(page);
  assert.ok(least.instructions.w >= 18 * 16 - 1, `the instructions keep 18rem: ${least.instructions.w}`);

  const r = (await divider.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + 300);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 2000, r.y + 300, { steps: 5 });
  await page.mouse.up();
  const most = await layout(page);
  assert.ok(most.workspace.w >= 22 * 16 - 1, `the workspace keeps 22rem: ${most.workspace.w}`);
  assert.equal(most.stored[0], ((most.instructions.w / 1366) * 100).toFixed(1));

  await page.reload();
  await page.waitForFunction(() => document.getElementById("divider")?.getAttribute("role") === "separator");
  assert.equal((await layout(page)).instructions.w, most.instructions.w, "kept after a reload");

  await divider.dblclick();
  const reset = await layout(page);
  assert.equal(reset.instructions.w, start.instructions.w);
  assert.deepEqual(reset.stored, [null, null]);
  await page.close();
});

test("the instructions fill the width the divider gives them", async () => {
  const page = await open(1600, 900);
  await forget(page);
  const fill = () =>
    page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const w = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().width;
      // The instructions' width inside any scrollbar and padding; the step and the credit keep only their side margins.
      const article = document.querySelector<HTMLElement>("article.instructions")!;
      const cs = getComputedStyle(article);
      const pane = article.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const m = getComputedStyle(document.querySelector("section.step:not([hidden])")!);
      return { pane, step: w("section.step:not([hidden])"), credit: w(".instructions > .credit"), margins: parseFloat(m.marginLeft) + parseFloat(m.marginRight) };
    });
  const divider = page.getByRole("separator", { name: MSG.split.label });
  await divider.focus();
  for (const key of ["End", "Home"]) {
    await page.keyboard.press(key);
    const f = await fill();
    assert.ok(Math.abs(f.pane - f.margins - f.step) <= 1, `${key}: the step fills the pane: ${JSON.stringify(f)}`);
    assert.ok(Math.abs(f.pane - f.margins - f.credit) <= 1, `${key}: the credit fills the pane: ${JSON.stringify(f)}`);
  }
  await forget(page);
  await page.close();
});

test("stacked, the divider moves up and down, and its place is kept apart from the side-by-side one", async () => {
  const page = await open(390, 844);
  await forget(page);
  const divider = page.getByRole("separator", { name: MSG.split.label });
  const before = await layout(page);
  await divider.focus();
  // Its place as a share of the split: a notice may still appear above it, which changes its pixels.
  await page.keyboard.press("ArrowLeft"); // the other axis's key: nothing
  assert.equal((await layout(page)).now, before.now);
  await page.keyboard.press("ArrowDown");
  const after = await layout(page);
  assert.equal(after.now, before.now + 2, JSON.stringify([before, after]));
  assert.equal(after.stored[0], null);
  assert.ok(after.stored[1] !== null);
  await page.close();
});

test("without JavaScript the divider is only a line, and the layout holds", async () => {
  const page = await open(1366, 768, noJs);
  const d = page.locator("#divider");
  assert.equal(await d.getAttribute("role"), null);
  assert.equal(await d.getAttribute("tabindex"), null);
  const l = await page.evaluate(() => [document.getElementById("instructions")!.getBoundingClientRect().width, document.querySelector(".workspace")!.getBoundingClientRect().left]);
  assert.ok(l[0] > 0 && l[1] > l[0], JSON.stringify(l));
  await page.close();
});
