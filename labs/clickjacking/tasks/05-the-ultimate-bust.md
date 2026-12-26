Task 4 showed that settings on the attacker's page can get around front-end defenses such as frame busting, so these are not enough to prevent clickjacking. Back-end (server-side) defenses, which modern websites and common browsers provide together, do more.

The attacks of the earlier tasks all rely on one ability: the attacker's page, running in the victim's browser, fetches the benign site's content before the benign page's code can run any front-end defense. Special HTTP response headers take that away. With its response, a site tells the browser when its content may be shown, by rules that exclude clickjacking. These headers are not part of the official HTTP specification, but many common browsers process them ([Defences](#concepts-defences)):

- "X-Frame-Options" (XFO), the older one.
- "Content-Security-Policy" (CSP), the newer and more popular one. Its key-value directives make up a site's Content Security Policy, which aims to stop many common attacks while keeping the content sharing the site wants. Its directive against clickjacking is "frame-ancestors", which lists the valid parents that may embed the page in a frame.

MDN has more on [the XFO header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Frame-Options) and on [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP).

1. Open the defender's Apache configuration file, `/etc/apache2/sites-available/apache_defender.conf`.
2. Uncomment the lines for the HTTP response headers served with the page, and fill them in to prevent the attack. Set the X-Frame-Options header to the value `"DENY"`, and the Content-Security-Policy header to contain the directive `"frame-ancestors 'none' "`. Add them one at a time, to see what each one does.
3. After each change, restart Apache so that it takes effect: `sudo apache2ctl graceful`. Then open the attacker's site, and click its button.

> **Note:** Edit the file with `sudo`, for example `sudo nano /etc/apache2/sites-available/apache_defender.conf`. If Apache does not take your change, `sudo apache2ctl configtest` says what is wrong with the file. Firefox's Network panel (Developer Tools) shows the headers a page came with, and so does `curl -I http://www.cjlab.com/` in the `seed@VM` tab. Export saves `~/lab`, not this file: copy it there to export it too. If Apache cannot read your edited file when the lab starts, the lab keeps it as `apache_defender.conf.broken`, next to it, and puts SEED's file back, so that the sites still run; a note at the top of the file and Check 5 say so.

> **Questions:**
>
> 10. What is the X-Frame-Options HTTP header, and why does setting it to "DENY" prevent the attack?
> 11. What is the Content-Security-Policy header, and why does setting it to "frame-ancestors 'none'" prevent the attack?
> 12. What happens when you navigate to the attacker's site after adding each response header (one at a time)? What do you see when you click the button?

**Learn more.** Clickjacking can be done in other ways than this lab's, with many other harmful consequences. The Open Web Application Security Project (OWASP) has a page on [Clickjacking](https://owasp.org/www-community/attacks/Clickjacking).

> **Differs from SEED:** SEED edits the file in the defender's image folder and rebuilds and restarts the containers. Here you edit the one in `/etc/apache2/sites-available` and run `sudo apache2ctl graceful`.

> **Check:** the Check asks the defender's site for `http://www.cjlab.com/` with `curl` and wants SEED's page with X-Frame-Options `DENY` and a Content-Security-Policy whose `frame-ancestors` directive is `'none'`. Then it opens the Checks' own page, `http://www.cjlab-attacker.com/webseed-check/frame.html`, in a hidden tab of your Firefox, and passes when Firefox refused to show the defender's page in its frame. With the headers in place, Checks 2 to 4 fail: that is the point of this task.
