Public-key cryptography is the foundation of secure communication, but it is open to man-in-the-middle attacks when one side sends its public key to the other. A Public Key Infrastructure (PKI) solves this: a trusted Certificate Authority (CA) vouches for who owns a public key. In this lab you become a CA, issue a certificate for a web server, and deploy it in Apache. Then you see how PKI defeats man-in-the-middle attacks, and what happens when the CA's private key is stolen.

### Public keys and the man in the middle

In public-key cryptography each party has a key pair. The public key can go to anyone; the private key never leaves its owner. Anyone can encrypt a message with your public key, and only your private key decrypts it.

But a public key does not say whose it is. Say Alice asks a server for its public key, and an attacker on the path, Mallory, sends her own instead. Alice encrypts a secret with it, Mallory reads it, then passes it on under the server's real key. Neither side notices.

### Digital signatures

A digital signature swaps the keys' roles: the private key makes it, and the public key checks it. The signer computes the document's hash, a short fingerprint, and makes a signature from it with the private key. Anyone can recompute the hash and check the signature against it with the public key.

Only the private key's holder can make a signature that verifies with the public key. And if one bit of the document changes, its hash changes, and the signature no longer verifies.

### Certificates

A certificate binds a name to a public key, and a CA signs that binding. The standard format, X.509, holds among other fields:

- the subject: who the key belongs to, such as a website's name;
- the subject's public key;
- the issuer: the name of the CA that signed it;
- a validity period: the dates between which it may be accepted;
- extensions, such as the Subject Alternative Name, which lists the host names it covers;
- the issuer's signature over all of these.

A certificate holds nothing secret. A server shows that it is the subject by using the matching private key during the connection.

To get a certificate, the subject sends the CA a certificate signing request (CSR): its name and public key, signed with its own private key to show that it holds that key.

### Certificate authorities and trust

A CA verifies the identity information in a request, then signs a certificate. You check that signature with the public key in the CA's own certificate. But who signed that one?

The chain stops at a root CA, which signs its own certificate. Nothing proves a root certificate genuine: operating systems and browsers come with a trust store, a list of root certificates they trust as given. Most server certificates are signed by an intermediate CA, whose certificate a root signed.

So the system rests on each CA's private key. Whoever holds it can sign a certificate for any name, and that certificate passes the checks below in every client that trusts the CA.

### How a client checks a certificate

When you open an HTTPS site, the server sends its certificate, and any intermediate ones, during the TLS handshake. The client checks:

1. **Signature**: each signature verifies with the public key of the certificate above it, and the chain ends at a root in the trust store.
2. **Validity**: today's date is within each validity period.
3. **Name**: the host name the client asked for is among the certificate's names. Clients look in the Subject Alternative Name, and ignore the subject's common name when that extension is present.

If a check fails, the client warns or refuses to connect.

![The root CA's private key signs the server's certificate. The browser checks that signature with its preinstalled copy of the root CA's public key, and checks the certificate's names.](figures/certificate-chain.svg "The root CA signs the server's certificate; the browser checks it with the root key it trusts, and checks the name.")

### Key terms

- **Digital signature**: a value made from a document's hash with a private key, and checked with the public key.
- **X.509 certificate**: a signed record that binds a subject's name to a public key, for a set period.
- **Certificate signing request (CSR)**: a subject's name and public key, signed with its private key, sent to a CA.
- **Certificate Authority (CA)**: an organisation that verifies who owns a name and signs certificates for it.
- **Trust store**: the root certificates a system or browser trusts from the start.
- **Subject Alternative Name (SAN)**: a certificate extension that lists the host names it covers.

### Check yourself

```question
Alice signs a contract and emails it, with the signature, to Bob. On the way, Mallory changes the price. What does Bob find when he verifies it, and why can Mallory not fix that?
---
The signature no longer verifies: the changed contract has a different hash. To make a new signature that verifies with Alice's public key, Mallory would need Alice's private key.
```

```question
A shop's certificate has a good signature from a CA your browser trusts, but it expired last week. Does the browser accept it?
---
No. The client checks the dates as well as the signature. The CA vouched for the name and key only for that period.
```

```question
Anyone can get a bank's certificate by connecting to its website. Why can an attacker not use that copy to pose as the bank?
---
The certificate is public, so having it proves nothing. In the TLS handshake the server must use the private key that matches the certificate's public key, and only the bank has it.
```

Chapter 23 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers PKI in detail.
