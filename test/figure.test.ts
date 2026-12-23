import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/paths.ts";
import { inlineFigure } from "../site/figure.ts";

const demo = readFileSync(join(ROOT, "test/fixtures/labs/guided/figures/demo.svg"), "utf8");
const o = { prefix: "guided-demo-", label: "A box & a server" };

test("a figure is inlined with its accessible name and prefixed ids, without a fixed size", () => {
  const svg = inlineFigure(`<?xml version="1.0"?>\n<!-- made by hand -->\n${demo.replace('viewBox="0 0 480 120"', 'viewBox="0 0 480 120" width="480" height="120"')}`, o);
  assert.match(svg, /^<svg role="img" aria-label="A box &amp; a server" xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 480 120">/);
  assert.match(svg, /<marker id="guided-demo-arrow" /);
  assert.match(svg, /marker-end="url\(#guided-demo-arrow\)"/);
  assert.doesNotMatch(svg, /width="480"|<\?xml|<!--/);
  assert.match(svg, /<text x="80" y="65" text-anchor="middle">A box<\/text>/);
  assert.match(svg, /<\/svg>$/);
});

test("a use element's href is prefixed too", () => {
  const svg = inlineFigure(`<svg viewBox="0 0 10 10"><defs><circle id="dot" r="1"/></defs><use href="#dot" x="5" y="5"/></svg>`, o);
  assert.match(svg, /<circle id="guided-demo-dot" r="1"\/><\/defs><use href="#guided-demo-dot" x="5" y="5"\/>/);
});

const refused: Array<[string, string, RegExp]> = [
  ["a script", `<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>`, /<script> is not allowed in a figure/],
  ["foreign HTML", `<svg viewBox="0 0 1 1"><foreignObject/></svg>`, /<foreignObject> is not allowed/],
  ["an event handler", `<svg viewBox="0 0 1 1" onload="x()"></svg>`, /the onload attribute is not allowed/],
  ["a style attribute", `<svg viewBox="0 0 1 1"><rect style="fill:red"/></svg>`, /the style attribute is not allowed/],
  ["a colour", `<svg viewBox="0 0 1 1"><rect fill="red"/></svg>`, /fill="red": colours come from the stylesheet's classes/],
  ["a paint server elsewhere", `<svg viewBox="0 0 1 1"><rect fill="url(http://e.example/x)"/></svg>`, /colours come from the stylesheet's classes/],
  ["a link elsewhere", `<svg viewBox="0 0 1 1"><use href="http://e.example/y#a"/></svg>`, /a figure links only to its own ids/],
  ["a url() elsewhere", `<svg viewBox="0 0 1 1"><line marker-end="url(http://e.example/m)"/></svg>`, /a marker is none or url\(#id\) of the figure's own marker/],
  ["an upper-case URL() marker", `<svg viewBox="0 0 1 1"><line marker-end="URL(http://e.example/m)"/></svg>`, /a marker is none or url\(#id\)/],
  ["a CSS escape in a marker", `<svg viewBox="0 0 1 1"><line marker-end="u\\72l(http://e.example/m)"/></svg>`, /without entities or escapes/],
  ["an entity in a value", `<svg viewBox="0 0 1 1"><rect class="a&amp;b"/></svg>`, /without entities or escapes/],
  ["a url() outside a marker", `<svg viewBox="0 0 1 1"><rect transform="translate(1 2)" class="url(#a)"/></svg>`, /only marker-start and marker-end refer to ids with url\(\)/],
  ["no viewBox", `<svg><rect/></svg>`, /the svg element needs a viewBox/],
  ["an unclosed element", `<svg viewBox="0 0 1 1"><g>`, /<g> is not closed/],
  ["two roots", `<svg viewBox="0 0 1 1"></svg><svg viewBox="0 0 1 1"></svg>`, /a figure is one <svg> element/],
  ["another root", `<g></g>`, /a figure is one <svg> element/],
  ["an unquoted attribute", `<svg viewBox="0 0 1 1"><rect x=1 /></svg>`, /not SVG markup the build accepts/],
  ["a DOCTYPE", `<!DOCTYPE svg><svg viewBox="0 0 1 1"></svg>`, /no DOCTYPE, entity, CDATA or processing instruction/],
  ["a stray <", `<svg viewBox="0 0 1 1"><text>a<b</text></svg>`, /not SVG markup the build accepts/],
  ["text after the figure", `<svg viewBox="0 0 1 1"></svg>trailing`, /text after the svg element/],
];

for (const [name, svg, message] of refused) {
  test(`a figure with ${name} is refused`, () => {
    assert.throws(() => inlineFigure(svg, o), message);
  });
}

test("a marker of none is accepted and kept", () => {
  const svg = inlineFigure(`<svg viewBox="0 0 1 1"><line marker-end="none"/></svg>`, o);
  assert.match(svg, /<line marker-end="none"\/>/);
});
