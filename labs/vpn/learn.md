In this lab you build `miniVPN`, a simple VPN for Linux, in C. A Virtual Private Network (VPN) creates a private scope of communication, or a secure extension of a private network, across an insecure network such as the Internet. VPNs can be built on IPsec or on TLS; `miniVPN` uses TLS. It is simple, but it has the essential elements of a VPN.

This lab is a programming project: a few hundred lines of C. Finish the PKI and TLS labs first. If tunnels are new to you, do the VPN Tunneling Lab too: it builds the same tunnel in small steps, in Python. If you only want the tunnel, without the cryptography, that lab is enough.

### What a VPN provides

A VPN lets a computer outside a private network, such as a laptop at home, use that network as if it were plugged in. It does this with a tunnel. The laptop's packet for a host inside becomes the data of an outer packet, addressed to a VPN server at the network's edge. The server takes the inner packet out and sends it on.

On Linux, a VPN program such as `miniVPN` can sit behind a TUN interface, a virtual network interface. The kernel routes IP packets to the interface, which passes them to the program, and the program writes packets back.

A tunnel alone protects nothing: anyone on the path can read, change, replay or inject packets. A VPN adds confidentiality, integrity, and authentication of both ends.

### TLS for the tunnel

TLS (Transport Layer Security) normally runs over TCP. It starts with a handshake: the server sends its certificate, and the two ends use public-key cryptography to agree on secret keys for this session only.

Then everything goes in TLS records: a short header in the clear (type, version and length), then the protected data. The data is encrypted, for confidentiality. It also carries a message authentication code (MAC), a check value that only holders of the session keys can compute, for integrity. Each end counts the records, and the count goes into the check, so a changed, replayed or reordered record is rejected.

### Authenticating the server

A certificate binds a name, such as `vpn.example.com`, to a public key. A certificate authority (CA) checks who owns the name, then signs the certificate with its own private key. Clients keep the certificates of the CAs they trust.

Anyone can copy a certificate, so a client checks three things:

- **It is valid**: a CA the client trusts signed it, and it is within its validity period.
- **The server owns it**: in the handshake, the server uses the matching private key, which only the owner has.
- **It is the intended server**: its name is the one the user asked for.

### Authenticating the client

The server must also know that the user may use the private network. A common way is a user name and password, sent inside TLS after the client has checked the server, so only the real server sees them.

Linux keeps password hashes in `/etc/shadow`, which ordinary users cannot read. Each hash is made with a salt, a random value stored with it. To check a password, the server hashes it with the same salt and compares the results.

![A VPN client, a VPN server and a host on the private network behind it. The server sends its certificate. Inside the TLS tunnel, the client sends a user name and password, then IP packets flow to and from the host.](figures/vpn-tls.svg "TLS protects the tunnel across the Internet, and each end proves who it is.")

### Serving several clients

A VPN server usually serves many clients, each with its own TLS session and keys. A common design forks a child process for each. Packets from a tunnel are simple: the child writes them to the TUN interface. Packets from the private network all arrive at the one TUN interface. So the server must decide which tunnel each belongs to, and hand it to that tunnel's process, for example through a pipe.

Each process then waits for more than one input. A blocking `read()` waits on one; `select()` waits on several file descriptors at once, and says which are ready.

### Key terms

- **Tunnel**: carrying packets as the data of other packets, between two end points.
- **TUN interface**: a virtual network interface that passes IP packets to and from a program.
- **Message authentication code (MAC)**: a check value, computed with a secret key, that shows data was not changed.
- **Certificate authority (CA)**: an organisation that signs certificates, binding names to public keys.
- **Salt**: a random value stored with a password hash, so that equal passwords give different hashes.

### Check yourself

```question
A guest on hotel Wi-Fi uses her company's TLS VPN. Someone else on the Wi-Fi captures her VPN traffic. What can they learn?
---
Her address, the VPN server's address, and when and how much data flows. They cannot read the inner packets, not even which company hosts she uses, and cannot change them unnoticed.
```

```question
Mallory copies the certificate of `bank.example`, which a trusted CA signed, and her server sends it to clients. Why does her server still fail the client's checks?
---
A certificate is public, so a copy proves nothing. In the handshake the server must use the matching private key, and only the bank has it.
```

```question
A chat server reads from its two users' sockets in turn, with a blocking `read()`. User 1 is idle, and user 2 sends a message. What goes wrong, and how does `select()` help?
---
The server waits in `read()` on user 1's socket, so user 2's message waits too. `select()` waits on both sockets at once and returns when either has data.
```

Chapters 19, 24 and 25 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, cover VPNs, PKI and TLS in detail.
