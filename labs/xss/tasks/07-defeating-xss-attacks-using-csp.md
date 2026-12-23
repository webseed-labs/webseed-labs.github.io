The fundamental problem of the XSS vulnerability is that HTML allows JavaScript code to be mixed with data. Therefore, to fix this fundamental problem, we need to separate code from data. There are two ways to include JavaScript code inside an HTML page, one is the inline approach, and the other is the link approach. The inline approach directly places code inside the page, while the link approach puts the code in an external file, and then links to it from inside the page.

The inline approach is the culprit of the XSS vulnerability, because browsers do not know where the code originally comes from: is it from the trusted web server or from untrusted users? Without such knowledge, browsers do not know which code is safe to execute, and which one is dangerous. The link approach provides a very important piece of information to browsers, that is, where the code comes from. Websites can then tell browsers which sources are trustworthy, so browsers know which piece of code is safe to execute. Although attackers can also use the link approach to include code in their input, they cannot place their code in those trustworthy places.

How websites tell browsers which code source is trustworthy is achieved using a security mechanism called Content Security Policy (CSP). This mechanism is specifically designed to defeat XSS and ClickJacking attacks. It has become a standard, which is supported by most browsers nowadays. CSP not only restricts JavaScript code, it also restricts other page contents, such as limiting where pictures, audio, and video can come from, as well as restricting whether a page can be put inside an iframe or not (used for defeating ClickJacking attacks). Here, we will only focus on how to use CSP to defeat XSS attacks.

### Experiment website setup

To conduct experiments on CSP, we will set up several websites. There is a file called `apache_csp.conf` in `/etc/apache2/sites-available`. It defines five websites, which share the same folder, `/var/www/csp`, but they will use different files in this folder. The `example60` and `example70` sites are used for hosting JavaScript code. The `example32a`, `example32b`, and `example32c` are the three websites that have different CSP configurations. Details of the configuration will be explained later.

**Changing the configuration file.** In the experiment, you need to modify this Apache configuration file (`apache_csp.conf`). Edit it with `sudo`, for example `sudo nano /etc/apache2/sites-available/apache_csp.conf`. After making changes, you need to restart the Apache server for the changes to take effect:

```
$ sudo apache2ctl graceful
```

> **Note:** If Apache does not take your change, `sudo apache2ctl configtest` says what is wrong with the file. If Apache cannot read your edited `apache_csp.conf` when the lab starts, the lab keeps it as `apache_csp.conf.broken`, next to it, and puts SEED's file back, so that the sites still run; a note at the top of the file and Check 7 say so. SEED's original files are in `~/lab` (`~/lab/apache_csp.conf` and `~/lab/csp`).

**DNS setup.** `/etc/hosts` already maps the five names to `10.9.0.5`, the address of the web server.

### The web page for the experiment

The `example32(a|b|c)` servers host the same web page `index.html`, which is used to demonstrate how the CSP policies work. In this page, there are six areas, `area1` to `area6`. Initially, each area displays "Failed". The page also includes six pieces of JavaScript code, each trying to write "OK" to its corresponding area. If we can see OK in an area, that means the JavaScript code corresponding to that area has been executed successfully; otherwise, we would see Failed. There is also a button on this page. If it is clicked, a message will pop up, if the underlying JavaScript code gets triggered.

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

CSP is set by the web server as an HTTP header. There are two typical ways to set the header, by the web server (such as Apache) or by the web application. In this experiment, we will conduct experiments using both approaches.

**CSP configuration by Apache.** Apache can set HTTP headers for all the responses, so we can use Apache to set CSP policies. In our configuration, we set up three websites, but only the second one sets CSP policies (the lines marked by ■). With this setup, when we visit `example32b`, Apache will add the specified CSP header to all the responses from this site.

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

**CSP configuration by web applications.** For the third `VirtualHost` entry in our configuration file (marked by ●), we did not set up any CSP policy. However, instead of accessing `index.html`, the entry point of this site is `phpindex.php`, which is a PHP program. This program, listed below, adds a CSP header to the response generated from the program.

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

Please visit the following URLs in Firefox:

```
http://www.example32a.com
http://www.example32b.com
http://www.example32c.com
```

1. Describe and explain your observations when you visit these websites.
2. Click the button in the web pages from all the three websites, describe and explain your observations.
3. Change the server configuration on `example32b` (modify the Apache configuration), so Areas 5 and 6 display OK. Please include your modified configuration in the lab report.
4. Change the server configuration on `example32c` (modify the PHP code), so Areas 1, 2, 4, 5, and 6 all display OK. Please include your modified configuration in the lab report.
5. Please explain why CSP can help prevent Cross-Site Scripting attacks.

> **Differs from SEED:** SEED builds the sites into its web server's container image. Here they already run, with SEED's `apache_csp.conf` in `/etc/apache2/sites-available` and SEED's `csp` folder as `/var/www/csp`: there is no image to rebuild and no container to copy files into.

> **Check:** the Check opens `http://www.example32b.com` and `http://www.example32c.com` in a hidden tab of your Firefox. It passes when Areas 5 and 6 show OK on `example32b` (item 3) and Areas 1, 2, 4, 5 and 6 on `example32c` (item 4), while Area 3 still shows Failed on both, and both sites still send SEED's page and scripts unchanged.
