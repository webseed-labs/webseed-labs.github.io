# WebSeed

SEED Security Labs in the browser, on [unkernel](https://github.com/pithings/unkernel). Students do the labs in a Linux machine that runs inside their own browser, with nothing to install.

Design: [docs/superpowers/specs/2026-12-17-webseed-design.md](docs/superpowers/specs/2026-12-17-webseed-design.md).

## Commands

```
npm test              fast tests
npm run typecheck     TypeScript check
npm run disk:build    builds out/disk/seed.erofs inside unkernel (network, 20 to 60 minutes)
npm run labs:build    compiles the labs' servers inside unkernel into out/prebuilt/
npm run test:vm       boots the disk and tests the labs (slow)
```

WebSeed's code is MIT. The lab packages in `labs/` are adapted from SEED Labs and are CC BY-NC-SA 4.0 (see `labs/README.md`).
