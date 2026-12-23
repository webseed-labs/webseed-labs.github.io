Clickjacking, also known as a "UI redress attack", tricks a user into clicking something they did not mean to click: it "hijacks" the click. In this lab you build a common form of it. Your attacker's page loads the homepage of Alice's Cupcakes, a fictional bakery, in a frame, and lays an invisible button of its own over one of the bakery's buttons. Then you defend the site with a frame-busting script, get around that script from the attacker's page, and defend the site again with HTTP response headers.

### Frames

An `iframe` element shows one web page inside another. The browser loads that page from its own site and draws it in a rectangle of the outer page.

Each page keeps its own origin: the scheme, host and port of its address. When the two origins differ, the same-origin policy keeps the pages apart, and neither page's scripts can read the other's content.

The outer page still owns the frame element. It decides where the frame sits, how big it is, and what else is drawn around it or on top of it.

### Layers and clicks

Normally a page's boxes follow one another down the page. CSS can take a box out of that flow and place it at chosen coordinates, so boxes can overlap. Where positioned boxes overlap, the browser draws the one that comes later in the page on top, unless the `z-index` property sets another order.

By default, a click goes to the topmost box under the pointer. What the user can see does not decide it: a box can be fully transparent and still take every click on its area, while the user sees only what lies beneath.

### Clickjacking

Clickjacking puts these ideas together. The attacker's page shows a site the user trusts in a frame, and arranges the layers so that the user's click lands somewhere other than where the user thinks. It comes in two common forms:

- **A hidden button over the site.** The framed site is visible, and the attacker's invisible button lies over one of its buttons, so the click runs the attacker's code. In SEED's example, `starbux.com` frames `starbucks.com` with an invisible button over its Menu button. This lab's attack takes this form.
- **A hidden site over a decoy.** The attacker's page shows a decoy, such as a game, and lays the target site's frame over it, fully transparent. The click presses a real button of the target site, inside its frame.

Neither form needs a bug in the target site's code. Both rely on the browser showing the target site inside the attacker's page.

![Three layers: the attacker's page at the bottom, the trusted site in a frame with its Menu button above it, and the attacker's invisible button on top, over the Menu button. The user's click lands on the invisible button.](figures/clickjack-layers.svg "The user sees the site's button; the click lands on the attacker's invisible button on top.")

### Defences

The defences stop another site from using the page in a frame.

- **Frame busting**: a script in the page checks whether the page is the top window of its tab. If it is not, the script moves the top window to the page's own address, so the page fills the tab and nothing can lie over it. But the script runs in the user's browser, inside a frame that the attacker's page created, so, as SEED notes, settings on the attacker's page can get around it.
- **Response headers**: the site's server sends a header with the page that tells the browser which sites may show it in a frame. The browser applies the rule before it shows the page, and nothing on the framing page can turn it off. `X-Frame-Options` is the older header. The newer one is `Content-Security-Policy`, whose `frame-ancestors` directive lists the sites that may frame the page.

### Key terms

- **Clickjacking**: tricking a user into clicking something other than what they see, by layering pages.
- **iframe**: an HTML element that shows one page inside another.
- **Stacking order**: the order in which the browser draws overlapping boxes; the topmost box under the pointer takes a click.
- **Frame busting**: a script in a page that takes the top window to the page when another page frames it.
- **X-Frame-Options**: an older HTTP response header that tells the browser whether a page may be shown in a frame.
- **frame-ancestors**: the Content Security Policy directive that lists which sites may show a page in a frame.

### Check yourself

```question
Your page at `http://games.example` shows `http://maps.example` in a frame. Can your page's script read the street names in the map? Can your page put a box over the frame?
---
It cannot read them: the frame has another origin, so the same-origin policy keeps its content from your scripts. But your page controls its own layout, so it can place, size and cover the frame as it likes. Clickjacking needs no more than that.
```

```question
A quiz site shows a big Next button. Over it, the site lays a frame of a video site's Subscribe page, fully transparent, with the Subscribe button exactly over Next. What happens when you click Next?
---
The frame is on top, so your click goes into it and presses the video site's real Subscribe button. You saw only the quiz, so you do not know what you clicked. This is a hidden site over a decoy.
```

```question
A news site wants its pages framed by its own pages only. What should it use, and why not a script alone?
---
A response header that lets only its own origin frame its pages: `Content-Security-Policy: frame-ancestors 'self'`, or the older `X-Frame-Options: SAMEORIGIN`. The browser enforces a header before it shows the page. A script runs inside a frame that the other site controls, so it can be circumvented.
```
