// The site's languages in the browser (Chinese site spec): English's pages are at /, Chinese's at
// /zh/ (render.ts's pathIn). A student picks one with the language picker on any page; the pick is
// kept here and carried to the next visit, as a style is (styles.ts).

export const LANG_KEY = "webseed:lang";

/**
 * The script in every page's head, after STYLE_HEAD. Before the page is first drawn, if the stored
 * language is the other one, it goes to this page in that language, at the same step (the hash).
 * Nothing stored, or site data blocked, and the address decides. A pick in the language menu (its
 * links carry data-lang) is stored, and takes the step shown with it. Without JavaScript the
 * menu's links still work.
 */
export const LANG_HEAD = `(()=>{const k=${JSON.stringify(LANG_KEY)},l=location,z=/^\\/zh\\//.test(l.pathname);let s;try{s=localStorage[k]}catch{}
if(s==(z?"en":"zh"))l.replace((z?l.pathname.slice(3):"/zh"+l.pathname)+l.search+l.hash);
document.addEventListener("click",e=>{const a=e.target.closest?.("[data-lang]");if(a){try{localStorage[k]=a.dataset.lang}catch{}a.hash=l.hash}},!0)})()`;
