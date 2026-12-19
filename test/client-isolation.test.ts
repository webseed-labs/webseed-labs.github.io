import { test } from "node:test";
import assert from "node:assert/strict";
import { isolationStep } from "../site/client/isolation.ts";

test("an isolated page goes on", () => {
  assert.equal(isolationStep({ isolated: true, canRegister: true, reloaded: false }), "isolated");
  assert.equal(isolationStep({ isolated: true, canRegister: false, reloaded: true }), "isolated");
});

test("a page that is not isolated registers the service worker and reloads once", () => {
  assert.equal(isolationStep({ isolated: false, canRegister: true, reloaded: false }), "reload");
});

test("it gives up when the service worker already controls a page that is still not isolated", () => {
  assert.equal(isolationStep({ isolated: false, canRegister: true, reloaded: false, controlled: true }), "give-up");
});

test("it gives up after one reload, or without service workers", () => {
  assert.equal(isolationStep({ isolated: false, canRegister: true, reloaded: true }), "give-up");
  assert.equal(isolationStep({ isolated: false, canRegister: false, reloaded: false }), "give-up");
});
