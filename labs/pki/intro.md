### Files

Your work folder is `~/lab/volumes` (`/home/seed/lab/volumes`). It holds `bank32_apache_ssl.conf`, a copy of the Apache site file for you to read, and a `README.md`. `openssl`, `curl` and `sudo` are installed. The machine has no Internet access and no web browser.

### The web server

The web server is Apache, on this machine at `10.9.0.80`, serving `www.bank32.com`. Its real files are `/etc/apache2/sites-available/bank32_apache_ssl.conf`, the site in `/var/www/bank32`, and the certificate and key in `/certs`. Change them in place with `sudo`. Apache is not running at first. As in SEED, you start it yourself, with `sudo service apache2 start`, and type the passphrase of the private key it loads, which is `dees` for `bank32`.

There is no browser, so you visit sites with `curl` (`curl https://<name>`), and see the certificate Apache sends for a name with `openssl s_client -connect 10.9.0.80:443 -servername <name>`.

### DNS setup

This machine has no DNS server: a name is mapped to an address in `/etc/hosts`. The name you work with, `www.bank32.com`, is already mapped to the server:

```
10.9.0.80   www.bank32.com
```

Task 5 asks you to map a second name there yourself, with `sudo nano /etc/hosts`.

### The Checks

Tasks 1 to 4 and 6 have a Check button. Each Check looks for your files by name (`ca.crt`, `server.csr`, `server.crt`) anywhere under `~/lab`, and changes nothing. Checks 4 and 6 also connect to Apache on `10.9.0.80:443`, so Apache must be running. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** there are no containers and no browser. The web server runs on this machine, so you edit its files in place with `sudo` instead of copying them through the shared folder. You use `curl` and `openssl s_client` where SEED uses Firefox. SEED has you pick your own server name; here you use `www.bank32.com` throughout, the name this machine is set up for, so in Task 4 you point its existing site at your own certificate. Task 5 uses `www.example.com`, mapped in `/etc/hosts`, because there is no real site to impersonate. SEED does not ask for the file names and places that the Checks look for. The Check buttons are an extra: SEED has none.
