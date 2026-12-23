In this task you verify an X.509 certificate with your own program. An X.509 certificate holds data about a public key, and the signature of an issuer on that data. You get a server's certificate, get its issuer's public key, and use that key to verify the signature on the certificate.

> **Note:** the web site `www.example.org` is a stand-in that runs on this machine, at `10.9.0.80`. Its certificate chain has the same structure as a real site's: a root CA, an intermediate CA and the server's certificate, each signed with RSA and SHA-256. The lab's root CA is trusted on this machine (it is in `/etc/ssl/certs`). Where SEED shows output from a real site, your output will differ in the names and numbers.

> **Differs from SEED:** SEED downloads the certificate from a real web server, and tells you to choose a site other than `www.example.org`. This machine has no Internet, so it runs a stand-in for `www.example.org`. There is only this one site, so you all use the same one. When a site sends only one certificate, SEED takes the root CA's certificate from Firefox. This lab has no browser, and its root CA is already trusted.

### Step 1: Get a certificate from the web server

The server `www.example.org` is on this machine. Download its certificates with:

```
$ openssl s_client -connect www.example.org:443 -showcerts
```

The command waits for input after it connects. Press Ctrl+C to leave it, or add `< /dev/null` to the command.

The result has two certificates. In the "Certificate chain" part, the subject field (the line that starts with `s:`) of the first certificate is `www.example.org`: this is the server's certificate. The issuer field (the line that starts with `i:`) says who issued it. The subject field of the second certificate is the same as the issuer field of the first one. So the second certificate belongs to an intermediate CA. You use the CA's certificate to verify the server's certificate.

If you only got one certificate, the server's certificate would be signed by a root CA, and you would need the root CA's certificate. Here the root CA's certificate is already trusted on this machine.

Copy each certificate (the text from the line containing `BEGIN CERTIFICATE` to the line containing `END CERTIFICATE`, including those two lines) to a file. Call the first one `c0.pem` and the second one `c1.pem`.

### Step 2: Extract the public key (e, n) from the issuer's certificate

OpenSSL can print attributes of an X.509 certificate. Get the value of `n` with `-modulus`. There is no command for `e`, but you can print all the fields and find it.

```
For modulus (n):
$ openssl x509 -in c1.pem -noout -modulus

Print out all the fields, find the exponent (e):
$ openssl x509 -in c1.pem -text -noout
```

### Step 3: Extract the signature from the server's certificate

There is no OpenSSL command that extracts the signature field. Print all the fields, and copy the signature block into a file.

```
$ openssl x509 -in c0.pem -text -noout
...
Signature Algorithm: sha256WithRSAEncryption
  84:a8:9a:11:a7:d8:bd:0b:26:7e:52:24:7b:b2:55:9d:ea:30:
  89:51:08:87:6f:a9:ed:10:ea:5b:3e:0b:c7:2d:47:04:4e:dd:
  ......
```

The numbers above are SEED's example. Yours differ. If the signature algorithm is not RSA-based, you cannot do this task with that certificate.

Remove the spaces and colons, so you have a hex string to give to your program. The `tr` command, with `-d`, deletes the characters you name:

```
$ cat signature | tr -d '[:space:]:'
```

### Step 4: Extract the body of the server's certificate

A CA signs a certificate by computing the hash of the certificate, and then signing the hash. To verify the signature you need the hash too. The hash is computed before the signature is added, so you leave out the signature block when you compute it. Finding the part that was hashed is hard unless you know the format of the certificate.

X.509 certificates are encoded in ASN.1 (Abstract Syntax Notation One), so if you can parse the ASN.1 structure you can extract any field. The `openssl asn1parse` command does that:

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

The numbers are SEED's example; your offsets differ. The field marked 1 is the body of the certificate, which is used for the hash. The field marked 2 is the signature block. The numbers at the start of the lines are offsets. In SEED's example the body runs from offset 4 to 1249, and the signature block from 1250 to the end. For X.509 certificates the body always starts at offset 4. Where it ends depends on the length of the certificate. Use the `-strparse` option to get the field at offset 4, which is the body without the signature block:

```
$ openssl asn1parse -i -in c0.pem -strparse 4 -out c0_body.bin -noout
```

Then compute its hash:

```
$ sha256sum c0_body.bin
```

### Step 5: Verify the signature

You now have the CA's public key, the CA's signature and the body of the server's certificate. Run your own program to verify whether the signature is valid. OpenSSL has a command that verifies a certificate for you, but you must use your own program for this task. You can use `openssl verify` afterwards, to check your answer.

There is no Check for this task.
