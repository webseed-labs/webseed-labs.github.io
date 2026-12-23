When data crosses the Internet unprotected, others can read or change it. TLS, Transport Layer Security, is the standard that lets applications encrypt their data and detect tampering. HTTPS, which most web servers use, is built on it. In this lab you build a TLS client and a TLS server, test them, and join them into a simple HTTPS proxy. You then use the proxy to see what a man in the middle can do when a trusted certificate authority (CA) has been compromised. The lab builds on the PKI lab, so do that lab first.

### What TLS provides

TLS protects the data two programs send each other in three ways:

- **Confidentiality**: the data is encrypted, so others on the path cannot read it.
- **Integrity**: each piece of data carries a check value made with a secret key, so any change is detected.
- **Authentication**: the server proves who it is with a certificate. Clients can too, but websites rarely ask.

Python's TLS module is called `ssl`, after TLS's predecessor, the Secure Sockets Layer.

### The handshake

Before any data flows, the handshake agrees on algorithms, checks the server's identity and sets up keys. In TLS 1.3, the current version:

1. **Client hello**: the TLS versions and cipher suites (sets of algorithms) the client supports, and its key share.
2. **Server hello**: the version and cipher suite the server chose, and its key share.
3. **Certificate**: the server sends its certificate, and proves it holds the matching private key by signing the handshake with it.
4. **Finished**: each side sends a check value over the whole handshake, so a change to any message is caught.

A key share is a Diffie-Hellman public value, made from a fresh secret number. From its own secret and the other side's share, each side computes the same shared secret, and the session keys from it. Someone who sees only the shares cannot. In TLS 1.2, the key exchange comes after the certificate.

![A client and a server exchange messages, top to bottom: two hellos with key shares, then the server's certificate, signature and Finished, the client's Finished, and encrypted data both ways.](figures/tls-handshake.svg "A TLS 1.3 handshake: the hellos agree on algorithms and keys, the server proves who it is, then data flows encrypted.")

### Checking the server's certificate

The client checks the server's certificate three ways:

- **Chain**: its signature verifies with the issuer's public key, and so on up to a CA certificate the client already trusts. These make up the client's trust store.
- **Dates**: today is within its validity period.
- **Name**: the host name the client asked for is one of its names. Clients look in the Subject Alternative Name extension, which can list many names, including wildcards such as `*.shop.test`. Most ignore the subject's common name when that extension is there.

If any check fails, the client refuses to go on.

### TLS in programs

A TLS library runs the handshake and the checks; the program sets it up. In Python's `ssl` module you make a context, which holds the settings: the CA certificates to trust, whether to require and verify the peer's certificate, and whether to check the host name. A server's context also holds its certificate and private key.

A client then wraps its socket with the context and gives the server's name. The client hello carries that name, so a server with many sites can choose the right certificate. After the handshake, the program reads and writes as before: TLS encrypts what it sends, and decrypts and checks what it receives.

### Why verification stops a man in the middle

A man in the middle sits on the path and poses as the server to the client, and as the client to the server. Getting onto the path is a separate step, such as a DNS attack.

Against TLS, the attacker must pass the client's checks. Passing on the server's real certificate is not enough: without the server's private key, the attacker cannot sign the handshake. A certificate the attacker makes itself does not chain to a CA the client trusts. So TLS stops a man in the middle only while the PKI holds. An attacker with a trusted CA's private key, or the server's, can pass every check.

### Key terms

- **Handshake**: the messages that start a TLS connection.
- **Cipher suite**: a named set of algorithms for a TLS connection.
- **Diffie-Hellman key exchange**: a way for two sides to compute a shared secret from values sent in the open.
- **Trust store**: the CA certificates a client trusts as given.
- **Subject Alternative Name (SAN)**: a certificate extension listing the host names it covers.
- **Man in the middle (MITM)**: an attacker on the path who poses as each side to the other.

### Check yourself

```question
Mallory, on the path between a laptop and a mail server, flips one bit of the encrypted data on its way to the laptop. What happens?
---
The data's check value no longer matches, so the laptop's TLS library rejects it and ends the connection. The mail program never sees the changed data.
```

```question
Someone records a whole TLS 1.3 session between a phone and a shop. A year later, the shop's private key leaks. Can they now decrypt the recording?
---
No. The session keys came from the key shares, whose secret numbers both sides threw away after the handshake. The private key only signed the handshake. This is called forward secrecy.
```

```question
A certificate's only name is `*.shop.test`. Which of `www.shop.test`, `shop.test` and `pay.eu.shop.test` does it cover?
---
Only `www.shop.test`. A wildcard stands for exactly one label, the leftmost. It covers neither the bare `shop.test` nor a name two labels deeper.
```

Chapters 24 and 25 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, cover PKI and TLS in detail.
