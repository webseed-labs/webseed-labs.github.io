Before a VPN is set up, each end must check the other. The VPN client makes sure that the server is not a fraudulent one. The VPN server makes sure that the user may use the private network. In this task you make the client check the server; the server checks the client in Task 5.

Servers usually prove who they are with public-key certificates, as web servers do in HTTPS. The VPN server gets a certificate from a Certificate Authority (CA). When a client connects, the server uses the certificate to prove that it is the intended server. You could write an authentication protocol (such as TLS/SSL) from scratch, but OpenSSL does most of the work. Configure your TLS session properly, and OpenSSL makes the checks for you.

Server authentication makes three checks (see [Authenticating the server](#concepts-authenticating-the-server)):

- The server's certificate is valid.
- The server owns the certificate.
- The server is the intended server. If the user means to visit `example.com`, the server must be `example.com`, not another site.

Your `miniVPN` must work with VPN servers on different machines, so do not hardcode the VPN server's host name in the program. The user types it on the command line. That name is the user's intention: use it in the third check, and use it to find the server's IP address too. `hostname.c`, in your folder, shows how to get the IP address for a host name. It looks up `www.example.com`, which has no address here: put `server` in its place to try it.

1. Make your own CA. The PKI Lab shows how to be a CA and issue a certificate.
2. Choose your server's name: include your last name in it, and do not use `vpnlabserver.com`. Issue the server a certificate for that name with your CA. These commands, in `~/lab/volumes`, do steps 1 and 2 for a server named `vpn.example.com`: put your server's name in its place.

   ```
   // The CA's private key and certificate
   openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=My VPN CA" -keyout ca.key -out ca.crt

   // The server's private key, and a request for a certificate
   openssl req -newkey rsa:2048 -nodes -subj "/CN=vpn.example.com" -keyout server.key -out server.csr

   // The server's certificate, signed by the CA
   openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -out server.crt
   ```

3. Add the name, with the server's address `10.9.0.11`, to `/etc/hosts`, so that `client` can resolve it. The file is shared by all the hosts: edit it in `seed@VM` with `sudo`.
4. Give the client your CA's certificate. A client that verifies a server needs the certificate of the CA that issued the server's certificate. OpenSSL finds CA certificates in a folder by the hash of their subject field. Save the certificate in a folder, and create a symbolic link to it (or rename it) named with the hash of its subject:

   ```
   $ mkdir ~/lab/volumes/ca
   $ cp ~/lab/volumes/ca.crt ~/lab/volumes/ca/
   $ cd ~/lab/volumes/ca
   $ openssl x509 -in ca.crt -noout -subject_hash
   (a hash is printed)

   $ ln -s ca.crt $(openssl x509 -in ca.crt -noout -subject_hash).0
   ```


5. Configure your client's TLS session to make the three checks, with the name from the command line. Before `SSL_connect()`, three calls set them up: [`SSL_CTX_load_verify_locations()`](https://docs.openssl.org/3.5/man3/SSL_CTX_load_verify_locations/) says where the CA certificates are, [`SSL_CTX_set_verify()`](https://docs.openssl.org/3.5/man3/SSL_CTX_set_verify/) says what to do when a check fails, and [`SSL_set1_host()`](https://docs.openssl.org/3.5/man3/SSL_set1_host/) says which name to expect.

6. Try both outcomes of the third check: a successful authentication, where the server is the intended server, and a failed one, where it is not. For the second, try a name that leads to `10.9.0.11` but is not the one in the certificate: `/etc/hosts` already has `server`.

> **Questions:** Which lines of your code carry out each of the three checks? What does your client do when the third one fails?

> **Differs from SEED:** SEED's example of talking to Google's real server (`./tlsclient www.google.com 443`) is left out, because there is no Internet.
