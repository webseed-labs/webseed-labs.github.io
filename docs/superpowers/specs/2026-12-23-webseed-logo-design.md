# WebSeed logo: design

Date: 2026-12-23. Approved in conversation: colours "blue web, green seed", concept "seed at the hub".

## Goal

An elegant SVG mark that says "web" and "seed" at a glance, used across the site: the browser tab's icon, the lab pages' top bar and the home page.

## The mark

Drawn on a 64 by 64 grid, square, centred at (32, 32).

- **Web.** An orb web in the site's accent blue: `#0b57d0`, and `#8ab4f8` in dark mode (the values of `--accent` in `site/style.css`).
  - Eight spokes from the hub to a radius of about 29, thin (about 1.6 units), with round caps.
  - Three rings joining the spokes, at radii of about 13, 20 and 27. Between two spokes, each ring bows slightly toward the centre (a quadratic curve), so the web reads as a spider's web, not a target or a wheel.
- **Seed.** One solid green almond-shaped seed at the hub, about 12 by 20 units, tilted about 30 degrees, covering the point where the spokes meet. Green `#1e8e3e`, and `#81c995` in dark mode. A faint seam runs down its long axis, and one small leaf curls from its tip as a sprout. The innermost ring sits just outside the seed.
- **Meaning.** The lab, the seed, grows at the centre of the web, the browser.

## Files

Both are WebSeed's own, same-origin static files (no request to another host).

- `site/logo.svg`: the full mark, for 24 px and up. Its colours switch for dark mode with an internal `@media (prefers-color-scheme: dark)` rule, so one file serves both themes, as an `<img>` and as an icon.
- `site/favicon.svg`: a version simplified for 16 px: the spokes, one ring, heavier strokes and a larger seed, with the same dark-mode rule.
- Together about 2 KB. The site build copies both to the site's root as `/logo.svg` and `/favicon.svg`.

## Where it appears

- **Every page** (`page()` in `site/render.ts`): `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` replaces the empty `data:,` icon.
- **Lab pages:** the top bar's home link becomes the 24 px mark followed by the text "WebSeed". The image has `alt=""`, so the link's name stays "WebSeed".
- **Home page:** a 96 px mark beside the "WebSeed" heading (`alt=""`).

## Tests

- Render tests: the icon link in every page type; the mark in the lab page's home link and on the home page.
- Build test: both files are in the built site.
- A visual check before delivery: both files rendered to PNG at 16, 24, 32 and 96 px, in light and dark.
