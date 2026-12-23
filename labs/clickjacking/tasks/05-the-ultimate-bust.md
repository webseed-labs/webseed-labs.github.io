As we saw in the previous Task, front-end defenses such as frame busting can be directly circumvented by other front-end settings on the attacker's webpage and are therefore not sufficient to prevent clickjacking. To prevent clickjacking attacks more comprehensively, we need to set up back-end (i.e. server-side) defenses. Modern websites can cooperate with common browsers to provide such defenses.

The front-end attacks presented in previous Tasks all rely on the ability of an attacker's webpage code (running in a victim user's browser) to fetch a benign website's content before the benign webpage code has a chance to execute any front-end defenses.

To block this capability, special HTTP headers have been created that specify to browsers the circumstances under which a website's content should or should not be loaded. By providing one of these HTTP headers with its response to a request for content, the website can instruct browsers to only display the content according to specific matching rules designed to exclude clickjacking attack scenarios. These headers are not part of the official HTTP specification, but are processed by many common browsers.

One such header is called "X-Frame-Options", and a newer, more popular one is called "Content-Security-Policy". This header can include a diverse set of key-value directives to implement a site's Content Security Policy (CSP) with the intention of stopping many common attacks while preserving the desired content-sharing behavior of the site. The CSP header directive relevant for preventing clickjacking is "frame-ancestors", which specifies the valid parents that may embed a page in a frame.

You can read more about the XFO attribute [here](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Frame-Options), and more about CSPs [here](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP).

**Modify the defender's response headers.** Open the Apache configuration file for the defender's website (`/etc/apache2/sites-available/apache_defender.conf`). Uncomment the lines that specify the HTTP response headers served with the page, and substitute appropriate text in order to prevent the clickjacking attack. Specifically, set the X-Frame-Options (XFO) header to the value `"DENY"` and the Content-Security-Policy (CSP) header to contain the directive `"frame-ancestors 'none' "`.

**Hint.** Because you are making a change to the server's configuration, you will need to restart Apache for the change to take effect: `sudo apache2ctl graceful`.

> **Note:** Edit the file with `sudo`, for example `sudo nano /etc/apache2/sites-available/apache_defender.conf`. If Apache does not take your change, `sudo apache2ctl configtest` says what is wrong with the file. Firefox's Network panel (Developer Tools) shows the headers a page came with, and so does `curl -I http://www.cjlab.com/` in the `seed@VM` tab. Export saves `~/lab`, not this file: copy it there if you hand it in. If Apache cannot read your edited file when the lab starts, the lab keeps it as `apache_defender.conf.broken`, next to it, and puts SEED's file back, so that the sites still run; a note at the top of the file and Check 5 say so.

> **Questions:**
>
> 10. What is the X-Frame-Options HTTP header attribute, and why is it set to "DENY" to prevent the attack?
> 11. What is the Content-Security-Policy header attribute, and why is it set to "frame-ancestors 'none'" to prevent the attack?
> 12. What happens when you navigate to the attacker's site after modifying each response header (one at a time)? What do you see when you click the button?

**Learn more.** There are other ways to perform clickjacking besides the one explored in this lab, and many possible malicious consequences beyond the ones suggested here. To learn more about clickjacking, visit the Open Web Application Security Project (OWASP) page on Clickjacking [here](https://owasp.org/www-community/attacks/Clickjacking).

> **Differs from SEED:** SEED edits the file in the defender's image folder and rebuilds and restarts the containers. Here you edit the one in `/etc/apache2/sites-available` and run `sudo apache2ctl graceful`.

> **Check:** the Check asks the defender's site for `http://www.cjlab.com/` with `curl` and wants SEED's page with X-Frame-Options `DENY` and a Content-Security-Policy whose `frame-ancestors` directive is `'none'`. Then it opens the Checks' own page, `http://www.cjlab-attacker.com/webseed-check/frame.html`, in a hidden tab of your Firefox, and passes when Firefox refused to show the defender's page in its frame. With the headers in place, Checks 2 to 4 fail: that is the point of this task.
