import { test } from "node:test";
import assert from "node:assert/strict";
import { initialStep, stepKey } from "../site/client/steps.ts";

test("the hash's step wins, then the step last shown, then the first", () => {
  const ids = ["concepts", "environment", "task-01"];
  assert.equal(initialStep(ids, "task-01", "environment"), "task-01");
  assert.equal(initialStep(ids, null, "environment"), "environment");
  assert.equal(initialStep(ids, "nonsense", "environment"), "environment");
  assert.equal(initialStep(ids, null, "task-09"), "concepts", "a saved step the lab no longer has");
  assert.equal(initialStep(ids, null, null), "concepts");
});

test("the step last shown is kept per lab", () => {
  assert.equal(stepKey("xss"), "webseed:xss:step");
});
