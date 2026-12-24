# WebSeed logo: design

Date: 2026-12-23. Approved in conversation: colours "blue web, green seed", concept "seed at the hub". Recoloured 2026-12-24, when Classic took WebSeed's own palette from the SEED VM: an aubergine web and the prompt's green seed. On the home page the mark is inline, in the style's colours (the web in `--accent`, the seed in `--accent-2`).

## Goal

An elegant SVG mark that says "web" and "seed" at a glance, used across the site: the browser tab's icon, the lab pages' top bar and the home page.

## The mark

Drawn on a 64 by 64 grid, square, centred at (32, 32). Refined while drawing it (2026-12-23), after renders at 16 to 200 px in light and dark: a single almond read as a leaf, so the seed became a plump seed with a sprout of two small leaves; and three rings became mush below 48 px, so the small sizes use a simpler mark.

- **Web.** An orb web in Classic's accent, an aubergine: `#7b2469`, and `#eaa7dd` in dark mode (the values of `--accent` in `site/style.css`).
  - Eight spokes, from the edge of a free zone around the hub (radius 12.5) to a radius of about 30, with round caps.
  - Three rings joining the spokes, at radii 16.5, 22.5 and 28. Between two spokes, each ring bows toward the centre (a quadratic curve whose midpoint lies at 0.85 of the ring's radius), so the web reads as a spider's web, not a target or a wheel.
  - Thin lines: spokes 1.05 units, rings 0.9.
- **Seed.** A plump green seed at the hub, in the free zone, tilted 12 degrees, with a short stem and two small leaves sprouting from its top: green `#4e9a06` (the SEED VM prompt's Tango green, Classic's `--accent-2`), and `#8ae234` in dark mode. A faint curved highlight runs down one side of the seed.
- **Meaning.** The lab, the seed, sprouts at the centre of the web, the browser.

## Files

Both are WebSeed's own, same-origin static files (no request to another host).

- `site/logo.svg`: the full mark, for 48 px and up (the home page). Its colours switch for dark mode with an internal `@media (prefers-color-scheme: dark)` rule, so one file serves both themes.
- `site/favicon.svg`: the small mark, for 16 to 32 px (the browser tab and the lab pages' top bar): two rings (radii 18 and 26.5), heavier lines (spokes 2.6, rings 2.3), a slightly larger seed and no highlight, with the same dark-mode rule.
- Together about 3 KB. The site build copies both to the site's root as `/logo.svg` and `/favicon.svg`; the local server (`site/serve.ts`) serves `.svg` as `image/svg+xml`, as GitHub Pages does.

## Where it appears

- **Every page** (`page()` in `site/render.ts`): `<link rel="icon" href="/favicon.svg" type="image/svg+xml">` replaces the empty `data:,` icon.
- **Lab pages:** the top bar's home link becomes the 24 px small mark followed by the text "WebSeed". The image has `alt=""`, so the link's name stays "WebSeed".
- **Home page:** a 96 px full mark beside the "WebSeed" heading (`alt=""`).

## Tests

- Render tests: the icon link in every page type; the small mark in the lab page's home link and the full mark on the home page.
- Build test: both files are in the built site.
- A visual check before delivery: both files rendered to PNG at 16, 24, 32 and 96 px, in light and dark.
