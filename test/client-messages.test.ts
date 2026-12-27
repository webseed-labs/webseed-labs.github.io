import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG } from "../site/client/messages.ts";
import { LATER } from "../site/client/messages-later.ts";

test("the boot progress reads as a status line", () => {
  assert.equal(MSG.progress({ stage: "download", what: "kernel", url: "/sdk/x/unkernel.wasm", loaded: 6_400_000, total: 13_300_000, done: false }), "Downloading the lab machine (6 of 13 MB)");
  assert.equal(MSG.progress({ stage: "compile" }), "Preparing the lab machine");
  assert.equal(MSG.progress({ stage: "start", cmdline: "" }), "Starting the lab machine");
});

test("the unsupported banner names the problems and the supported browsers", () => {
  const text = LATER.boot.unsupported(["no JSPI", "no memory64"]);
  assert.match(text, /\(no JSPI; no memory64\)/);
  assert.match(text, /Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later/);
});

test("the stopped message promises saved files only when there is a data disk", () => {
  assert.match(LATER.boot.stopped("power off", true), /Your files are saved/);
  assert.doesNotMatch(LATER.boot.stopped("power off", false), /files are saved/);
  assert.match(LATER.boot.stopped("power off", false), /not saved/);
});

test("the one-CPU notice does not promise that reloading helps", () => {
  assert.doesNotMatch(LATER.boot.oneCpu, /[Rr]eload/);
});

test("a help row folded away says what was opened", () => {
  assert.equal(LATER.help.before(1, 2), "You opened hint 1.");
  assert.equal(LATER.help.before(2, 2), "You opened hints 1 and 2.");
  assert.equal(LATER.help.before(3, 2), "You opened the hints and the answer.");
  assert.equal(LATER.help.before(2, 1), "You opened the hints and the answer.");
});

test("the update message says to reload, and to Export first when the files are not kept", () => {
  assert.match(MSG.updated(true), /reload/i);
  assert.match(MSG.updated(true), /files are kept/);
  assert.doesNotMatch(MSG.updated(false), /files are kept/);
  assert.match(MSG.updated(false), /Export[\s\S]*reload/);
});
