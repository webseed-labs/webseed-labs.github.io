# WebSeed

SEED Security Labs in the browser, on [unkernel](https://github.com/pithings/unkernel). Students do the labs in a Linux machine that runs inside their own browser, with nothing to install.

Design: [docs/superpowers/specs/2026-12-17-webseed-design.md](docs/superpowers/specs/2026-12-17-webseed-design.md).

## Commands

```
npm test              fast tests
npm run typecheck     TypeScript check
npm run disk:build    builds out/disk/seed.erofs inside unkernel (network, about 75 minutes)
npm run disk:trace    records disk/order, the files a lab's start reads, for the disk's layout (about an hour)
npm run labs:build    compiles the labs' servers inside unkernel into out/prebuilt/
npm run test:vm       boots the disk and tests the labs (slow)
npm run site:build    builds the static site into out/site (needs the disk and the lab programs)
npm run site:serve    serves out/site like GitHub Pages: open http://127.0.0.1:8080/
npm run test:web      builds both sites, then runs the Chrome tests (needs Google Chrome installed)
```

## Layout

- `src/` is the host-side SDK: `paths.ts`, `budgets.ts` (spec section 10), `measure.ts`, `lab/` (the lab package contract and bundles) and `vm/` (boots the disk under Node and runs setup and Checks).
- `disk/` builds `out/disk/seed.erofs`: package list, provisioning, packing (with a patched `mkfs.erofs` that lays the image out in `disk/order`'s order, which `disk/trace.ts` records), and the helpers installed in the guest (`seedsh`, `seedhosts`, `seedview`, `lab.sh`; for the web labs `seed-browser`, `web.sh`, `victim.py`, `elgg.py`, `twophase.py` and Firefox's policy and preferences).
- `labs/` holds the lab packages: the crypto, software, network and web labs (30 in all). See `labs/README.md`.
- `videos/` holds each lab's film, shown at the top of its Concepts step, and the films' source. See `videos/README.md`.
- `scripts/` holds `build-labs.ts`, which compiles each lab's programs inside unkernel into `out/prebuilt/`.
- `site/` is the static site: `build.ts`, `render.ts` (pages), `instructions.ts` (a lab's instructions as steps), `markdown.ts` (lab Markdown and its conventions), `figure.ts` (figures), `serve.ts` (a local server that behaves like GitHub Pages), `sw.js` and `client/` (the lab page's code).
- `test/` holds the fast host tests, `fixtures/`, `vm/` (tests that boot the disk) and `web/` (Chrome tests on the built sites).
- `out/` is build output and is git-ignored. Reference solutions are kept privately.

## Testing

`npm test` and `npm run typecheck` are fast and need nothing built.

The VM tests in `test/vm` boot the disk, so they need the disk:

- `npm run disk:build` (about 75 minutes, and the first boot needs the network).

`npm run test:vm` first runs `scripts/build-labs.ts` (also `npm run labs:build`, to build the lab programs alone), then the VM suite. The suite takes about an hour on an M-series laptop (63 minutes on an M3 Pro, over two thirds of it the web labs). Run it in the background.

Environment variables:

- `WEBSEED_DISK` is the path to a disk to use instead of `out/disk/seed.erofs`.
- `WEBSEED_BUDGET_SLACK` scales the time budgets in the budget tests, for slow machines.

`npm run test:web` includes the browser budgets (`test/web/budgets.test.ts`), which take a few minutes. To measure the deployed site instead, run `WEBSEED_URL=https://webseed-labs.github.io node --test test/web/budgets.test.ts`. `node scripts/update-measured.ts` copies the latest first-visit sizes into `site/measured.json` for the home page.

## Deploying

- **Pushes to `main`** run `deploy.yml`. It builds the disk inside unkernel on the runner only when its inputs change (`node scripts/disk-id.ts` prints the id, and a release `disk-<id>` holds the disk). Then it runs the VM and Chrome tests and publishes `out/site` to GitHub Pages.
- **Every push and pull request** runs `ci.yml`: the type-check and host tests.
- **One-time setup:** the repository must be public and named `webseed-labs.github.io` (the pages use root-relative URLs, and the service worker's `/sw.js` scope is the site's root), with Settings → Pages → Source set to "GitHub Actions".
- **A disk build** takes about 75 minutes locally (about 65 when only `disk/rootfs` changed) and longer on a shared runner. A deploy that does not change `disk/` or the unkernel version reuses the release.
- **Measuring the deployed site:** `WEBSEED_URL=https://webseed-labs.github.io node --test test/web/budgets.test.ts`, then `node scripts/update-measured.ts`.

WebSeed's code is MIT. The lab packages in `labs/` are adapted from SEED Labs and are CC BY-NC-SA 4.0 (see `labs/README.md`).
