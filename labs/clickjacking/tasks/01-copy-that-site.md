As the attacker, first make your page look as much like Alice's Cupcakes as you can, by showing her site inside it ([Frames](#concepts-frames)).

The sites' files are in two folders. You change all of them in the lab except `defender.css`.

- `~/lab/defender`, Alice's Cupcakes: `index.html` and `defender.css`.
- `~/lab/attacker`, the attacker's site: `attacker.html` and `attacker.css`.

An HTML Inline Frame element ("iframe") embeds one HTML page within another. Its `src` attribute names the site to embed, and the browser loads that site into the iframe.

1. In `attacker.html`, add an iframe that loads `http://www.cjlab.com`.
2. In `attacker.css`, use the `height`, `width` and `position` properties to make the iframe cover the whole page, and the button overlay the iframe. Give the iframe no border. Work out which `position` setting to use: 'absolute' or 'relative'.
3. Open the attacker's site, `http://www.cjlab-attacker.com`, to test your changes.

> **Note:** The two sites serve `~/lab/defender` and `~/lab/attacker` as they are, so a saved change is on the site at once: Ctrl+Shift+R reloads the page without the cache. The attacker's folder also has `hacked.html`, the page the attacker's button leads to, as in SEED's. This task has no Check; Task 2's Check needs the frame too.

> **Questions:**
>
> 1. With the iframe inserted, what does the attacker's website look like?

> **Differs from SEED:** SEED's folders are `Labsetup/defender` and `Labsetup/attacker` on its VM, which it mounts into its containers; here they are `~/lab/defender` and `~/lab/attacker`.
