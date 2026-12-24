import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG } from "../site/client/messages.ts";
import { SUPPORT_CHECK } from "../site/client/support.ts";

const SUPPORT_MSG = MSG.support;

/** Runs the home page's support script against a fake browser: its WebAssembly, BigInt and pointer. */
function run(o: { wasm?: object; bigint?: boolean; phone?: boolean; line?: boolean }) {
  const p = { hidden: true, textContent: "", dataset: {} as Record<string, string> };
  const document = { getElementById: (id: string) => (o.line === false || id !== "support" ? null : p) };
  const matchMedia = (q: string) => ({ matches: q === "(pointer: coarse) and (hover: none)" && !!o.phone });
  new Function("document", "WebAssembly", "BigInt", "matchMedia", SUPPORT_CHECK)(document, o.wasm, o.bigint === false ? undefined : BigInt, matchMedia);
  return p;
}

const JSPI = { Suspending: function () {}, promising: () => {} };

test("a browser with JSPI and BigInt is told it has what the labs need, in the ok colour", () => {
  const p = run({ wasm: JSPI });
  assert.deepEqual([p.hidden, p.textContent, p.dataset.ok], [false, SUPPORT_MSG.ok, "true"]);
});

test("a browser without JSPI, without WebAssembly or without BigInt is told which browsers to use", () => {
  for (const o of [{ wasm: {} }, { wasm: { Suspending: JSPI.Suspending } }, {}, { wasm: JSPI, bigint: false }]) {
    const p = run(o);
    assert.deepEqual([p.hidden, p.textContent, p.dataset.ok], [false, SUPPORT_MSG.no, "false"], JSON.stringify(o));
  }
});

test("a phone or tablet with JSPI is told a lab needs a laptop or desktop", () => {
  const p = run({ wasm: JSPI, phone: true });
  assert.deepEqual([p.textContent, p.dataset.ok], [SUPPORT_MSG.phone, "false"]);
});

test("a page without the line is left alone", () => {
  assert.doesNotThrow(() => run({ wasm: JSPI, line: false }));
});
