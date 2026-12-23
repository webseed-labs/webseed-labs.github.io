"Frame busting" is the practice of preventing a web page from being displayed within a frame, thus defending against the type of attack implemented in the previous Task. One way to bust frames is to include script code in the webpage source that prevents the site from being framed -- that is, it prevents other sites from opening the webpage in an iframe. In this Task we will add script code to the defender's webpage that ensures it is the topmost window on any page where it is being displayed, thus preventing buttons on an attacker's page from being overlaid on top of it.

**Write the frame-busting script.** Open the file `defender/index.html` (`~/lab/defender/index.html`), which contains code for the Alice's Cupcakes homepage. We would like to protect the homepage from clickjacking. Your task is to fill in the JavaScript method called `makeThisFrameOnTop()`. Your code should compare `window.top` and `window.self` to find out if the top window and the current site's window are the same object (as they should be). If not, use the [Location Object](https://developer.mozilla.org/en-US/docs/Web/API/Location) to set the location of the top window to be the same as the location of the current site's window. This should be a simple method and take no more than a few lines of code. Test it out and confirm that your script successfully stops the clickjacker.

**Reminder.** Remember that any time you make changes to one of the websites, you may need to clear the browser's cache and reload the page for the changes to take effect.

> **Questions:**
>
> 5. What happens when you navigate to the attacker's site now?
> 6. What happens when you click the button?

> **Differs from SEED:** Firefox ESR 153 does not let a page in a frame of another site move the top window unless the user has clicked in that frame (its "framebusting intervention"), so on its own it would block this frame buster: the attacker's page would stay as it is, and Firefox's console (Developer Tools) would say it blocked the navigation. SEED's Firefox had no such rule. WebSeed turns it off, so the task works as on SEED's VM: `dom.security.framebusting_intervention.enabled` is `false` in `about:config`, set again each time Firefox starts.

> **Check:** the Check opens the Checks' own page, `http://www.cjlab-attacker.com/webseed-check/frame.html`, which shows `http://www.cjlab.com/` in a frame and nothing else, in a hidden tab of your Firefox. It passes when, within four seconds after that page has loaded, the tab is on the defender's site: the defender's page, in the frame, took the top window to itself. Leave the headers of Task 5 out while you work on Tasks 3 and 4: with them, the defender's page never loads in a frame at all.
