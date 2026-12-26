import { test } from "node:test";
import assert from "node:assert/strict";
import { isolationStep } from "../site/client/isolation.ts";

const step = (o: Partial<Parameters<typeof isolationStep>[0]>) => isolationStep({ serves: true, isolated: true, canRegister: true, reloaded: false, ...o });

test("a page this service worker serves goes on: isolated, or on one CPU once it has reloaded", () => {
  assert.equal(step({}), "go");
  assert.equal(step({ reloaded: true }), "go");
  assert.equal(step({ isolated: false, reloaded: true }), "go");
});

test("a page this service worker serves that is not isolated reloads once", () => {
  assert.equal(step({ isolated: false }), "reload");
});

test("a page no worker serves, or an older one (isolated or not), registers this one and reloads once", () => {
  assert.equal(step({ serves: false }), "reload");
  assert.equal(step({ serves: false, isolated: false }), "reload");
});

test("it gives up after one reload, or without service workers: the disk cannot load", () => {
  assert.equal(step({ serves: false, reloaded: true }), "give-up");
  assert.equal(step({ serves: false, canRegister: false }), "give-up");
  assert.equal(step({ serves: false, isolated: false, canRegister: false }), "give-up");
});
