XSS works because HTML lets JavaScript code mix with data. The fix is to separate code from data. A page can include JavaScript in two ways: inline, with the code in the page itself, or by link, with the code in an external file.

Inline code is the culprit. The browser cannot tell whether it came from the trusted web server or from an untrusted user, so it cannot tell safe code from dangerous code. A link tells the browser where the code comes from, and the site can then tell the browser which sources it trusts. Attackers can link to code too, but they cannot put their code in those trusted places.

Content Security Policy (CSP) is how a site tells the browser which sources it trusts. It is designed to defeat XSS and clickjacking, and most browsers now support the standard. Besides scripts, it can limit where pictures, audio and video come from, and whether a page can be put inside an iframe (which defeats clickjacking). This task uses CSP only against XSS.

### Experiment website setup

`apache_csp.conf`, in `/etc/apache2/sites-available`, defines five websites. They share the folder `/var/www/csp`, but use different files in it. The `example60` and `example70` sites host JavaScript code. `example32a`, `example32b` and `example32c` are three sites with different CSP configurations, explained below.

**Changing the configuration file.** You will change `apache_csp.conf`. Edit it with `sudo`, for example `sudo nano /etc/apache2/sites-available/apache_csp.conf`. Then restart Apache, so that your changes take effect:

```
$ sudo apache2ctl graceful
```

> **Note:** If Apache does not take your change, `sudo apache2ctl configtest` says what is wrong with the file. If Apache cannot read your edited `apache_csp.conf` when the lab starts, the lab keeps it as `apache_csp.conf.broken`, next to it, and puts SEED's file back, so that the sites still run; a note at the top of the file and Check 7 say so. SEED's original files are in `~/lab` (`~/lab/apache_csp.conf` and `~/lab/csp`).

**DNS setup.** `/etc/hosts` already maps the five names to `10.9.0.5`, the address of the web server.

### The web page for the experiment

The `example32(a|b|c)` servers host the same page, `index.html`, which shows how CSP policies work. It has six areas, `area1` to `area6`, each showing "Failed" at first, and six pieces of JavaScript code, each of which writes "OK" in its area. So an area that shows OK means its code ran. The page also has a button, which pops up a message if its JavaScript code runs.

```html
<html>
<h2 >CSP Experiment</h2>
<p>1. Inline: Nonce (111-111-111): <span id='area1'>Failed</span></p>
<p>2. Inline: Nonce (222-222-222): <span id='area2'>Failed</span></p>
<p>3. Inline: No Nonce: <span id='area3'>Failed</span></p>
<p>4. From self: <span id='area4'>Failed</span></p>
<p>5. From www.example60.com: <span id='area5'>Failed</span></p>
<p>6. From www.example70.com: <span id='area6'>Failed</span></p>
<p>7. From button click:
      <button onclick="alert('JS Code executed!')">Click me</button></p>

<script type="text/javascript" nonce="111-111-111">
document.getElementById('area1').innerHTML = "OK";
</script>

<script type="text/javascript" nonce="222-222-222">
document.getElementById('area2').innerHTML = "OK";
</script>

<script type="text/javascript">
document.getElementById('area3').innerHTML = "OK";
</script>

<script src="script_area4.js"> </script>
<script src="http://www.example60.com/script_area5.js"> </script>
<script src="http://www.example70.com/script_area6.js"> </script>
</html>
```

### Setting CSP policies

CSP is an HTTP header that the server sends. Either the web server (such as Apache) or the web application can set it, and this experiment uses both.

**CSP configuration by Apache.** Apache can set HTTP headers for all responses, so it can set CSP policies. Of the three sites below, only the second sets a policy (the lines marked ■): Apache adds that CSP header to every response from `example32b`.

```
# Purpose: Do not set CSP policies
<VirtualHost *:80>
    DocumentRoot /var/www/csp
    ServerName www.example32a.com
    DirectoryIndex index.html
</VirtualHost>

# Purpose: Setting CSP policies in Apache configuration
<VirtualHost *:80>
    DocumentRoot /var/www/csp
    ServerName www.example32b.com
    DirectoryIndex index.html
    Header set Content-Security-Policy " \          ■
             default-src 'self'; \                  ■
             script-src 'self' *.example70.com \    ■
           "
</VirtualHost>

# Purpose: Setting CSP policies in web applications
<VirtualHost *:80>                                  ●
    DocumentRoot /var/www/csp
    ServerName www.example32c.com
    DirectoryIndex phpindex.php
</VirtualHost>
```

**CSP configuration by web applications.** The third `VirtualHost` entry (marked ●) sets no policy. But this site's entry point is not `index.html`: it is `phpindex.php`, a PHP program. The program, below, adds a CSP header to the response it generates.

```php
<?php
  $cspheader = "Content-Security-Policy:".
               "default-src 'self';".
               "script-src 'self' 'nonce-111-111-111' *.example70.com".
               "";
  header($cspheader);
?>

<?php include 'index.html';?>
```

> **Note:** The PHP program is `/var/www/csp/phpindex.php`: edit it with `sudo`. PHP uses a changed `phpindex.php` within two seconds.

### Lab tasks

1. Visit the three sites in Firefox:

   ```
   http://www.example32a.com
   http://www.example32b.com
   http://www.example32c.com
   ```

   What do you see on each site, and why?

2. Click the button on each of the three sites. What happens, and why?
3. Change the server configuration of `example32b` (its Apache configuration) so that Areas 5 and 6 display OK.
4. Change the server configuration of `example32c` (its PHP code) so that Areas 1, 2, 4, 5 and 6 all display OK.
5. Why can CSP help prevent cross-site scripting attacks? See [Defences](#concepts-defences).

> **Differs from SEED:** SEED builds the sites into its web server's container image. Here they already run, with SEED's `apache_csp.conf` in `/etc/apache2/sites-available` and SEED's `csp` folder as `/var/www/csp`: there is no image to rebuild and no container to copy files into.

> **Check:** the Check opens `http://www.example32b.com` and `http://www.example32c.com` in a hidden tab of your Firefox. It passes when Areas 5 and 6 show OK on `example32b` (item 3) and Areas 1, 2, 4, 5 and 6 on `example32c` (item 4), while Area 3 still shows Failed on both, and both sites still send SEED's page and scripts unchanged.
