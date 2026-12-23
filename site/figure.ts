// A lab's figure, inlined into its page (guided instructions spec 3.4). Figures are the lab's own
// SVG files, but they become part of the page, so only plain drawing passes: an allowlist of
// elements and attributes, no scripts, styles, colours or links beyond the figure's own ids.
// Colours come from the stylesheet's figure classes, so a figure follows light and dark.

const ELEMENTS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan", "title", "desc", "defs", "marker", "use"]);
const ATTRIBUTES = new Set([
  "viewBox", "xmlns", "class", "id", "d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "points",
  "transform", "text-anchor", "dominant-baseline", "marker-start", "marker-end", "markerWidth", "markerHeight", "markerUnits",
  "refX", "refY", "orient", "href", "dx", "dy", "fill", "stroke",
]);
/** A start or end tag whose attributes are all quoted. */
const TAG = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[A-Za-z][\w:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const ATTRIBUTE = /\s+([A-Za-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
const OWN_ID = /^#[\w-]+$/;
const MARKER = /^(none|url\(#[\w-]+\))$/;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * Checks a figure and returns its markup to inline: `role="img"` and `aria-label` (from the
 * Markdown's alt text) on the root, every id and reference to one prefixed with `o.prefix`, and
 * the root's width and height dropped (the stylesheet sizes figures). Throws on anything else.
 */
export function inlineFigure(svg: string, o: { prefix: string; label: string }): string {
  const src = svg.replace(/^﻿?\s*(<\?xml[^>]*\?>\s*)?/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
  if (/<!|<\?/.test(src)) throw new Error("no DOCTYPE, entity, CDATA or processing instruction");
  const open: string[] = [];
  let out = "";
  let at = 0;
  let root = false;
  for (const m of src.matchAll(TAG)) {
    const text = src.slice(at, m.index);
    if (/[<>]/.test(text)) throw new Error(`not SVG markup the build accepts, near "${text.trim().slice(0, 40)}"`);
    if (open.length === 0 && text.trim()) throw new Error("a figure is one <svg> element");
    out += text;
    at = m.index + m[0].length;
    const [, closing, name, attrs, selfClosing] = m;
    if (!ELEMENTS.has(name)) throw new Error(`<${name}> is not allowed in a figure`);
    if (closing) {
      if (open.pop() !== name) throw new Error(`</${name}> closes nothing`);
      out += `</${name}>`;
      continue;
    }
    const isRoot = open.length === 0;
    if (isRoot) {
      if (root || name !== "svg") throw new Error("a figure is one <svg> element");
      if (selfClosing) throw new Error("the figure is empty");
      root = true;
    }
    let kept = "";
    ATTRIBUTE.lastIndex = 0;
    for (let a = ATTRIBUTE.exec(attrs); a; a = ATTRIBUTE.exec(attrs)) {
      const key = a[1];
      let value = a[2] ?? a[3];
      if (!ATTRIBUTES.has(key)) throw new Error(`the ${key} attribute is not allowed in a figure`);
      if ((key === "fill" || key === "stroke") && value !== "none") throw new Error(`${key}="${value}": colours come from the stylesheet's classes`);
      if (key === "href" && !OWN_ID.test(value)) throw new Error(`href="${value}": a figure links only to its own ids`);
      if (/[&\\]/.test(value)) throw new Error(`${key}="${value}": a figure's attribute values are plain text, without entities or escapes`);
      if (key === "marker-start" || key === "marker-end") {
        if (!MARKER.test(value)) throw new Error(`${key}="${value}": a marker is none or url(#id) of the figure's own marker`);
      } else if (/url\s*\(/i.test(value)) throw new Error(`${key}="${value}": only marker-start and marker-end refer to ids with url()`);
      if (isRoot && (key === "width" || key === "height")) continue;
      if (key === "id") value = o.prefix + value;
      if (key === "href") value = `#${o.prefix}${value.slice(1)}`;
      value = value.replace(/url\(#([\w-]+)\)/g, (_, id: string) => `url(#${o.prefix}${id})`);
      kept += ` ${key}="${esc(value)}"`;
    }
    if (isRoot) {
      if (!/ viewBox="/.test(kept)) throw new Error("the svg element needs a viewBox");
      kept = ` role="img" aria-label="${esc(o.label)}"${kept}`;
    }
    if (selfClosing) out += `<${name}${kept}/>`;
    else {
      out += `<${name}${kept}>`;
      open.push(name);
    }
  }
  if (src.slice(at).trim()) throw new Error(root && open.length === 0 ? "text after the svg element" : `not SVG markup the build accepts, near "${src.slice(at).trim().slice(0, 40)}"`);
  if (!root) throw new Error("a figure is one <svg> element");
  if (open.length > 0) throw new Error(`<${open.at(-1)}> is not closed`);
  return out;
}
