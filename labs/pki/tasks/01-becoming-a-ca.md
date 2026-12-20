A Certificate Authority (CA) is a trusted entity that issues digital certificates. The digital certificate certifies the ownership of a public key by the named subject of the certificate. A number of commercial CAs are treated as root CAs; VeriSign is the largest CA at the time of SEED's writing. Users who want certificates issued by the commercial CAs need to pay them.

In this lab you create digital certificates, but you do not pay any commercial CA. You become a root CA yourself, and then use this CA to issue a certificate for others (for example, servers). In this task you make yourself a root CA and generate a certificate for it. Unlike other certificates, which are usually signed by another CA, a root CA's certificate is self-signed. Root CAs' certificates are usually pre-loaded into most operating systems, web browsers and other software that relies on PKI. They are unconditionally trusted.

### The configuration file

To use OpenSSL to create certificates, you need a configuration file. It usually has the extension `.cnf`, and three OpenSSL commands use it: `ca`, `req` and `x509`. By default, OpenSSL uses `/usr/lib/ssl/openssl.cnf`. Since you need to change it, copy it into your current directory, and tell OpenSSL to use the copy instead.

The `[ CA_default ]` section of the file shows the default setting that you need to prepare. You need to create several sub-directories. Uncomment the `unique_subject` line to allow certificates with the same subject, because it is very likely that you will make some in the lab.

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

For the `index.txt` file, create an empty file. For the `serial` file, put a single number in string format (for example `1000`) in the file. Once you have set up the configuration file `openssl.cnf`, you can create and issue certificates.

### The Certificate Authority

You need a self-signed certificate for your CA. It means this CA is totally trusted, and its certificate is the root certificate. Run this command to make it:

```
openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
            -keyout ca.key -out ca.crt
```

You are asked for a password. Do not lose it: you must type the passphrase each time you use this CA to sign a certificate for others. You are also asked for the subject information, such as the Country Name and Common Name. The command writes two files: `ca.key` holds the CA's private key, and `ca.crt` holds the public-key certificate.

You can also give the subject and the password on the command line, so you are not asked anything. In this command, `-subj` sets the subject and `-passout pass:dees` sets the password to `dees`:

```
openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
            -keyout ca.key -out ca.crt \
            -subj "/CN=www.modelCA.com/O=Model CA LTD./C=US" \
            -passout pass:dees
```

To look at the decoded content of the X509 certificate and the RSA key (`-text` decodes the content into plain text; `-noout` stops it printing the encoded version):

```
openssl x509 -in ca.crt -text -noout
openssl rsa  -in ca.key -text -noout
```

Run the commands above. From the output, identify the following:

- What part of the certificate indicates this is a CA's certificate?
- What part of the certificate indicates this is a self-signed certificate?
- In the RSA algorithm, we have a public exponent `e`, a private exponent `d`, a modulus `n`, and two secret numbers `p` and `q`, such that `n = pq`. Identify the values for these elements in your certificate and key files.

**Check:** passes when a file named `ca.crt` under `~/lab` is a self-signed certificate that says it belongs to a CA. It must be your own CA, not ModelCA's certificate.

> **Differs from SEED:** SEED does not ask for the file name or place. Check looks for `ca.crt` under `~/lab`, so keep your CA's certificate there. The 4096-bit key takes a few seconds on this machine.
