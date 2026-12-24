In this task you see how websites use public-key certificates to secure web browsing. You set up an HTTPS website based on Apache. Apache supports the HTTPS protocol. To create an HTTPS website, you only need to configure Apache, so it knows where to get the private key and the certificates. This machine already has an HTTPS site for `bank32.com`. Follow this example to set up your own HTTPS site.

An Apache server can host several websites at the same time. It needs to know the directory where a website's files are stored. This is set in its `VirtualHost` file, in the `/etc/apache2/sites-available` directory. The file `bank32_apache_ssl.conf` contains this entry (a copy is in `~/lab/volumes`):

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

The example sets up the HTTPS site `https://www.bank32.com` (port `443` is the default HTTPS port). The `ServerName` entry gives the name of the website, and the `DocumentRoot` entry says where the website's files are stored. With the `ServerAlias` entries, the website can have different names. Provide two alias entries for your own site too.

You also need to tell Apache where the server certificate (line 1) and the private key (line 2) are. They are in the `/certs` folder.

> **Note:** Apache runs on this machine. Change its site file, `/etc/apache2/sites-available/bank32_apache_ssl.conf`, and the files in `/certs` in place with `sudo`. The `#` prompt in the commands below means root: run them with `sudo`, as in `sudo service apache2 start`.

To make the website work, Apache's `ssl` module must be enabled, and so must the site. The commands are below. They are already run on this machine.

```console
# a2enmod ssl                 // Enable the SSL module
# a2ensite bank32_apache_ssl  // Enable the sites described in this file
```

### Starting the Apache server

Apache is not started automatically, because you need to type the password to unlock the private key. Run this command to start the server (related commands are listed too):

```console
// Start the server
# service apache2 start

// Stop the server
# service apache2 stop

// Restart a server
# service apache2 restart
```

When Apache starts, it loads the private key of each HTTPS site. Our private key is encrypted, so Apache asks you to type the password to decrypt it. The password used for `bank32` is `dees`. Once everything is set up properly, you can browse the website, and all the traffic between the browser and the server is encrypted.

Use the example as a guide to set up an HTTPS server for your website. Describe the steps that you take, the contents that you add to Apache's configuration file, and show that you can visit the HTTPS site.

### Browsing the website

Visit your web server (use `https` at the beginning of the URL, not `http`).

> **Questions:** Describe and explain your observations. Most likely, you will not succeed. This is because ... (SEED leaves the reasons out; explain them in your report).

Fix the problem and show that you can visit the HTTPS website.

> **Note:** There is no browser here. Visit the site with `curl`, and see what Apache sends with `openssl s_client -connect 10.9.0.80:443 -servername <name>`. `curl --cacert FILE` makes that `curl` command trust the CA certificates in `FILE` instead of the machine's. To make the whole machine trust a CA certificate, copy it to `/usr/local/share/ca-certificates` and run `sudo update-ca-certificates`. As in SEED, why the visit fails, and what to give these tools, is up to you.

> **Differs from SEED:** SEED runs Apache in a container, shares a folder with it, and uses Firefox. Here Apache runs on this machine and there is no browser, so SEED's paragraph on the shared folder and its steps for loading a certificate into Firefox are left out.

> **Check:** the Check passes when Apache, on `10.9.0.80:443`, gives for the first DNS name in your `server.crt` a certificate that verifies against your own CA's `ca.crt` for that host name. Apache must be running: do not stop it or move its files while the Check runs.
