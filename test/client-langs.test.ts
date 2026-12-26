import { test } from "node:test";
import assert from "node:assert/strict";
import { LANG_HEAD, LANG_KEY } from "../site/client/langs.ts";

/** Runs the head script on a fake page at `path`, with `stored` as the kept language. */
function page(path: string, stored?: string | Error, hash = "") {
  const went: string[] = [];
  const location = { pathname: path, search: "?x=1", hash, replace: (to: string) => went.push(to) };
  const storage: Record<string, string> = {};
  const localStorage = new Proxy(storage, {
    get: (o, k: string) => {
      if (stored instanceof Error) throw stored;
      return k === LANG_KEY ? (stored ?? o[k]) : o[k];
    },
    set: (o, k: string, v: string) => {
      if (stored instanceof Error) throw stored;
      o[k] = v;
      return true;
    },
  });
  let click: ((e: unknown) => void) | undefined;
  const document = { addEventListener: (type: string, fn: (e: unknown) => void) => type === "click" && (click = fn) };
  new Function("location", "localStorage", "document", LANG_HEAD)(location, localStorage, document);
  return { went, storage, location, click: (e: unknown) => click!(e) };
}

test("with nothing kept, or site data blocked, the address decides the language", () => {
  for (const path of ["/", "/labs/xss/", "/zh/", "/zh/labs/xss/", "/zh/licenses.html"]) {
    assert.deepEqual(page(path).went, [], path);
    assert.deepEqual(page(path, new Error("SecurityError")).went, [], path);
  }
});

test("a page in the other language than the kept one goes to its twin, at the same step, before it is drawn", () => {
  assert.deepEqual(page("/labs/xss/", "zh", "#task-2").went, ["/zh/labs/xss/?x=1#task-2"]);
  assert.deepEqual(page("/", "zh").went, ["/zh/?x=1"]);
  assert.deepEqual(page("/zh/labs/xss/", "en", "#concepts").went, ["/labs/xss/?x=1#concepts"]);
  assert.deepEqual(page("/zh/", "en").went, ["/?x=1"]);
  assert.deepEqual(page("/zh/licenses.html", "en").went, ["/licenses.html?x=1"]);
});

test("a page already in the kept language, or a language the site does not have, stays", () => {
  assert.deepEqual(page("/labs/xss/", "en").went, []);
  assert.deepEqual(page("/zh/labs/xss/", "zh").went, []);
  for (const odd of ["", "fr", "zh-CN", "EN"]) {
    assert.deepEqual(page("/labs/xss/", odd).went, [], odd);
    assert.deepEqual(page("/zh/labs/xss/", odd).went, [], odd);
  }
});

test("a pick in the language menu is kept, and takes the step shown with it", () => {
  const p = page("/labs/xss/", undefined, "#task-3");
  const link = { dataset: { lang: "zh" }, hash: "" };
  p.click({ target: { closest: (sel: string) => (sel === "[data-lang]" ? link : null) } });
  assert.equal(p.storage[LANG_KEY], "zh");
  assert.equal(link.hash, "#task-3");
  // Any other click is left alone.
  const other = page("/labs/xss/");
  other.click({ target: { closest: () => null } });
  other.click({ target: {} });
  assert.deepEqual(other.storage, {});
});
