import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { loadLab, type Lab } from "../src/lab/load.ts";
import { bundleToTree, inBundle, makeBundle, type Bundle } from "../src/lab/bundle.ts";

const FIXTURE = join(ROOT, "test", "fixtures", "labs", "hello");

test("the bundle holds what the guest needs, and nothing else", async () => {
  const bundle = makeBundle(await loadLab(FIXTURE));
  assert.equal(bundle.v, 1);
  assert.equal(bundle.id, "hello");
  assert.deepEqual(Object.keys(bundle.files), [
    "checks/01.sh",
    "files/blob.bin",
    "files/hello.txt",
    "files/run.sh",
    "lab.json",
    "lib/greet.sh",
    "setup.sh",
  ]);
  for (const path of ["intro.md", "learn.md", "figures/demo.svg", "build.sh", "service/hello.c", "tasks/01-say-hello.md"]) assert.equal(inBundle(path), false, path);
});

test("text stays text, and binary files become base64 that round-trips", async () => {
  const lab = await loadLab(FIXTURE);
  const bundle = makeBundle(lab);
  assert.deepEqual(bundle.files["files/hello.txt"], { text: "Hello from the fixture lab.\n" });
  assert.ok(bundle.files["files/blob.bin"].base64);
  const tree = bundleToTree(JSON.parse(JSON.stringify(bundle)) as Bundle) as any;
  assert.deepEqual(tree.files["blob.bin"], lab.files.find((f) => f.path === "files/blob.bin")?.data);
  assert.equal(tree.files["hello.txt"], "Hello from the fixture lab.\n");
  assert.equal(typeof tree.checks["01.sh"], "string");
});

test("prebuilt files go under prebuilt/", async () => {
  const bundle = makeBundle(await loadLab(FIXTURE), [{ path: "hello", data: new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0]) }]);
  assert.ok(bundle.files["prebuilt/hello"].base64);
});

test("invalid UTF-8 becomes base64, and a byte-order mark is kept", () => {
  const lab = (data: Uint8Array): Lab => ({ dir: "/x", manifest: { id: "x" } as Lab["manifest"], files: [{ path: "files/f", data }] });
  assert.ok(makeBundle(lab(new Uint8Array([0xff, 0x41]))).files["files/f"].base64);
  assert.equal(makeBundle(lab(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).files["files/f"].text, "\uFEFFA");
});

test("bundleToTree rejects bad paths, clashes and other versions", () => {
  const b = (files: Bundle["files"], v = 1): Bundle => ({ v: v as 1, id: "x", files });
  assert.throws(() => bundleToTree(b({ "../etc/passwd": { text: "" } })), /bad path/);
  assert.throws(() => bundleToTree(b({ "a": { text: "" }, "a/b": { text: "" } })), /under a file/);
  assert.throws(() => bundleToTree(b({}, 2)), /unknown version 2/);
});

test("bundleToTree rejects __proto__ paths and never writes to Object.prototype", () => {
  const b = (files: Bundle["files"]): Bundle => ({ v: 1, id: "x", files });
  assert.throws(() => bundleToTree(b({ "__proto__/x": { text: "" } })), /bad path/);
  assert.equal(({} as any).x, undefined);
});

test("a file named like an inherited property is accepted", () => {
  const tree = bundleToTree({ v: 1, id: "x", files: { "files/constructor": { text: "c" } } }) as any;
  assert.equal(tree.files.constructor, "c");
  assert.deepEqual(Object.keys(tree.files), ["constructor"]);
});

test("a directory first and then a file of the same name is rejected as given twice", () => {
  const b = (files: Bundle["files"]): Bundle => ({ v: 1, id: "x", files });
  assert.throws(() => bundleToTree(b({ "a/b": { text: "" }, "a": { text: "" } })), /given twice/);
});

test("an entry with neither text nor base64 is rejected", () => {
  const b = (files: Bundle["files"]): Bundle => ({ v: 1, id: "x", files });
  assert.throws(() => bundleToTree(b({ "files/x": {} })), /neither text nor base64/);
  assert.deepEqual(bundleToTree(b({ "files/empty": { text: "" } })) as any, { files: { empty: "" } });
});
