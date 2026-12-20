Before a VPN is established, the VPN client must authenticate the VPN server, making sure that the server is not a fraudulent one. On the other hand, the VPN server must authenticate the client (the user), making sure that the user has permission to access the private network. In this task you implement the server authentication; the client authentication is in the next task.

A typical way to authenticate servers is with public-key certificates. The VPN server first needs to get a public-key certificate from a Certificate Authority (CA). When a client connects to the VPN server, the server uses the certificate to prove it is the intended server. The HTTPS protocol uses this approach to authenticate web servers, ensuring that you are talking to the intended web server, not a fake one.

In this lab, `miniVPN` should use such a method to authenticate the VPN server. You could implement an authentication protocol (such as TLS/SSL) from scratch, but fortunately OpenSSL does most of the work for you. You just need to configure your TLS session properly, so OpenSSL can do the authentication automatically.

There are three important steps in server authentication: (1) verifying that the server certificate is valid, (2) verifying that the server is the owner of the certificate, and (3) verifying that the server is the intended server (for example, if the user intends to visit `example.com`, you need to ensure that the server is indeed `example.com`, not another site). Point out which lines of your code carry out these verifications. In your demonstration, show two different cases for the third verification: a successful server authentication where the server is the intended server, and a failed server authentication where the server is not the intended server.

**Note.** Your `miniVPN` program should be able to communicate with VPN servers on different machines, so you cannot hardcode the hostname of the VPN server in the program. The hostname needs to be typed in on the command line. This name represents the user's intention, so use it in the verification. Use it to find the IP address of the server too. The Guidelines section has a sample program that shows how to get the IP address for a given hostname (`hostname.c` in your folder).

**Server names and CAs.** Do not use `vpnlabserver.com` as your VPN server's name. Include your last name in the server name. Generate your own CA, to create your server certificate. The objective of this requirement is to differentiate students' work. A client that verifies a server needs the certificate of the CA that issued the server's certificate. OpenSSL finds CA certificates in a folder by the hash of the subject field: save the certificate in a folder, and create a symbolic link to it (or rename it) with the hash value generated from its subject:

```
$ openssl x509 -in ca.crt -noout -subject_hash
(a hash is printed)

$ ln -s ca.crt HASH.0
```

> **Differs from SEED:** The PKI Lab shows how to be a CA and issue a certificate; you do that here for your own server name. Add the name to `/etc/hosts` so `client` can resolve it: the file is shared by all the hosts, and you edit it in `seed@VM` with `sudo`. SEED's example of talking to Google's real server (`./tlsclient www.google.com 443`) is left out, because there is no Internet. This task has no Check.
