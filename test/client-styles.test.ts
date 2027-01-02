import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STYLE_HEAD, STYLE_KEY, STYLES } from "../site/client/styles.ts";

test("four styles, Classic first: the one a page has until a student picks another", () => {
  assert.deepEqual(STYLES.map((s) => s.id), ["classic", "cyberpunk", "steampunk", "atompunk"]);
  assert.equal(STYLE_KEY, "webseed:style");
});

/** Runs the head script against a fake page: its root, its style radios and its storage. */
function page(stored: string | null | Error) {
  const css: Record<string, string> = {};
  const root = { dataset: {} as Record<string, string>, style: { setProperty: (k: string, v: string) => (css[k] = v) } };
  const closest = () => ({ getBoundingClientRect: () => ({ x: 900, y: 20 }), hidePopover: () => {} });
  const radios = STYLES.map((s) => ({ name: "style", value: s.id, checked: false, closest }));
  const saved: Record<string, string> = {};
  const listeners: Record<string, (e: unknown) => void> = {};
  const links: Record<string, string>[] = [];
  const document = {
    createElement: () => ({}),
    head: { append: (l: Record<string, string>) => links.push(l) },
    documentElement: root,
    querySelectorAll: () => radios,
    addEventListener: (type: string, fn: (e: unknown) => void) => (listeners[type] = fn),
  };
  const localStorage = {
    getItem: () => {
      if (stored instanceof Error) throw stored;
      return stored;
    },
    setItem: (k: string, v: string) => (saved[k] = v),
  };
  const addEventListener = (type: string, fn: (e: unknown) => void) => (listeners[`window:${type}`] = fn);
  new Function("document", "localStorage", "addEventListener", STYLE_HEAD)(document, localStorage, addEventListener);
  const checked = () => radios.filter((r) => r.checked).map((r) => r.value);
  return { root, css, radios, saved, listeners, checked, links };
}

test("the head script applies the stored style before the page is drawn", () => {
  assert.equal(page("steampunk").root.dataset.style, "steampunk");
});

test("with no stored style, an unknown one, or site data blocked, the page is Classic", () => {
  for (const stored of [null, "", "comic-sans", "toString", "classic\"]", new Error("SecurityError")]) assert.equal(page(stored).root.dataset.style, "classic", String(stored));
});

test("once the page is parsed, the picker shows the style in use", () => {
  const p = page("atompunk");
  p.listeners.DOMContentLoaded({});
  assert.deepEqual(p.checked(), ["atompunk"]);
});

test("picking a style applies it at once and remembers it", () => {
  const p = page(null);
  p.listeners.change({ target: p.radios[1] });
  assert.equal(p.root.dataset.style, "cyberpunk");
  assert.deepEqual(p.css, { "--pick": "900px 20px" }, "where the picker is, for the style to open out from");
  assert.deepEqual(p.saved, { [STYLE_KEY]: "cyberpunk" });
  assert.deepEqual(p.checked(), ["cyberpunk"]);
  p.listeners.change({ target: { name: "other", value: "steampunk" } });
  assert.equal(p.root.dataset.style, "cyberpunk", "another form's change is not a pick");
});

test("a style picked in another tab follows here", () => {
  const p = page("classic");
  p.listeners["window:storage"]({ key: STYLE_KEY, newValue: "steampunk" });
  assert.equal(p.root.dataset.style, "steampunk");
  p.listeners["window:storage"]({ key: "webseed:split-x", newValue: "40" });
  assert.equal(p.root.dataset.style, "steampunk");
});

test("the head script asks for the stored style's fonts at once, and for none in Classic", () => {
  assert.deepEqual(page(null).links, []);
  assert.deepEqual(page("classic").links, []);
  // As style.css asks for them (CORS, no credentials), or the browser would fetch each twice.
  assert.deepEqual(page("steampunk").links, [{ rel: "preload", as: "font", crossOrigin: "", href: "/fonts/cinzel/latin-500-800.woff2" }]);
  assert.deepEqual(page("cyberpunk").links.map((l) => l.href), ["/fonts/chakra-petch/latin-500.woff2", "/fonts/chakra-petch/latin-700.woff2"]);
});

test("a style's fonts are the files style.css gives the families it names", () => {
  const css = readFileSync(new URL("../site/style.css", import.meta.url), "utf8");
  const faces = [...css.matchAll(/@font-face \{ font-family: "([^"]+)"; src: url\("\/fonts\/([^"]+)\.woff2"\)/g)].map((m) => ({ family: m[1]!, file: m[2]! }));
  assert.ok(faces.length > 0);
  for (const s of STYLES) {
    const rule = s.id === "classic" ? css.slice(css.indexOf(":root, [data-for="), css.indexOf("@media")) : css.slice(css.indexOf(`:root[data-style="${s.id}"], [data-for=`)).split("\n}")[0]!;
    assert.deepEqual([...s.fonts], faces.filter((f) => rule.includes(`"${f.family}"`)).map((f) => f.file), s.id);
  }
});
