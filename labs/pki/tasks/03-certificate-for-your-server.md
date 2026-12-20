The CSR file needs the CA's signature to become a certificate. In the real world, CSR files are usually sent to a trusted CA for their signature. In this lab you use your own trusted CA to generate certificates. This command turns the certificate signing request (`server.csr`) into an X509 certificate (`server.crt`), using the CA's `ca.crt` and `ca.key`:

```
openssl ca -config myCA_openssl.cnf -policy policy_anything \
           -md sha256 -days 3650 \
           -in server.csr -out server.crt -batch \
           -cert ca.crt -keyfile ca.key
```

In this command, `myCA_openssl.cnf` is the configuration file you copied from `/usr/lib/ssl/openssl.cnf` (and changed in Task 1). It uses the `policy_anything` policy defined in the configuration file. This is not the default policy; the default policy is more restrictive, and requires some of the subject information in the request to match that in the CA's certificate. The `policy_anything` policy, as its name says, does not enforce any matching rule.

### Copy the extension field

For security reasons, the default setting in `openssl.cnf` does not allow the `openssl ca` command to copy the extension field from the request to the final certificate. To enable that, go to your copy of the configuration file and uncomment this line:

```
# Extension copying option: use with caution.
copy_extensions = copy
```

After signing the certificate, print out its decoded content with this command, and check whether the alternative names are included:

```
openssl x509 -in server.crt -text -noout
```

**Check:** passes when a file named `server.crt` under `~/lab` verifies against your `ca.crt` and has at least three DNS names in its subject alternative name.

> **Differs from SEED:** SEED does not ask for the file name or place. Check looks for `server.crt` under `~/lab`.
