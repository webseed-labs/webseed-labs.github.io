In the `defender` folder (`~/lab/defender`), you will find the files comprising the website for Alice's Cupcakes: `index.html` and `defender.css`. In the `attacker` folder (`~/lab/attacker`), you will find the files comprising the attacker's website: `attacker.html` and `attacker.css`. You will be making changes to all of these files except `defender.css` throughout the lab.

Our first step as the attacker is to add code to `attacker.html` so that it mimics the Alice's Cupcakes website as closely as possible. A common way to do this is with an HTML Inline Frame element ("iframe"). An iframe enables embedding one HTML page within another. The `src` attribute of the iframe specifies the site to be embedded, and when the iframe code is executed on a page, the embedded site is loaded into the iframe.

**Embed the defender's site into the attacker's site.**

- Add an iframe HTML element in `attacker.html` that pulls from `http://www.cjlab.com`.
- Modify the CSS in `attacker.css` using the `height`, `width`, and `position` attributes to make the iframe cover the whole page and the button overlay the iframe.
- Hints:
  - Explicitly set the iframe to have no border.
  - Investigate the 'absolute' and 'relative' settings of the `position` attribute to determine which should be used.
- Test your changes by navigating to the attacker's website. (Remember that you may need to clear the browser's cache and reload the page to see changes made after the initial load.)

> **Note:** The two sites serve `~/lab/defender` and `~/lab/attacker` as they are, so a saved change is on the site at once: Ctrl+Shift+R reloads the page without the cache. The attacker's folder also has `hacked.html`, the page the attacker's button leads to, as in SEED's. This task has no Check; Task 2's Check needs the frame too.

> **Questions:**
>
> 1. With the iframe inserted, what does the attacker's website look like?

> **Differs from SEED:** SEED's folders are `Labsetup/defender` and `Labsetup/attacker` on its VM, which it mounts into its containers; here they are `~/lab/defender` and `~/lab/attacker`.
