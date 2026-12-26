Now defend Alice's site. Frame busting keeps a page from being shown in another site's frame, and so stops the attack of Task 2 ([Defences](#concepts-defences)). Here a script in the defender's page makes sure the page is the topmost window wherever it is shown, so no attacker's button can lie over it.

`~/lab/defender/index.html` holds the code of the Alice's Cupcakes homepage. Fill in its JavaScript function `makeThisFrameOnTop()`. Your code compares `window.top` and `window.self` to find out whether the top window and the page's own window are the same object, as they should be. If not, it uses the [Location Object](https://developer.mozilla.org/en-US/docs/Web/API/Location) to set the top window's location to the page's own location. It takes only a few lines.

Then open the attacker's site again, with Ctrl+Shift+R to skip the cache, and confirm that your script stops the clickjacker.

> **Questions:**
>
> 5. What happens when you navigate to the attacker's site now?
> 6. What happens when you click the button?

> **Differs from SEED:** Firefox ESR 153 does not let a page in a frame of another site move the top window unless the user has clicked in that frame (its "framebusting intervention"), so on its own it would block this frame buster: the attacker's page would stay as it is, and Firefox's console (Developer Tools) would say it blocked the navigation. SEED's Firefox had no such rule. WebSeed turns it off, so the task works as on SEED's VM: `dom.security.framebusting_intervention.enabled` is `false` in `about:config`, set again each time Firefox starts.

> **Check:** the Check opens the Checks' own page, `http://www.cjlab-attacker.com/webseed-check/frame.html`, which shows `http://www.cjlab.com/` in a frame and nothing else, in a hidden tab of your Firefox. It passes when, within four seconds after that page has loaded, the tab is on the defender's site: the defender's page, in the frame, took the top window to itself. Leave the headers of Task 5 out while you work on Tasks 3 and 4: with them, the defender's page never loads in a frame at all.
