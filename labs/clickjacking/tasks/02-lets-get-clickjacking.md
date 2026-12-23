**Basic clickjacking attack.** Add code to the CSS specification of a "button" object given in `attacker.css` to make the malicious button in `attacker.html` invisible. Position the button so that it covers the "Explore Menu" button within the iframe added in the previous Task. There are a variety of ways to accomplish this Task; we recommend using the CSS attributes `margin-left`, `margin-top`, `color`, and `background-color`. When this Task is complete, you will have a functioning clickjacking attack.

> **Questions:**
>
> 2. How does the appearance of the attacker's site compare to that of the defender's site?
> 3. What happens when you click on the "Explore Menu" button on the attacker's site?
> 4. Describe an attack scenario in which the style of clickjacking implemented for this Task leads to undesirable consequences for a victim user.

> **Check:** the Check opens `http://www.cjlab-attacker.com/` in a hidden tab of your Firefox (1280 by 720 pixels, at 100% zoom, with its own cookies and cache) and, once the page has loaded, clicks the middle of the Explore Menu button where the victim sees it: where the defender's page, in a frame of your page, shows it.
>
> It passes when the victim saw the button there as it looks on the defender's own page, the click went to your page and not into the defender's page or a frame inside it (Firefox sends the Check's click where your own mouse click would go, and every page in the tab, frames included, tells the Check what it received), and it took the victim to `http://www.cjlab-attacker.com/hacked.html`. The page must stay put until the click: the Check opens it in a second tab too, where nobody clicks, and fails if it leaves there.
>
> Once the defender has a frame buster (Task 3), this Check fails until you defeat it (Task 4), and once the defender's site forbids framing (Task 5), it fails again: that is the point of those tasks.
