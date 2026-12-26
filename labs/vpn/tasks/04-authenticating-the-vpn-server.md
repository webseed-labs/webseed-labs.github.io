Before a VPN is set up, each end must check the other. The VPN client makes sure that the server is not a fraudulent one. The VPN server makes sure that the user may use the private network. In this task you make the client check the server; the server checks the client in Task 5.

Servers usually prove who they are with public-key certificates, as web servers do in HTTPS. The VPN server gets a certificate from a Certificate Authority (CA). When a client connects, the server uses the certificate to prove that it is the intended server. You could write an authentication protocol (such as TLS/SSL) from scratch, but OpenSSL does most of the work. Configure your TLS session properly, and OpenSSL makes the checks for you.

Server authentication makes three checks (see [Authenticating the server](#concepts-authenticating-the-server)):

- The server's certificate is valid.
- The server owns the certificate.
- The server is the intended server. If the user means to visit `example.com`, the server must be `example.com`, not another site.

Your `miniVPN` must work with VPN servers on different machines, so do not hardcode the VPN server's host name in the program. The user types it on the command line. That name is the user's intention: use it in the third check, and use it to find the server's IP address too. `hostname.c`, in your folder, shows how to get the IP address for a host name.

1. Make your own CA. The PKI Lab shows how to be a CA and issue a certificate.
2. Choose your server's name: include your last name in it, and do not use `vpnlabserver.com`. Issue the server a certificate for that name with your CA.
3. Add the name, with the server's address `10.9.0.11`, to `/etc/hosts`, so that `client` can resolve it. The file is shared by all the hosts: edit it in `seed@VM` with `sudo`.
4. Give the client your CA's certificate. A client that verifies a server needs the certificate of the CA that issued the server's certificate. OpenSSL finds CA certificates in a folder by the hash of their subject field. Save the certificate in a folder, and create a symbolic link to it (or rename it) named with the hash of its subject:

   ```
   $ openssl x509 -in ca.crt -noout -subject_hash
   (a hash is printed)

   $ ln -s ca.crt HASH.0
   ```

5. Configure your client's TLS session to make the three checks, with the name from the command line.
6. Try both outcomes of the third check: a successful authentication, where the server is the intended server, and a failed one, where it is not. For the second, try a name that leads to `10.9.0.11` but is not the one in the certificate: `/etc/hosts` already has `server`.

> **Questions:** Which lines of your code carry out each of the three checks? What does your client do when the third one fails?

> **Differs from SEED:** SEED's example of talking to Google's real server (`./tlsclient www.google.com 443`) is left out, because there is no Internet.
