Public-key cryptography is the foundation of secure communication, but it is open to man-in-the-middle attacks when one side sends its public key to the other. A Public Key Infrastructure (PKI) solves this: a trusted Certificate Authority (CA) vouches for who owns a public key. In this lab you become a CA, issue a certificate for a web server, deploy it in Apache, and see how PKI defeats man-in-the-middle attacks, and what happens when the CA's key is stolen.

Your work folder is `~/lab/volumes` (`/home/seed/lab/volumes`). It holds `bank32_apache_ssl.conf`, a copy of the Apache site file for you to read, and this `README.md`. The web server is Apache, running on this machine at `10.9.0.80` as `www.bank32.com`. Its real files are `/etc/apache2/sites-available/bank32_apache_ssl.conf`, the site in `/var/www/bank32`, and the certificate and key in `/certs`. Change them with `sudo`. Apache is not running at first. As in SEED, you start it yourself and type the passphrase of the private key it loads, which is `dees` for `bank32`.

`openssl`, `curl` and `sudo` are installed. The machine has no Internet access and no web browser.

**DNS setup.** SEED uses `www.bank32.com` as the example, and tells you to use a different name for your own server. Unless your instructor gives you a name, use your last name and the year, such as `www.smith2020.com`. You do not need to own the domain. You map it to the server's address by adding it to `/etc/hosts` (the `www.bank32.com` entry is already there):

```
10.9.0.80   www.bank32.com
10.9.0.80   www.smith2020.com
```

> **Differs from SEED:** there are no containers and no browser. The web server runs on this machine, so you edit its files in place with `sudo` instead of copying them through the shared folder. You use `curl` and `openssl s_client` where SEED uses Firefox. To make `curl` trust your CA, use `curl --cacert ca.crt`. You can also copy the CA's certificate to `/usr/local/share/ca-certificates` and run `update-ca-certificates`. Task 5 uses `www.example.com`, mapped in `/etc/hosts`, because there is no real site to impersonate. The Check buttons are an extra: SEED has none. Each Check looks for your files by name (`ca.crt`, `server.csr`, `server.crt`) anywhere under `~/lab`.
