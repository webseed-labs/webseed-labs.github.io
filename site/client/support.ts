// The home page's word on this browser, under its requirements (spec 8.1): whether it has the
// WebAssembly features a lab checks for before it starts its machine (the SDK's checkSupport:
// BigInt, and JavaScript Promise Integration's WebAssembly.Suspending and WebAssembly.promising),
// and whether it looks like a phone or tablet. It asks only the browser itself: nothing is fetched
// or sent. Without JavaScript the line stays hidden, and the requirements above it still say it all.
import { MSG } from "./messages.ts";

/** An inline script, after the #support line: fills it in, in `m`'s words, and shows it. data-ok says which colour it takes. */
export const supportCheck = (m: Record<keyof typeof MSG.support, string>): string => `(()=>{const p=document.getElementById("support");if(!p)return;const m=${JSON.stringify(m)};
const W=typeof WebAssembly==="object"?WebAssembly:null,ok=!!W&&typeof W.Suspending==="function"&&typeof W.promising==="function"&&typeof BigInt==="function";
const phone=ok&&matchMedia("(pointer: coarse) and (hover: none)").matches;
p.textContent=ok?(phone?m.phone:m.ok):m.no;p.dataset.ok=String(ok&&!phone);p.hidden=false})()`;

export const SUPPORT_CHECK = supportCheck(MSG.support);
