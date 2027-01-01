Now see how websites use public-key certificates to secure web browsing: set up an HTTPS website in Apache with your certificate. Apache supports HTTPS, so you only need to configure it, so that it knows where to get the private key and the certificates. This machine already has an HTTPS site for `bank32.com`; follow it as an example.

An Apache server can host several websites at once. For each, it needs to know the directory where the website's files are stored. A site's `VirtualHost` entry, in a file in `/etc/apache2/sites-available`, says this. The file `bank32_apache_ssl.conf` holds this entry (a copy is in `~/lab/volumes`):

```
<VirtualHost *:443>
    DocumentRoot /var/www/bank32
    ServerName www.bank32.com
    ServerAlias www.bank32A.com
    ServerAlias www.bank32B.com
    DirectoryIndex index.html
    SSLEngine On
    SSLCertificateFile    /certs/bank32.crt    (1)
    SSLCertificateKeyFile /certs/bank32.key    (2)
</VirtualHost>
```

It sets up the HTTPS site `https://www.bank32.com` (port `443` is the default HTTPS port). `ServerName` gives the website's name, and `DocumentRoot` says where its files are stored. With the `ServerAlias` entries, the website can have other names. Lines (1) and (2) tell Apache where the server certificate and the private key are: in the `/certs` folder.

> **Note:** Apache runs on this machine. Change its site file, `/etc/apache2/sites-available/bank32_apache_ssl.conf`, and the files in `/certs` in place with `sudo`. The `#` prompt in the commands below means root: run them with `sudo`, as in `sudo service apache2 start`.

For the website to work, Apache's `ssl` module must be enabled, and so must the site. These commands do it; they have already been run on this machine:

```console
# a2enmod ssl                 // Enable the SSL module
# a2ensite bank32_apache_ssl  // Enable the sites described in this file
```

### Starting the Apache server

Apache is not started automatically, because you need to type the password that unlocks the private key. Start it with the first of these commands:

```console
// Start the server
# service apache2 start

// Stop the server
# service apache2 stop

// Restart a server
# service apache2 restart
```

When Apache starts, it loads the private key of each HTTPS site. `bank32`'s key is encrypted, so Apache asks you to type the password to decrypt it: `dees`. Once everything is set up properly, you can browse the website, and all the traffic between the browser and the server is encrypted.

### Your own HTTPS site

Your certificate is for `www.bank32.com`, the name the site above already uses. So make that site serve your certificate in place of the example one:

1. Copy your `server.crt` and `server.key` into `/certs` with `sudo`.
2. In the site file `/etc/apache2/sites-available/bank32_apache_ssl.conf`, change the `SSLCertificateFile` and `SSLCertificateKeyFile` lines to point to your `server.crt` and `server.key` (edit it with `sudo nano`).
3. Restart Apache, and type your key's passphrase when it asks (`dees`).
4. Visit your web server, with `https` at the start of the URL, not `http`.

> **Questions:** What happens when you visit your site? You will most likely not succeed: why not? (SEED leaves the reasons for you to work out.)

Then fix the problem, and visit your HTTPS website again.

> **Note:** There is no browser here. Visit the site with `curl`, and see what Apache sends with `openssl s_client -connect 10.9.0.80:443 -servername <name>`. `curl --cacert FILE` makes that `curl` command trust the CA certificates in `FILE` instead of the machine's. To make the whole machine trust a CA certificate, copy it to `/usr/local/share/ca-certificates` and run `sudo update-ca-certificates`. As in SEED, why the visit fails, and what to give these tools, is up to you.

> **Differs from SEED:** SEED runs Apache in a container, shares a folder with it, and uses Firefox. Here Apache runs on this machine and there is no browser, so SEED's paragraph on the shared folder and its steps for loading a certificate into Firefox are left out.

> **Check:** the Check passes when Apache, on `10.9.0.80:443`, gives for the first DNS name in your `server.crt` a certificate that verifies against your own CA's `ca.crt` for that host name. Apache must be running: do not stop it or move its files while the Check runs.
