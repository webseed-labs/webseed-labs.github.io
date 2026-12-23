# WebSeed logo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the WebSeed mark (`docs/superpowers/specs/2026-12-23-webseed-logo-design.md`) as two same-origin SVG files and use it as every page's icon, in the lab pages' top bar and on the home page.

**Architecture:** Two hand-made SVG files in `site/` are copied to the built site's root by `site/build.ts`. `site/render.ts` links the small mark as the icon in its one page shell, puts it in the lab top bar's home link, and puts the full mark beside the home page's heading. `site/style.css` lays them out. The local server learns the `.svg` type.

**Tech Stack:** TypeScript run by Node's type stripping, `node --test`, Playwright Chrome for `test/web`.

## Global Constraints

- **Self-contained (R5):** the page requests nothing from other hosts; the logo files are the site's own, served from its root.
- **Design:** one stylesheet, system fonts, light and dark schemes, WCAG 2.1 AA contrast (spec 8.2). The mark's colours: web `#0b57d0` (dark `#8ab4f8`), seed `#1e8e3e` (dark `#81c995`).
- **Accessibility:** decorative marks have `alt=""`; the home link's accessible name stays "WebSeed".
- **TypeScript:** Node type stripping; imports carry `.ts`; `import type` for types; no enums, namespaces or parameter properties.
- **Run commands directly** (`node --test …`, `./node_modules/.bin/tsc …`). `site/build.ts`, `test/web` (local server and Chrome) and `git commit` need to run outside the sandbox (`dangerouslyDisableSandbox: true`). Host Python only as `python3 -B -I`.
- **Git:** commits are signed by the user's config; never `--no-gpg-sign`, never change git config, never push. Messages end with the writing model's `Co-Authored-By:` line.

---

### Task 1: The logo files, in the site

**Files:**
- Create: `site/logo.svg`, `site/favicon.svg`
- Modify: `site/build.ts` (the static copies, next to `copy(join(SITE, "sw.js"), out, "sw.js");`)
- Modify: `site/serve.ts` (`TYPES`)
- Modify: `site/render.ts` (`page()`, the lab page's top bar, `renderHome`)
- Modify: `site/style.css`
- Modify: `docs/superpowers/specs/2026-12-17-webseed-design.md` (section 8.2)
- Test: `test/render.test.ts`, `test/web/build.test.ts`, `test/web/serve.test.ts`

**Interfaces:**
- Consumes: `page()`, `renderLabPage()`, `renderHome()`, `renderLicenses()` in `site/render.ts`; `copy(from, out, path)` in `site/build.ts`; `SITE`, `FIXTURE_SITE` in `test/web/support.ts`.
- Produces: the built site's `/logo.svg` and `/favicon.svg`.

- [ ] **Step 1: Write the failing tests**

In `test/render.test.ts`, inside the test "a lab page has the instructions, one Check per checked task, and its configuration", after `assert.match(html, /<link rel="stylesheet" href="\/style-abc.css">/);` add:

```ts
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<a class="home" href="\/"><img src="\/favicon.svg" alt="" width="24" height="24">WebSeed<\/a>/);
```

In the test "the home page lists the labs by category with their status and download size", after `assert.match(html, /<a href="\/licenses.html">/);` add:

```ts
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<h1><img class="mark" src="\/logo.svg" alt="" width="96" height="96">WebSeed<\/h1>/);
```

In the test "the licences page links the SDK's, the terminal's and wland's licence files", after `assert.match(html, /JavaScript[^<]*MIT/);` add:

```ts
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
```

In `test/web/build.test.ts`, after the test "the disk is named by its sha256 and matches disk.json", add:

```ts
test("both sites ship the logo and the icon from site/", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    for (const name of ["logo.svg", "favicon.svg"]) {
      assert.deepEqual(readFileSync(join(dir, name)), readFileSync(join(ROOT, "site", name)), `${dir}/${name}`);
    }
  }
});
```

In `test/web/serve.test.ts`, in the `before` hook, after the line that writes `data.bin`, add:

```ts
  writeFileSync(join(dir, "site", "mark.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
```

and after the test "serves files with Pages-like headers, and no isolation headers", add:

```ts
test("serves SVG as an image, as GitHub Pages does", async () => {
  const r = await get("/mark.svg");
  assert.equal(r.status, 200);
  assert.equal(r.headers["content-type"], "image/svg+xml");
});
```


- [ ] **Step 2: Run the tests to see them fail**

Run: `node --test test/render.test.ts`
Expected: FAIL: 3 tests, on the icon link and the marks.

Run (outside the sandbox): `node --test test/web/serve.test.ts`
Expected: FAIL: "serves SVG as an image", content-type `application/octet-stream`.

- [ ] **Step 3: Create the two SVG files**

`site/logo.svg` (exactly):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<style>.w{fill:none;stroke:#0b57d0;stroke-linecap:round;stroke-linejoin:round}.s{fill:#1e8e3e}.t{fill:none;stroke:#1e8e3e;stroke-linecap:round}.m{fill:none;stroke:#fff;stroke-opacity:.5;stroke-linecap:round}@media (prefers-color-scheme:dark){.w{stroke:#8ab4f8}.s{fill:#81c995}.t{stroke:#81c995}.m{stroke:#0d3b1e;stroke-opacity:.5}}</style>
<path class="w" stroke-width="1.05" d="M32 19.5L32 1.5M40.84 23.16L53.57 10.43M44.5 32L62.5 32M40.84 40.84L53.57 53.57M32 44.5L32 62.5M23.16 40.84L10.43 53.57M19.5 32L1.5 32M23.16 23.16L10.43 10.43"/>
<path class="w" stroke-width="0.9" d="M32 15.5Q36.9 20.17 43.67 20.33Q43.83 27.1 48.5 32Q43.83 36.9 43.67 43.67Q36.9 43.83 32 48.5Q27.1 43.83 20.33 43.67Q20.17 36.9 15.5 32Q20.17 27.1 20.33 20.33Q27.1 20.17 32 15.5ZM32 9.5Q38.68 15.87 47.91 16.09Q48.13 25.32 54.5 32Q48.13 38.68 47.91 47.91Q38.68 48.13 32 54.5Q25.32 48.13 16.09 47.91Q15.87 38.68 9.5 32Q15.87 25.32 16.09 16.09Q25.32 15.87 32 9.5ZM32 4Q40.32 11.92 51.8 12.2Q52.08 23.68 60 32Q52.08 40.32 51.8 51.8Q40.32 52.08 32 60Q23.68 52.08 12.2 51.8Q11.92 40.32 4 32Q11.92 23.68 12.2 12.2Q23.68 11.92 32 4Z"/>
<g transform="translate(32 31.6) rotate(12) scale(1.06)"><path class="t" stroke-width="1.1" d="M0-5.4C-.3-7.4.1-9.2 1-10.6"/><path class="s" d="M1-10.6C2.4-12.6 5-13.4 7.6-12.9C6.9-10.7 4.6-9.3 1-10.6Z"/><path class="s" d="M.6-9.6C-.6-11.6-2.9-12.4-5.2-11.9C-4.6-10-2.6-8.8.6-9.6Z"/><path class="s" d="M0-5.6C2.4-5.2 6.2-1.6 6.2 3.6C6.2 8 3.6 10.8 0 10.8C-3.6 10.8-6.2 8-6.2 3.6C-6.2-1.6-2.4-5.2 0-5.6Z"/><path class="m" stroke-width=".9" d="M-2.6-1.2C-3.6 1.6-3.4 5.2-1.6 7.6"/></g>
</svg>
```

`site/favicon.svg` (exactly):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<style>.w{fill:none;stroke:#0b57d0;stroke-linecap:round;stroke-linejoin:round}.s{fill:#1e8e3e}.t{fill:none;stroke:#1e8e3e;stroke-linecap:round}@media (prefers-color-scheme:dark){.w{stroke:#8ab4f8}.s{fill:#81c995}.t{stroke:#81c995}}</style>
<path class="w" stroke-width="2.6" d="M32 19.5L32 2M40.84 23.16L53.21 10.79M44.5 32L62 32M40.84 40.84L53.21 53.21M32 44.5L32 62M23.16 40.84L10.79 53.21M19.5 32L2 32M23.16 23.16L10.79 10.79"/>
<path class="w" stroke-width="2.3" d="M32 14Q37.21 19.43 44.73 19.27Q44.57 26.79 50 32Q44.57 37.21 44.73 44.73Q37.21 44.57 32 50Q26.79 44.57 19.27 44.73Q19.43 37.21 14 32Q19.43 26.79 19.27 19.27Q26.79 19.43 32 14ZM32 5.5Q39.67 13.49 50.74 13.26Q50.51 24.33 58.5 32Q50.51 39.67 50.74 50.74Q39.67 50.51 32 58.5Q24.33 50.51 13.26 50.74Q13.49 39.67 5.5 32Q13.49 24.33 13.26 13.26Q24.33 13.49 32 5.5Z"/>
<g transform="translate(32 31.6) rotate(12) scale(1.1)"><path class="t" stroke-width="1.8" d="M0-5.4C-.3-7.4.1-9.2 1-10.6"/><path class="s" d="M1-10.6C2.4-12.6 5-13.4 7.6-12.9C6.9-10.7 4.6-9.3 1-10.6Z"/><path class="s" d="M.6-9.6C-.6-11.6-2.9-12.4-5.2-11.9C-4.6-10-2.6-8.8.6-9.6Z"/><path class="s" d="M0-5.6C2.4-5.2 6.2-1.6 6.2 3.6C6.2 8 3.6 10.8 0 10.8C-3.6 10.8-6.2 8-6.2 3.6C-6.2-1.6-2.4-5.2 0-5.6Z"/></g>
</svg>
```

- [ ] **Step 4: Serve and copy them**

In `site/serve.ts`, add to `TYPES` after `".wasm": "application/wasm",`:

```ts
  ".svg": "image/svg+xml",
```

In `site/build.ts`, after `copy(join(SITE, "sw.js"), out, "sw.js");` add:

```ts
  copy(join(SITE, "logo.svg"), out, "logo.svg");
  copy(join(SITE, "favicon.svg"), out, "favicon.svg");
```

- [ ] **Step 5: Use them in the pages**

In `site/render.ts`, in `page()`, replace

```ts
<link rel="icon" href="data:,">
```

with

```ts
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
```

In `renderLabPage`, replace

```ts
<a class="home" href="/">WebSeed</a>
```

with

```ts
<a class="home" href="/"><img src="/favicon.svg" alt="" width="24" height="24">WebSeed</a>
```

In `renderHome`, replace

```ts
<h1>WebSeed</h1>
```

with

```ts
<h1><img class="mark" src="/logo.svg" alt="" width="96" height="96">WebSeed</h1>
```

In `site/style.css`, replace

```css
.bar .home { font-weight: 600; text-decoration: none; }
```

with (the bar's link also has class `home`, which `.home, .prose` gives page padding; an inline-flex link would grow the bar by it):

```css
.bar .home { display: inline-flex; align-items: center; gap: 0.45rem; max-width: none; margin: 0; padding: 0; font-weight: 600; text-decoration: none; }
main.home > h1 { display: flex; align-items: center; gap: 1rem; }
```

- [ ] **Step 6: The spec**

In `docs/superpowers/specs/2026-12-17-webseed-design.md`, section 8.2, replace

```
WebSeed has its own small design: one stylesheet, system fonts, light and dark schemes, WCAG 2.1 AA contrast.
```

with

```
WebSeed has its own small design: one stylesheet, system fonts, light and dark schemes, WCAG 2.1 AA contrast. Its mark, a seed sprouting at the hub of a spider's web (`site/logo.svg`, and `site/favicon.svg` for small sizes; designed in `docs/superpowers/specs/2026-12-23-webseed-logo-design.md`), is every page's icon, leads the lab pages' home link and stands beside the home page's heading.
```

- [ ] **Step 7: Run the tests to see them pass**

Run: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc --noEmit -p site/client && node --test test/*.test.ts`
Expected: tsc silent; `ℹ fail 0`.

Run (outside the sandbox): `node site/build.ts && node site/build.ts --labs test/fixtures/labs --out out/site-fixture && node --test --test-concurrency=1 test/web/serve.test.ts test/web/build.test.ts test/web/page.test.ts test/web/budgets.test.ts`
Expected: `ℹ fail 0`.

- [ ] **Step 8: Commit**

```bash
git add site/logo.svg site/favicon.svg site/build.ts site/serve.ts site/render.ts site/style.css test/render.test.ts test/web/build.test.ts test/web/serve.test.ts docs/superpowers/specs/2026-12-17-webseed-design.md
git commit -m "site: the WebSeed mark as the icon, in the top bar and on the home page

Co-Authored-By: <your model's line>"
```
