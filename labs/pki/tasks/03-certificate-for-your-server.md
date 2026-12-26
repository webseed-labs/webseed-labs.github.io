A CSR needs the CA's signature to become a certificate. In the real world, CSRs are usually sent to a trusted CA to sign; in this lab your own CA signs them.

1. Let the CA copy the alternative names. For security reasons, the default settings in `openssl.cnf` do not let the `openssl ca` command copy the extension field from the request to the certificate. To enable it, uncomment this line in your copy of the configuration file:

   ```
   # Extension copying option: use with caution.
   copy_extensions = copy
   ```

2. Turn the certificate signing request (`server.csr`) into an X509 certificate (`server.crt`), with the CA's `ca.crt` and `ca.key`:

   ```
   openssl ca -config myCA_openssl.cnf -policy policy_anything \
              -md sha256 -days 3650 \
              -in server.csr -out server.crt -batch \
              -cert ca.crt -keyfile ca.key
   ```

   `myCA_openssl.cnf` is the configuration file you copied from `/usr/lib/ssl/openssl.cnf`, and changed, in Task 1. The command uses its `policy_anything` policy. That is not the default policy: the default is more restrictive, and requires some of the subject information in the request to match that in the CA's certificate. `policy_anything`, as its name says, enforces no matching rule.

3. Print the certificate's decoded content, and check whether the alternative names are included:

   ```
   openssl x509 -in server.crt -text -noout
   ```

> **Questions:** Why might copying extensions be off by default? What could go wrong if a CA copied every extension from any request it signed?

> **Check:** the Check passes when a file named `server.crt` under `~/lab` verifies against your own CA's `ca.crt` (Task 1) and has at least three DNS names in its subject alternative name.
