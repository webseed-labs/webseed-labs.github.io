A company called `bank32.com` (replace this with the name of your own web server) wants to get a public-key certificate from our CA. First it needs to generate a Certificate Signing Request (CSR), which includes the company's public key and identity information. The CSR is sent to the CA, who verifies the identity information in the request, and then generates a certificate.

The command to generate a CSR is quite similar to the one that made the CA's self-signed certificate. The only difference is the `-x509` option. Without it, the command generates a request; with it, the command generates a self-signed certificate. This command generates a CSR for `www.bank32.com` (use your own server name):

```
openssl req -newkey rsa:2048 -sha256 \
            -keyout server.key -out server.csr \
            -subj "/CN=www.bank32.com/O=Bank32 Inc./C=US" \
            -passout pass:dees
```

The command generates a pair of public and private keys, and then creates a certificate signing request from the public key. To look at the decoded content of the CSR and private key files:

```
openssl req -in server.csr -text -noout
openssl rsa -in server.key -text -noout
```

### Adding alternative names

Many websites have different URLs. For example, `www.example.com`, `example.com`, `example.net` and `example.org` can all point to the same web server. Because of the hostname matching policy that browsers enforce, the common name in a certificate must match the server's hostname, or browsers refuse to communicate with the server.

To allow a certificate to have multiple names, the X.509 specification defines extensions that attach to a certificate. This extension is the Subject Alternative Name (SAN). With it, you can put several hostnames in the `subjectAltName` field of a certificate.

To generate a certificate signing request with such a field, you can put all the information in a configuration file or on the command line. You use the command line in this task (the configuration file approach is used in SEED's TLS lab). Add the following option to the `openssl req` command. The `subjectAltName` field must also include the name from the common name field; otherwise, the common name is not accepted as a valid name.

```
-addext "subjectAltName = DNS:www.bank32.com,  \
                          DNS:www.bank32A.com, \
                          DNS:www.bank32B.com"
```

Add two alternative names to your certificate signing request. You need them in later tasks.

**Check:** passes when a file named `server.csr` under `~/lab` is a valid request with at least three DNS names in its subject alternative name.

> **Differs from SEED:** SEED does not ask for the file name or place. Check looks for `server.csr` under `~/lab`.
