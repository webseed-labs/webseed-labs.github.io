When data crosses the Internet unprotected, others can read or change it. TLS, Transport Layer Security, is the standard that lets applications encrypt their data and detect tampering. Most web servers use HTTPS, which is built on TLS. In this lab you build a TLS client and a TLS server, test them, and join them into a simple HTTPS proxy. You then use the proxy to see what a man-in-the-middle can do when a trusted CA has been compromised.

The lab covers Public-Key Infrastructure (PKI), TLS, TLS programming, an HTTPS proxy, X.509 certificates with the Subject Alternative Name (SAN) extension, and man-in-the-middle attacks. It depends on the PKI lab. Do that lab first.

The lab's LAN is `10.9.0.0/24`. There are three machines, which are hosts (network namespaces, WebSeed's stand-in for containers):

- `client` at `10.9.0.5`
- `server` at `10.9.0.43`
- `proxy` at `10.9.0.143`

The tabs `client`, `server` and `proxy` give you a root shell on each. `seedsh HOST` opens one in any terminal, and `seedhosts` lists the hosts. Your first terminal, `seed@VM`, is SEED's VM: `10.9.0.1`, on the same LAN. It is the victim in Task 3.

Your files are in `~/lab/volumes` (`/home/seed/lab/volumes`). SEED shares this folder with all three machines, and so do we: in every host's terminal it is `/home/seed/lab/volumes`, so go there first. It holds `handshake.py` for Task 1, `server.py` for Task 2, and the folders `client-certs` and `server-certs`.

Three web sites stand in for the Internet: `www.example.com`, `www.example.org` and `www.example.net`. They run on this machine at `10.8.0.11`, `10.8.0.12` and `10.8.0.13`, and `/etc/hosts` maps their names to those addresses. `www.example.com` and `www.example.net` have certificates from one CA, and `www.example.org` has one from another. Both CAs' certificates are in `/etc/ssl/certs`, as the certificates of real CAs would be. `www.example.net` has a login form.

`openssl`, `curl`, `python3`, `tcpdump` and `sudo` are installed. To watch traffic, run `tcpdump` on the LAN's bridge from the first terminal, for example `sudo tcpdump -i seednet -n tcp port 443`. There is no web browser, and the machine has no Internet access.

> **Differs from SEED:** the machines are network namespaces, not containers, and they share one file system. The Internet sites SEED visits (`www.example.com` and others) are stand-ins on this machine, with certificates from two CAs made for the lab, so the lab works offline. There is no browser and no Wireshark: use `curl` and `openssl s_client` where SEED uses Firefox, and `tcpdump` where it uses Wireshark. SEED's `dig` and its real sites' addresses are replaced by the names in `/etc/hosts`. The Check buttons are an extra: SEED has none.
