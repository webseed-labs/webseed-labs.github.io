Clickjacking, also known as a "UI redress attack," is an attack that tricks a user into clicking on something they do not intend to when visiting a webpage, thus "hijacking" the click. In this lab, we will explore a common attack vector for clickjacking: the attacker creates a webpage that loads the content of a legitimate page but overlays one or more of its buttons with invisible button(s) that trigger malicious actions. When a user attempts to click on the legitimate page's buttons, the browser registers a click on the invisible button instead, triggering the malicious action.

**Example scenario.** Suppose an attacker acquires the domain `starbux.com` and creates a website with that URL. The site first loads the legitimate target website `starbucks.com` in an iframe element spanning the entire webpage, so that the malicious `starbux.com` website looks identical to the legitimate `starbucks.com` website. The attacker's site then places an invisible button on top of the 'Menu' button on the displayed `starbucks` page; the button triggers a 1-click purchase of the attacker's product on Amazon. If the user is logged on to Amazon when they try to click the legitimate button, the inadvertent click on the invisible button will make the unintended purchase without the user's knowledge or consent.

**Topic coverage.** This lab covers the following topics:

- Clickjacking attack
- Countermeasures: frame busting and HTTP headers
- Iframes and sandboxes
- JavaScript

## Lab environment

In this lab, we will use two websites. The first is the vulnerable homepage of the fictional business "Alice's Cupcakes", accessible at `http://www.cjlab.com`. The second is the attacker's malicious web site that is used for hijacking clicks intended for the Alice's Cupcakes page, accessible at `http://www.cjlab-attacker.com`. Both already run on this machine, at the addresses of SEED's two containers:

| Site | Address | What it serves |
|---|---|---|
| `www.cjlab.com` (the defender) | `10.9.0.5` | `/home/seed/lab/defender` |
| `www.cjlab-attacker.com` (the attacker) | `10.9.0.105` | `/home/seed/lab/attacker` |

`/etc/hosts` already maps the two names, as SEED's DNS setup asks:

```
10.9.0.5        www.cjlab.com
10.9.0.105      www.cjlab-attacker.com
```

**The defender's site.** The website for Alice's Cupcakes is hosted on an Apache web server. The website setup is in `/etc/apache2/sites-available/apache_defender.conf`. The configuration specifies the URL for the website and the folder where the web application code is stored. The configuration also contains placeholders for HTTP response headers returned by the server (commented out), which will be filled in during the course of the lab as a defense countermeasure.

```
<VirtualHost *:80>
    # WebSeed: the student's copy of SEED's defender folder (SEED mounts
    # Labsetup/defender at /var/www/defender in the defender's container).
    DocumentRoot /home/seed/lab/defender
    ServerName www.cjlab.com
    # WebSeed: the site also answers to its address, http://10.9.0.5/.
    ServerAlias 10.9.0.5
#    Header set <Header-name> "<value>";
#    Header set Content-Security-Policy " \
#             <directive> '<value>'; \
#           "
</VirtualHost>
```

The site serves the folder `~/lab/defender` (that is, `/home/seed/lab/defender`), so any file you modify in that folder is seen as modified by the defender's web server at once.

**The attacker's site.** The attacker's website is also hosted on Apache. Its setup is in `/etc/apache2/sites-available/apache_attacker.conf`, which is SEED's with two additions: it also answers at `http://10.9.0.105/` (`ServerAlias`), and it serves the Checks' own page, below (`Alias`):

```
<VirtualHost *:80>
    ServerName www.cjlab-attacker.com
    # WebSeed: the site also answers to its address, http://10.9.0.105/.
    ServerAlias 10.9.0.105
    # WebSeed: the student's copy of SEED's attacker folder (SEED mounts
    # Labsetup/attacker at /var/www/attacker in the attacker's container).
    DocumentRoot "/home/seed/lab/attacker"
    DirectoryIndex attacker.html
    # WebSeed: the Checks' own page, which frames the defender's site, from a
    # folder only root can change (lib/webseed-clickjacking.conf).
    Alias /webseed-check/ /var/www/clickjacking-check/
</VirtualHost>
```

The site serves the folder `~/lab/attacker`, so any file you modify in that folder is seen as modified by the attacker's web server at once.

**Important note.** Any time you make updates to the websites, you may need to clear the browser's cache (Ctrl+Shift+R reloads a page without it) for the change to be visible. A change to Apache's configuration needs `sudo apache2ctl graceful`.

**Test: defender.** Navigate to the page `http://www.cjlab.com` in Firefox (the Browser tab opens it). You should see a page for Alice's Cupcakes, a fictional local bakery. If the whole site does not fit in your window, use Ctrl + (minus key) and Ctrl + (plus key) to zoom out and in respectively until the site fits. Note that the header and footer buttons on the site are just placeholders and do not contain live links.

**Test: attacker.** Next, navigate to the page `http://www.cjlab-attacker.com`. You should see a single button which, when clicked, takes you to a page that tells you you've been hacked. In a real attack, this button could perform a variety of malicious actions.

The goal of the attacker is to overlay this button onto a view of the defender's webpage displayed on the attacker's site, so that a victim user will inadvertently click the malicious button when they think they are clicking a button on the defender's webpage.

**The Checks.** Checks 2 to 5 play the victim in hidden tabs of your Firefox, each with its own cookies and cache, 1280 by 720 pixels at 100% zoom: your own tabs are left alone, and a zoom you set in yours does not matter. Check 2 opens your attacker's page and clicks the Explore Menu button that the victim sees there. Checks 3 to 5 test the defender's countermeasures with the Checks' own page, `http://www.cjlab-attacker.com/webseed-check/frame.html`, which shows `http://www.cjlab.com/` in a plain frame and nothing else (only root can change it). Check 4 does both. Check 2 takes 7 to 13 seconds, Check 3 3 to 9 seconds and Check 4 10 to 18 seconds; Check 5 takes 4 to 6 seconds, and less than one while the headers are missing.

> **Differs from SEED:** SEED runs the two sites in two Docker containers. Here they run on this machine, with the containers' addresses, and there is nothing to build, start or restart: one Apache serves both sites, by name, and also answers at `http://10.9.0.5/` and `http://10.9.0.105/`. The sites serve `~/lab/defender` and `~/lab/attacker`, where SEED mounts its `Labsetup` folders; they serve the files there as they are (no PHP, symbolic links or `.htaccess` files), which is all the tasks need. Edit the defender's Apache configuration in `/etc/apache2/sites-available` with `sudo` (for example `sudo nano /etc/apache2/sites-available/apache_defender.conf`; `nano` and `vi` are installed), then run `sudo apache2ctl graceful` where SEED rebuilds and restarts the containers. Your edits stay when you stop the lab. Firefox is Firefox ESR 153; Task 3 says what WebSeed changes in it for that task. A zoom with Ctrl+- or Ctrl++ applies to its tab only, not to every tab of the site as on SEED's VM. The machine has no Internet, so the pages' links to Bootstrap and Google Fonts fail at once (WebSeed measured that they slow a page down by less than a second, so it leaves them in place): the pages use Firefox's own fonts and styles, look a little different from SEED's, and things sit at slightly different places (for example, without Bootstrap's styles a page keeps Firefox's default margin around its body). Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which blocks add-ons (none can be installed) and locks a few settings. The Check buttons are an extra: SEED has none.
