A company called `bank32.com` (in your work, your own web server) wants a public-key certificate from your CA. First it generates a Certificate Signing Request (CSR), which holds the company's public key and identity information. The CSR goes to the CA, which verifies the identity information in the request and then generates a certificate.

1. Generate a CSR for your server. The command is much like the one that made the CA's self-signed certificate; the only difference is `-x509`. Without it, the command generates a request; with it, a self-signed certificate. This one is for `www.bank32.com`: use your own server name.

   ```
   openssl req -newkey rsa:2048 -sha256 \
               -keyout server.key -out server.csr \
               -subj "/CN=www.bank32.com/O=Bank32 Inc./C=US" \
               -passout pass:dees
   ```

   It generates a pair of public and private keys, then creates a certificate signing request from the public key.

2. Look at the decoded content of the CSR and of the private key:

   ```
   openssl req -in server.csr -text -noout
   openssl rsa -in server.key -text -noout
   ```

### Adding alternative names

Many websites have several URLs. For example, `www.example.com`, `example.com`, `example.net` and `example.org` can all point to the same web server. Browsers enforce a hostname matching policy: the common name in a certificate must match the server's hostname, or the browser refuses to communicate with the server.

So that a certificate can have several names, the X.509 specification defines extensions that attach to a certificate. This one is the Subject Alternative Name (SAN): it puts several hostnames in a certificate's `subjectAltName` field.

A CSR can get such a field from a configuration file or from the command line. Use the command line here (SEED's TLS lab uses the configuration file).

Generate your CSR again, with two alternative names: you need them in later tasks. Add this option to the `openssl req` command, with your own names. The `subjectAltName` field must also include the name from the common name field; otherwise, the common name is not accepted as a valid name.

```
-addext "subjectAltName = DNS:www.bank32.com,  \
                          DNS:www.bank32A.com, \
                          DNS:www.bank32B.com"
```

> **Check:** the Check passes when a file named `server.csr` under `~/lab` is a valid certificate signing request with at least three DNS names in its subject alternative name.
