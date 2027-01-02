// The site's styles. Classic is the default: system fonts, light or dark as the computer is set.
// A student picks another with the style picker on any page (render.ts), and every page of the
// site keeps it. style.css paints each one from :root[data-style]; a style's fonts are
// self-hosted and download only once a page shows that style.

/** `fonts` are the style's files in /fonts (style.css's @font-face rules), without ".woff2". */
export const STYLES = [
  { id: "classic", name: "Classic", fonts: [] },
  { id: "cyberpunk", name: "Cyberpunk", fonts: ["chakra-petch/latin-500", "chakra-petch/latin-700"] },
  { id: "steampunk", name: "Steampunk", fonts: ["cinzel/latin-500-800"] },
  { id: "atompunk", name: "Atompunk", fonts: ["jost/latin-400-700"] },
] as const;

export type StyleId = (typeof STYLES)[number]["id"];

export const STYLE_KEY = "webseed:style";

/**
 * The script in every page's head. Before the page is first drawn it sets the stored style on
 * the root (Classic if there is none, it is unknown, or site data is blocked) and asks for its
 * fonts, which the browser would otherwise find only after the stylesheet, too late for the first
 * drawing: the page would show in another font, then move; then it ticks the
 * picker's radio for it, applies and stores a pick (the page crossfading to it, or on the home and
 * licences pages opening out from the Style button, at --pick: pages.css; neither if motion is
 * reduced), and follows a pick made in another tab. A pick made with a pointer closes the menu; one
 * made with the arrow keys leaves it open, to go on.
 * Without JavaScript the root has no data-style, so style.css hides the picker.
 */
export const STYLE_HEAD = `(()=>{const d=document,r=d.documentElement,k=${JSON.stringify(STYLE_KEY)},f=${JSON.stringify(Object.fromEntries(STYLES.map((s) => [s.id, s.fonts])))};
const set=s=>{r.dataset.style=Object.hasOwn(f,s)?s:"classic";for(const i of d.querySelectorAll('input[name="style"]'))i.checked=i.value===r.dataset.style};
let s=null;try{s=localStorage.getItem(k)}catch{}set(s);
for(const n of f[r.dataset.style])d.head.append(Object.assign(d.createElement("link"),{rel:"preload",as:"font",crossOrigin:"",href:"/fonts/"+n+".woff2"}));
d.addEventListener("DOMContentLoaded",()=>set(r.dataset.style));
let p=0;d.addEventListener("pointerdown",e=>{if(e.target.closest?.(".style-menu"))p=Date.now()},true);
d.addEventListener("change",e=>{const i=e.target;if(i.name!=="style")return;const b=i.closest(".style-pick").getBoundingClientRect();r.style.setProperty("--pick",b.x+"px "+b.y+"px");const v=()=>{set(i.value);try{localStorage.setItem(k,r.dataset.style)}catch{}};d.startViewTransition&&!matchMedia("(prefers-reduced-motion: reduce)").matches?d.startViewTransition(v):v();if(Date.now()-p<2e3)i.closest("[popover]")?.hidePopover?.()});
addEventListener("storage",e=>{if(e.key===k)set(e.newValue)})})()`;
