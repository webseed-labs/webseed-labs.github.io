// A page left open over a deploy (site/client/update.ts): the site's old files are gone, so it says so, once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { watchForUpdate } from "../site/client/update.ts";

const NEEDS = ["/disk/seed-aaaa.erofs", "/app-1.js"];
const SITE = { build: "one", disk: { url: "/disk/seed-aaaa.erofs" }, app: "/app-1.js", labs: {} };
const NEW_DISK = { ...SITE, disk: { url: "/disk/seed-bbbb.erofs" } };

/** The parts of a document and a timer that the watch uses, driven by hand; `answer` is what /build.json gives. */
function watch(answer: () => Promise<Response>) {
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  let tick = () => {};
  let running = true;
  let told = 0;
  const asked: unknown[] = [];
  watchForUpdate(NEEDS, () => told++, {
    doc: doc as unknown as Document,
    fetch: async (url, init) => (asked.push([url, init]), answer()),
    every: (run) => ((tick = run), () => (running = false)),
  });
  const settle = () => new Promise((done) => setTimeout(done, 5));
  return {
    doc, asked,
    told: () => told,
    running: () => running,
    tick: async () => (tick(), await settle()),
    show: async () => (doc.dispatchEvent(new Event("visibilitychange")), await settle()),
  };
}
const json = (site: unknown) => async () => new Response(JSON.stringify(site, null, 2));

test("a page whose disk and code are still on the site says nothing", async () => {
  const w = watch(json({ ...SITE, build: "two" }));
  await w.tick();
  await w.show();
  assert.equal(w.told(), 0);
  assert.deepEqual(w.asked[0], ["/build.json", { cache: "no-cache" }], "never the browser's own copy of the list");
});

test("a deploy that changed the disk or the page's code is told once, and the page stops asking", async () => {
  for (const site of [NEW_DISK, { ...SITE, app: "/app-2.js" }]) {
    const w = watch(json(site));
    await w.tick();
    assert.equal(w.told(), 1);
    assert.equal(w.running(), false);
    await w.show();
    await w.tick();
    assert.equal(w.told(), 1);
  }
});

test("a tab shown again asks at once, and a hidden one does not ask", async () => {
  const w = watch(json(NEW_DISK));
  w.doc.visibilityState = "hidden";
  await w.tick();
  await w.show();
  assert.equal(w.asked.length, 0);
  w.doc.visibilityState = "visible";
  await w.show();
  assert.equal(w.told(), 1);
});

test("no answer, an error page or a sign-in page of the network says nothing, and the page asks again", async () => {
  let answer: () => Promise<Response> = async () => { throw new TypeError("offline"); };
  const w = watch(() => answer());
  await w.tick();
  answer = async () => new Response("<html>Sign in</html>");
  await w.tick();
  answer = async () => new Response(JSON.stringify({ error: "x" }), { status: 503 });
  await w.tick();
  assert.equal(w.told(), 0);
  answer = json(NEW_DISK);
  await w.tick();
  assert.equal(w.told(), 1);
});
