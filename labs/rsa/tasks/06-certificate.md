An X.509 certificate holds data about a public key, and its issuer's signature on that data. Here you check that signature with your own program: you get a server's certificate, get its issuer's public key, and verify the signature with it.

> **Note:** the web site `www.example.org` is a stand-in that runs on this machine, at `10.9.0.80`. Its certificate chain has the same structure as a real site's: a root CA, an intermediate CA and the server's certificate, each signed with RSA and SHA-256. The lab's root CA is trusted on this machine (it is in `/etc/ssl/certs`). Where SEED shows output from a real site, your output will differ in the names and numbers.

> **Differs from SEED:** SEED downloads the certificate from a real web server, and tells you to choose a site other than `www.example.org`. This machine has no Internet, so it runs a stand-in for `www.example.org`. There is only this one site, so you all use the same one. When a site sends only one certificate, SEED takes the root CA's certificate from Firefox. This lab has no browser, and its root CA is already trusted.

### Step 1: Get a certificate from the web server

1. Download the server's certificates into a file, `certs.txt`:

   ```
   $ cd ~/lab
   $ openssl s_client -connect www.example.org:443 -showcerts < /dev/null > certs.txt
   ```

   The command waits for input after it connects, so `< /dev/null` gives it none and it ends. A few lines about the connection still appear in the terminal.

2. Read the file with `less certs.txt` (the arrow keys move, `q` leaves), and find the two certificates. In the "Certificate chain" part, the subject field (the line that starts with `s:`) of the first certificate is `www.example.org`: this is the server's certificate. Its issuer field (the line that starts with `i:`) says who issued it. The second certificate's subject is the first one's issuer, so the second belongs to an intermediate CA. You use the CA's certificate to verify the server's.

3. Copy each certificate, from the line containing `BEGIN CERTIFICATE` to the line containing `END CERTIFICATE`, those two lines included, to a file. Call the first one `c0.pem` and the second one `c1.pem`. You need not copy by hand: `grep -n CERTIFICATE certs.txt` prints the numbers of those lines, and a command such as `sed -n '5,9p' certs.txt > c0.pem` copies lines 5 to 9 into `c0.pem` (put your line numbers there).

Had you got only one certificate, the server's certificate would be signed by a root CA, and you would need the root CA's certificate. Here the root CA's certificate is already trusted on this machine.

### Step 2: Extract the public key (e, n) from the issuer's certificate

OpenSSL can print an X.509 certificate's attributes. `-modulus` prints `n`. No option prints `e`, but you can print all the fields and find it.

```
For modulus (n):
$ openssl x509 -in c1.pem -noout -modulus

Print out all the fields, find the exponent (e):
$ openssl x509 -in c1.pem -text -noout
```

### Step 3: Extract the signature from the server's certificate

No OpenSSL command extracts the signature field. Print all the fields: the signature is the block of numbers at the end, after `Signature Value:`.

```
$ openssl x509 -in c0.pem -text -noout
...
    Signature Algorithm: sha256WithRSAEncryption
    Signature Value:
        84:a8:9a:11:a7:d8:bd:0b:26:7e:52:24:7b:b2:55:9d:ea:30:
        89:51:08:87:6f:a9:ed:10:ea:5b:3e:0b:c7:2d:47:04:4e:dd:
        ......
```

The numbers above are SEED's example; yours differ. If the signature algorithm is not RSA-based, you cannot do this task with that certificate.

Copy that block into a file, `signature`. Here `sed` deletes every line down to `Signature Value:`, and the rest goes into the file:

```
$ openssl x509 -in c0.pem -text -noout | sed '1,/Signature Value/d' > signature
```

Then remove the spaces and colons, to get a hex string for your program. `tr -d` deletes the characters you name, and `echo` ends the line:

```
$ cat signature | tr -d '[:space:]:'; echo
```

> **Note:** this string and the modulus are longer than a line of the terminal, and text copied from the terminal gets a line break where a line wraps. It is easier to let your program take its numbers as arguments (`argv`). The shell replaces `$(COMMAND)` with what the command prints: `./verify $(cat signature | tr -d '[:space:]:')`. For the modulus, `| cut -d= -f2` after the command of Step 2 leaves out `Modulus=`.

### Step 4: Extract the body of the server's certificate

A CA signs a certificate by computing its hash and signing the hash, so to verify the signature you need the hash too. The hash is computed before the signature is added, so leave out the signature block when you compute it. Finding the part that was hashed is hard unless you know the certificate's format.

X.509 certificates are encoded in ASN.1 (Abstract Syntax Notation One), so if you can parse the ASN.1 structure, you can extract any field. `openssl asn1parse` does that:

```
$ openssl asn1parse -i -in c0.pem
    0:d=0  hl=4 l=1522 cons: SEQUENCE
    4:d=1  hl=4 l=1242 cons:  SEQUENCE           <- 1
    8:d=2  hl=2 l=   3 cons:   cont [ 0 ]
   ... ...
 1250:d=1  hl=2 l=  13 cons:  SEQUENCE           <- 2
 1252:d=2  hl=2 l=   9 prim:   OBJECT            :sha256WithRSAEncryption
 1263:d=2  hl=2 l=   0 prim:   NULL
 1265:d=1  hl=4 l= 257 prim:  BIT STRING
```

The numbers are SEED's example; your offsets differ. The numbers at the start of the lines are offsets. The field marked 1 is the certificate's body, which is hashed; the field marked 2 is the signature block. In SEED's example the body runs from offset 4 to 1249, and the signature block from 1250 to the end. In an X.509 certificate the body always starts at offset 4; where it ends depends on the certificate's length.

1. Get the field at offset 4, the body without the signature block, with `-strparse`:

   ```
   $ openssl asn1parse -i -in c0.pem -strparse 4 -out c0_body.bin -noout
   ```

2. Compute its hash:

   ```
   $ sha256sum c0_body.bin
   ```

### Step 5: Verify the signature

You now have the CA's public key, the CA's signature and the body of the server's certificate. Verify the signature with your own program. What the CA signed is the hash with padding in front of it, in the PKCS#1 v1.5 format ([Digital signatures](#concepts-digital-signatures)): the bytes `00 01`, many `FF` bytes, `00`, a few fixed bytes that name the hash algorithm, and last the hash. `BN_bn2hex` does not print the first `00`.

OpenSSL has a command that verifies a certificate for you, but this task asks for your own program. Use it afterwards, to check your answer. `-untrusted` gives it the intermediate CA's certificate:

```
$ openssl verify -untrusted c1.pem c0.pem
```

> **Questions:** What does your program compute from the signature, and how does it tell whether the signature is valid?
