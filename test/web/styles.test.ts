// The site's styles in Chrome (site/client/styles.ts, style.css): Classic until a student picks
// another from the picker; the pick holds on every page and in every open tab; a style's fonts
// download only once it is picked; every style's text meets WCAG AA contrast. On the fixture site;
// the disk is never fetched. Service workers are blocked, so every font request reaches the page.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { STYLES } from "../../site/client/styles.ts";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, type Chrome, withoutDisk } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let noJs: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome({ serviceWorkers: "block" });
  noJs = await openChrome({ javaScriptEnabled: false, serviceWorkers: "block" });
});
after(async () => {
  await chrome?.close();
  await noJs?.close();
  await server?.close();
});

/** A page, with the font files it has asked for. */
async function open(path: string, browser = chrome): Promise<{ page: Page; fonts: string[] }> {
  const page = await browser.context.newPage();
  const fonts: string[] = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith("/fonts/")) fonts.push(pathname);
  });
  await withoutDisk(page);
  await page.goto(`${server.url}${path}`);
  return { page, fonts };
}

const state = (page: Page) =>
  page.evaluate(() => ({
    style: document.documentElement.dataset.style ?? null,
    checked: (document.querySelector('input[name="style"]:checked') as HTMLInputElement | null)?.value ?? null,
    stored: localStorage.getItem("webseed:style"),
    bg: getComputedStyle(document.body).backgroundColor,
  }));

async function pick(page: Page, name: string): Promise<void> {
  await page.click(".style-button");
  await page.getByRole("radio", { name }).check();
  // With motion, the page crossfades to the style (a view transition), which applies it a frame later.
  await page.waitForFunction((id) => document.documentElement.dataset.style === id, name.toLowerCase());
}

test("a first visit is Classic, and downloads no fonts, even with the picker open", async () => {
  const { page, fonts } = await open("/");
  await page.emulateMedia({ colorScheme: "light" });
  assert.deepEqual(await state(page), { style: "classic", checked: "classic", stored: null, bg: "rgb(255, 255, 255)" });
  await page.click(".style-button");
  assert.ok(await page.locator("#style-menu").isVisible());
  assert.deepEqual(await page.getByRole("radio").evaluateAll((r) => r.map((i) => (i as HTMLInputElement).value)), STYLES.map((s) => s.id));
  await page.waitForLoadState("networkidle");
  assert.deepEqual(fonts, []);
  await page.close();
});

test("a picked style applies at once, downloads its own fonts, and holds on the lab page and in other tabs", async () => {
  const { page, fonts } = await open("/");
  const other = await open("/licenses.html");
  await pick(page, "Cyberpunk");
  assert.deepEqual(await state(page), { style: "cyberpunk", checked: "cyberpunk", stored: "cyberpunk", bg: "rgb(11, 10, 20)" });
  // A pick made with the pointer closes the menu.
  assert.equal(await page.locator("#style-menu").evaluate((m) => m.matches(":popover-open")), false);
  await page.waitForLoadState("networkidle");
  assert.ok(fonts.length > 0 && fonts.every((f) => f.startsWith("/fonts/chakra-petch/")), fonts.join(" "));
  // The other tab follows, without a reload.
  await other.page.waitForFunction(() => document.documentElement.dataset.style === "cyberpunk");
  assert.equal((await state(other.page)).checked, "cyberpunk");
  await other.page.close();

  // The lab page paints in it from the start, terminal included.
  const lab = await open("/labs/guided/");
  assert.deepEqual(await state(lab.page), { style: "cyberpunk", checked: "cyberpunk", stored: "cyberpunk", bg: "rgb(11, 10, 20)" });
  const term = () =>
    lab.page.evaluate(() => {
      const t = document.createElement("div");
      t.className = "wterm"; // wterm's own stylesheet gives a terminal its default colours; the style's win
      document.body.append(t);
      const s = getComputedStyle(t);
      const colours = [s.getPropertyValue("--term-bg"), s.getPropertyValue("--term-fg"), s.getPropertyValue("--term-color-6")].map((v) => v.trim());
      t.remove();
      return colours;
    });
  assert.deepEqual(await term(), ["#07060f", "#d8e3ff", "#00e1f0"]);
  await pick(lab.page, "Classic");
  assert.deepEqual(await term(), ["#300a24", "#eeeeec", "#34e2e2"]); // the SEED VM's aubergine, not wterm's own
  assert.equal((await state(lab.page)).stored, "classic");
  await lab.page.close();
  await page.close();
});

test("the keyboard opens the menu, moves through the styles and closes it, back on the Style button", async () => {
  const { page } = await open("/");
  const where = () =>
    page.evaluate(() => ({
      focus: (document.activeElement as HTMLInputElement).value || document.activeElement!.className,
      open: document.getElementById("style-menu")!.matches(":popover-open"),
      style: document.documentElement.dataset.style,
    }));
  await page.focus(".style-button");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  assert.deepEqual(await where(), { focus: "classic", open: true, style: "classic" });
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(() => document.documentElement.dataset.style === "cyberpunk");
  assert.deepEqual(await where(), { focus: "cyberpunk", open: true, style: "cyberpunk" });
  await page.keyboard.press("Escape");
  assert.deepEqual(await where(), { focus: "style-button", open: false, style: "cyberpunk" });
  await page.evaluate(() => localStorage.removeItem("webseed:style"));
  await page.close();
});

test("a stored style that is not one of the styles is Classic", async () => {
  const { page } = await open("/");
  await page.evaluate(() => localStorage.setItem("webseed:style", "vaporwave"));
  await page.reload();
  assert.equal((await state(page)).style, "classic");
  await page.evaluate(() => localStorage.removeItem("webseed:style"));
  await page.close();
});

test("without JavaScript the page is Classic and the picker is hidden", async () => {
  const { page, fonts } = await open("/", noJs);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.style ?? null), null);
  assert.equal(await page.locator(".style-pick").isVisible(), false);
  assert.deepEqual(fonts, []);
  await page.close();
});

test("every style's text meets WCAG AA contrast (4.5:1) on its page, panel and accent colours", async () => {
  const { page } = await open("/");
  const pairs = [
    ["--fg", "--bg"], ["--muted", "--bg"], ["--accent", "--bg"], ["--ok", "--bg"], ["--bad", "--bg"],
    ["--fg", "--panel"], ["--muted", "--panel"], ["--accent", "--panel"], ["--ok", "--panel"], ["--bad", "--panel"],
    ["--note-fg", "--note"], ["--on-accent", "--accent"], ["--fg", "--accent-soft"], ["--accent", "--accent-soft"],
    ["--t-fg", "--t-bg"],
    // The home page's opening, on the soft accent, and its dark parts, in the terminal's colours.
    ["--muted", "--accent-soft"], ["--ok", "--accent-soft"],
    ["--t2", "--t-bg"], ["--t3", "--t-bg"], ["--t5", "--t-bg"], ["--t6", "--t-bg"],
  ];
  // An area's colour stands for the accent on its labs' pages and rows (style.css, [data-area]).
  const areaPairs = pairs.filter((p) => p.some((n) => n.startsWith("--accent")));
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [{ id }, area] of STYLES.flatMap((s) => ["", "crypto", "software", "network", "web"].map((a) => [s, a] as const))) {
      const colours = await page.evaluate(
        ([id, area, names]) => {
          document.documentElement.dataset.style = id;
          if (area) document.documentElement.dataset.area = area;
          else delete document.documentElement.dataset.area;
          // As painted: a tint is a color-mix().
          const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
          const probe = document.body.appendChild(document.createElement("i"));
          const hex = (name: string) => {
            probe.style.color = `var(${name})`;
            ctx.fillStyle = getComputedStyle(probe).color;
            ctx.fillRect(0, 0, 1, 1);
            return `#${[...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          };
          const out = Object.fromEntries(names.map((n) => [n, hex(n)]));
          probe.remove();
          return out;
        },
        [id, area, [...new Set(pairs.flat())]] as const,
      );
      for (const [fg, bg] of area ? areaPairs : pairs) {
        const ratio = contrast(colours[fg]!, colours[bg]!);
        assert.ok(ratio >= 4.5, `${id} ${area} (${scheme}): ${fg} ${colours[fg]} on ${bg} ${colours[bg]} is ${ratio.toFixed(2)}:1`);
      }
    }
  }
  await page.close();
});

test("the home page's opening is over in five seconds and leaves everything in place; with reduced motion none of it moves", async () => {
  const { page } = await open("/");
  await page.setViewportSize({ width: 1440, height: 900 });
  const opening = () =>
    page.evaluate(() =>
      document
        .querySelector(".hero")!
        .getAnimations({ subtree: true })
        .filter((a) => a.timeline === document.timeline && a.effect!.getComputedTiming().iterations !== Infinity)
        .map((a) => ({ name: (a as CSSAnimation).animationName, end: Number(a.effect!.getComputedTiming().endTime) })),
    );
  const all = await opening();
  assert.ok(all.some((a) => a.name === "signal") && all.some((a) => a.name === "settle"), JSON.stringify(all));
  for (const a of all) assert.ok(a.end <= 5000, `${a.name} ends at ${a.end} ms`);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual(await opening(), []);
  await page.close();
});

test("a lab page wears its area's colour, and the step bar's mark moves to the step shown", async () => {
  const { page } = await open("/labs/guided/");
  await page.setViewportSize({ width: 1440, height: 900 });
  const mark = () =>
    page.evaluate(() => {
      const ol = document.querySelector(".steps ol")!;
      const s = getComputedStyle(ol, "::before");
      const now = document.querySelector(".steps a[aria-current]") as HTMLElement;
      const box = now.getBoundingClientRect();
      const left = ol.getBoundingClientRect().left + ol.clientLeft + parseFloat(s.left) - ol.scrollLeft;
      return { off: Math.abs(left - box.left) + Math.abs(parseFloat(s.width) - box.width), step: now.getAttribute("href") };
    });
  const settled = () => page.waitForFunction(() => document.querySelector(".steps ol")!.getAnimations({ subtree: true }).every((a) => a.playState === "finished"));
  await settled();
  const first = await mark();
  assert.ok(first.off < 1, JSON.stringify(first));
  await page.locator(".steps a").nth(2).click();
  await settled();
  const third = await mark();
  assert.notEqual(third.step, first.step);
  assert.ok(third.off < 1, JSON.stringify(third));
  await page.close();
});

/** WCAG 2.1's contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    assert.match(hex, /^#[0-9a-f]{6}$/i);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

test("a stored style's fonts are asked for once each, by the page's head and not only once the stylesheet needs them", async () => {
  const first = await open("/");
  await first.page.evaluate(() => localStorage.setItem("webseed:style", "steampunk"));
  await first.page.close();
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await page.goto(`${server.url}/`);
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(asked.filter((p) => p.startsWith("/fonts/")), ["/fonts/cinzel/latin-500-800.woff2"]);
  assert.deepEqual(await page.evaluate(() => (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((e) => e.name.includes("/fonts/")).map((e) => e.initiatorType)), ["link"]);
  await page.evaluate(() => localStorage.removeItem("webseed:style"));
  await page.close();
});

test("type: a code block is not shrunk twice, and Chinese is never slanted", async () => {
  const { page } = await open("/labs/guided/");
  const block = await page.evaluate(() => {
    const code = document.querySelector(".step pre code")!;
    const size = (e: Element) => getComputedStyle(e).fontSize;
    return { code: size(code), pre: size(code.parentElement!) };
  });
  assert.deepEqual(block, { code: "13px", pre: "13px" });
  await page.close();
  const zh = await open("/zh/");
  await zh.page.evaluate(() => (document.documentElement.dataset.style = "steampunk"));
  const slanted = () => zh.page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).fontStyle === "italic" && /\p{Script=Han}/u.test(e.textContent!)).map((e) => e.className || e.tagName));
  assert.deepEqual(await slanted(), []);
  await zh.page.goto(`${server.url}/zh/labs/guided/`);
  await zh.page.evaluate(() => (document.documentElement.dataset.style = "steampunk"));
  assert.deepEqual(await slanted(), []);
  await zh.page.close();
});
