/**
 * Liquid Glass's refraction (style.css has the rest of the material). Where text passes beneath
 * the glass of a bar (the step bar, the home and licences pages' bar), it bends at the rim:
 * inside a band along the outline, what shows is pulled from further in, squeezed most at the
 * outline and following the capsule's ends and corners, while the middle stays frosted behind the
 * glass's own words. Only Chromium takes an SVG filter in backdrop-filter; elsewhere the glass
 * keeps its plain blur. Each style keeps its own material: the filter frosts with the style's blur,
 * then the rest of its --g-fx follows, and a style switch redraws it. The band is marked (data-bend,
 * --bend) for style.css, which clears the fill there. The menus, whose words reach their edges, keep their
 * full fill and plain blur. Off with reduced transparency or more contrast.
 *
 * The map follows refraction.js in xenitV1/liquid-glass-skill (MIT; credited on the licences page);
 * the sharper rim and the frosted middle are WebSeed's.
 */

const GLASS = ".steps ol, .site-bar";
const SVG = "http://www.w3.org/2000/svg";

/** Its filter's id, and what the filter was drawn for. */
const drawn = new Map<HTMLElement, { id: string; key: string }>();
let defs: SVGDefsElement | undefined;
let count = 0;
const plain = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");

/**
 * The map for a w×h rounded rectangle of radius r: red is the pull across, green the pull down,
 * 128 none; blue is the band, from 255 at the outline to 0 at its inner edge (bezel in). Inside the
 * band the pull points inward, steepest at the outline, as a thick lens's rim bends what is under it.
 */
function map(w: number, h: number, r: number, bezel: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = px + 0.5 - hw;
      const y = py + 0.5 - hh;
      const sx = x < 0 ? -1 : 1;
      const sy = y < 0 ? -1 : 1;
      // The distance in from the outline, and the outline's outward normal.
      const qx = Math.abs(x) - (hw - r);
      const qy = Math.abs(y) - (hh - r);
      let inside: number;
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy) || 1;
        inside = r - len;
        nx = (qx / len) * sx;
        ny = (qy / len) * sy;
      } else if (qx > qy) {
        inside = r - qx;
        nx = sx;
      } else {
        inside = r - qy;
        ny = sy;
      }
      const t = inside < bezel ? 1 - Math.max(0, inside) / bezel : 0;
      const band = t * t * (3 - 2 * t);
      const m = band ** 1.6;
      const i = (py * w + px) * 4;
      img.data[i] = Math.round(128 - nx * m * 127);
      img.data[i + 1] = Math.round(128 - ny * m * 127);
      img.data[i + 2] = Math.round(band * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/** An SVG element, its attributes set, appended to `parent`. */
function node(parent: Element, tag: string, attrs: Record<string, string | number>): Element {
  const e = parent.appendChild(document.createElementNS(SVG, tag));
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

function drop(el: HTMLElement): void {
  const d = drawn.get(el);
  if (!d) return;
  document.getElementById(d.id)?.remove();
  el.style.removeProperty("backdrop-filter");
  el.style.removeProperty("--bend");
  delete el.dataset.bend;
  drawn.delete(el);
}

function draw(el: HTMLElement): void {
  // Its layout size, which a transform does not change; hidden, it keeps what it has.
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (w < 8 || h < 8) return;
  const style = getComputedStyle(el);
  const fx = style.getPropertyValue("--g-fx").trim();
  if (plain.matches || !fx) return drop(el);
  const r = Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2);
  // The band: a little over half the corner's radius, under a third of the short side so the middle stays frosted.
  const bezel = Math.min(Math.max(8, Math.min(20, r / 2 || 12)) * 1.2, Math.min(w, h) * 0.32);
  const blur = parseFloat(/blur\(([\d.]+)px\)/.exec(fx)?.[1] ?? "0");
  const key = [w, h, r, bezel, fx].join();
  const d = drawn.get(el);
  if (d?.key === key) return;
  if (!defs) {
    const svg = node(document.body, "svg", { "aria-hidden": "true", style: "position:absolute;width:0;height:0" });
    defs = node(svg, "defs", {}) as SVGDefsElement;
  }
  const id = d?.id ?? `glass-${++count}`;
  document.getElementById(id)?.remove();
  // The map, softened so the pull changes smoothly round the corners, moves a lightly softened backdrop by up to
  // half the scale, shown in the band; beneath, the backdrop frosted with the style's blur. Opaque at the end: a
  // blur near the edge takes in nothing from outside, so its colour is the average of what is inside.
  const f = node(defs, "filter", { id, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  node(f, "feImage", { href: map(w, h, r, bezel), x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none" });
  node(f, "feGaussianBlur", { stdDeviation: Math.max(1.5, bezel / 4), result: "map" });
  node(f, "feColorMatrix", { values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0", result: "band" });
  node(f, "feGaussianBlur", { in: "SourceGraphic", stdDeviation: 2 });
  node(f, "feDisplacementMap", { in2: "map", scale: Math.round(bezel * 2.4), xChannelSelector: "R", yChannelSelector: "G" });
  node(f, "feComposite", { in2: "band", operator: "in", result: "rim" });
  node(f, "feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur, result: "frost" });
  node(f, "feComposite", { in: "rim", in2: "frost" });
  node(node(f, "feComponentTransfer", {}), "feFuncA", { type: "linear", slope: 0, intercept: 1 });
  el.style.setProperty("backdrop-filter", `url(#${id}) ${fx.replace(/blur\([^)]*\)/, "")}`);
  el.style.setProperty("--bend", `${bezel.toFixed(1)}px`);
  el.dataset.bend = "";
  drawn.set(el, { id, key });
}

const chromium = (navigator as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.some((b) => b.brand === "Chromium");
if (chromium && CSS.supports("backdrop-filter", "url(#a)")) {
  const all = () => document.querySelectorAll<HTMLElement>(GLASS).forEach(draw);
  const resized = new ResizeObserver((entries) => entries.forEach((e) => draw(e.target as HTMLElement)));
  document.querySelectorAll<HTMLElement>(GLASS).forEach((el) => resized.observe(el));
  new MutationObserver(all).observe(document.documentElement, { attributeFilter: ["data-style"] });
  plain.addEventListener("change", all);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", all);
  void document.fonts.ready.then(all);
}
