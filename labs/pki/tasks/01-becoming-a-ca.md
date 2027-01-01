A Certificate Authority (CA) issues digital certificates, each of which certifies that the named subject owns a public key. Commercial CAs act as root CAs (VeriSign was the largest when SEED wrote this lab), and you pay them for a certificate. In this lab you pay no one: you become a root CA yourself, and use it to issue certificates for others, such as servers. Here you set up the CA and make its certificate.

Other certificates are usually signed by another CA, but a root CA's certificate is self-signed. Root CAs' certificates are usually preloaded into operating systems, web browsers and other software that relies on PKI, and they are unconditionally trusted.

### The configuration file

OpenSSL's `ca`, `req` and `x509` commands use a configuration file, usually with the extension `.cnf`. By default OpenSSL uses `/usr/lib/ssl/openssl.cnf`. You need to change it, so work on a copy:

1. Copy `/usr/lib/ssl/openssl.cnf` into your work folder, `~/lab/volumes`, as `myCA_openssl.cnf`. Task 3's command tells OpenSSL to use the copy, by that name.
2. Prepare what its `[ CA_default ]` section names. Create the sub-directories, an empty `index.txt`, and a `serial` file holding a single number as text (for example `1000`):

   ```
   [ CA_default ]
   dir             = ./demoCA         # Where everything is kept
   certs           = $dir/certs       # Where the issued certs are kept
   crl_dir         = $dir/crl         # Where the issued crl are kept
   database        = $dir/index.txt   # database index file.
   #unique_subject = no               # Set to 'no' to allow creation of
                                      # several certs with same subject.
   new_certs_dir   = $dir/newcerts    # default place for new certs.
   serial          = $dir/serial      # The current serial number
   ```

   The paths are relative to `./demoCA`. Make them in `~/lab/volumes`:

   ```
   $ cd ~/lab/volumes
   $ mkdir -p demoCA/certs demoCA/crl demoCA/newcerts
   $ touch demoCA/index.txt
   $ echo 1000 > demoCA/serial
   ```

3. Uncomment the `unique_subject` line, to allow several certificates with the same subject: you will very likely make some in this lab.

### The Certificate Authority

Your CA needs a self-signed certificate. That makes the CA totally trusted, and its certificate the root certificate.

1. Make the CA's key and certificate:

   ```
   openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
               -keyout ca.key -out ca.crt
   ```

   The command asks for a password. Do not lose it: you type this passphrase each time you use the CA to sign a certificate. It also asks for the subject information, such as the Country Name and Common Name. It writes two files: `ca.key` holds the CA's private key, and `ca.crt` its public-key certificate.

   You can also give the subject and the password on the command line, so that nothing is asked. Here `-subj` sets the subject and `-passout pass:dees` sets the password to `dees`:

   ```
   openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
               -keyout ca.key -out ca.crt \
               -subj "/CN=www.modelCA.com/O=Model CA LTD./C=US" \
               -passout pass:dees
   ```

2. Look at the decoded content of the X509 certificate and of the RSA key. `-text` decodes the content into plain text; `-noout` stops the encoded version from being printed:

   ```
   openssl x509 -in ca.crt -text -noout
   openssl rsa  -in ca.key -text -noout
   ```

> **Note:** Making the 4096-bit key takes a few seconds on this machine.

> **Questions:** From the output of these two commands:
>
> - What part of the certificate shows that it is a CA's certificate?
> - What part shows that it is self-signed?
> - RSA has a public exponent `e`, a private exponent `d`, a modulus `n`, and two secret numbers `p` and `q`, such that `n = pq`. Find the value of each in your certificate and key files.

> **Check:** the Check passes when a file named `ca.crt` under `~/lab` is a self-signed certificate that says it belongs to a CA. It must be your own CA's certificate, not ModelCA's.
