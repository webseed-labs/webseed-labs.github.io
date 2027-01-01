Your TLS server runs on the `server` machine (`10.9.0.43`). First make a certificate authority (CA) of your own, and use the CA's private key to make the server's certificate. That gives four files: your CA's certificate and private key (`ca.crt` and `ca.key`), and the server's certificate and private key (`server.crt` and `server.key`). The common name in the server certificate must contain your last name and the current year.

1. Make your CA and your server's certificate with the PKI lab's `openssl` commands, in `~/lab/volumes`. Put the server's files in `server-certs`.
2. Give your server a name: add a line to `/etc/hosts` that maps the server certificate's common name to `10.9.0.43`.

> **Note:** keep your CA's certificate and key under `~/lab`: the Checks look there.

> **Note:** make both keys without a passphrase (OpenSSL's `-nodes` option). The sample server and the signing command below do not prompt for one, so an encrypted key stops them.

> **Differs from SEED:** SEED assumes you bring these files from the PKI lab. Here the PKI lab runs on its own machine, so you make them in this one.

### Task 2.a: Implement a simple TLS server

A sample server is in `~/lab/volumes/server.py`. It answers every connection with a small web page:

```python
#!/usr/bin/env python3

import socket
import ssl

html = """
HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n
<!DOCTYPE html><html><body><h1>Hello, world!</h1></body></html>
"""

SERVER_CERT    = './server-certs/server.crt'
SERVER_PRIVATE = './server-certs/server.key'


context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain(SERVER_CERT, SERVER_PRIVATE)

sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM, 0)
sock.bind(('0.0.0.0', 443))
sock.listen(5)

while True:
   newsock, fromaddr = sock.accept()
   ssock = context.wrap_socket(newsock, server_side=True)

   data = ssock.recv(1024)              # Read data over TLS
   ssock.sendall(html.encode('utf-8'))  # Send data over TLS

   ssock.shutdown(socket.SHUT_RDWR)     # Close the TLS connection
   ssock.close()
```

Your CA's certificate is not in `/etc/ssl/certs`, and you should not add it there, because that affects the whole system. Put it in the `./client-certs` folder instead, and give it its hash name as in Task 1.b.

> **Note:** this sample server stops when a connection fails, for example when a client does not trust its certificate (it has no error handling). Start it again with `python3 server.py` before each new attempt below.

1. In the `server` tab, go to `/home/seed/lab/volumes` and start the server with `python3 server.py`.
2. In the `client` tab, connect your Task 1 client to the server's name with `cadir` set to `/etc/ssl/certs`.
3. Connect again with `cadir` set to `./client-certs`.

> **Questions:** What happens with each folder, and why?

> **Differs from SEED:** SEED's shipped `server.py` listens on port 4433 and loads `mycert.crt`. The file here is the listing above, as in the handout.

### Task 2.b: Testing the server program using browsers

A browser verifies a server's certificate with the certificate of the CA that issued it. Your CA is not on its list of trusted CAs, so you add it by hand. Here `curl` on `seed@VM` plays the browser. Your server listens on port `443`, the default port for HTTPS. Because its reply starts with a blank line, add `--http0.9` to `curl`.

1. In the `seed@VM` tab, visit your server without your CA.
2. Visit it again with your CA: `curl --cacert ca.crt https://<your name>`.

To trust the CA for every program on this machine, as importing it into Firefox does, put the certificate in `/usr/local/share/ca-certificates` and run `sudo update-ca-certificates`. Remove it again when you finish.

> **Questions:** What does `curl` say the first time, and why? What does it show once it trusts your CA?

> **Differs from SEED:** there is no browser, so `curl` stands in for Firefox. SEED imports the CA in Firefox: on the page `about:preferences#privacy`, `View Certificates`, then the `Authorities` tab, and "Trust this CA to identify web sites".

### Task 2.c: Certificate with multiple names

Many websites have several names. For example, `www.example.com`, `www.example.org` and `example.com` can all point to the same web server. Most TLS clients refuse a server whose certificate does not hold the name they asked for. So a server with several names needs a certificate with several names.

X.509 extensions attach extra fields to a certificate, and the Subject Alternative Name (SAN) extension lists more names. With it you list several hostnames in the `subjectAltName` field.

1. Write a configuration file, `server_openssl.cnf`, with your own names. This example gives the content of the subject field, and adds a `subjectAltName` field that lists several names, including the wildcard name `*.bank32.com`. The field must also include the name from the common name field, or the common name is not accepted as a valid name.

   ```
   [ req ]
   prompt             = no
   distinguished_name = req_distinguished_name
   req_extensions     = req_ext

   [ req_distinguished_name ]
   C  = US
   ST = New York
   L  = Syracuse
   O  = XYZ LTD.
   CN = www.bank32.com

   [ req_ext ]
   subjectAltName = @alt_names

   [alt_names]
   DNS.1   = www.bank32.com
   DNS.2   = www.example.com
   DNS.3   = *.bank32.com
   ```

2. Make a key pair and a certificate signing request with this `openssl req` command:

   ```
   openssl req -newkey rsa:2048 -config ./server_openssl.cnf -batch \
               -sha256 -nodes -keyout server.key -out server.csr
   ```

3. Let your CA copy the extension. By default a CA does not copy a request's extension fields into the certificate it signs, for security reasons. The option that allows it, `copy_extensions`, is commented out in OpenSSL's configuration file, `openssl.cnf` in `/usr/lib/ssl`. Do not change that system-wide file. Copy it to your own folder as `myopenssl.cnf`, and uncomment this line in the copy:

   ```
   # Extension copying option: use with caution.
   copy_extensions = copy
   ```

4. Make the server's certificate (`server.crt`) from the request (`server.csr`). This command copies all the request's extension fields into the certificate. Like the PKI lab's, it needs the folders and files that the `[ CA_default ]` section of the configuration names.

   ```
   openssl ca -md sha256 -days 3650 -policy policy_anything -config ./myopenssl.cnf -batch \
              -in server.csr -out server.crt \
              -cert ca.crt -keyfile ca.key
   ```

5. Put the new `server.crt` and `server.key` in `server-certs`, and restart your server.
6. Show that your server supports multiple hostnames, including any hostname in your domains: map several of its names to `10.9.0.43` in `/etc/hosts`, and connect to each.

> **Questions:** Which names does the server's certificate now cover? Does a name the wildcard covers verify?

> **Check:** the Check passes when the server at `10.9.0.43:443` answers with a certificate that verifies, for a name in its subject alternative name, against a CA certificate that you made: a self-signed certificate under `~/lab` (a `.crt`, `.pem` or `.cert` file) that says `CA:TRUE`. It takes the names from the certificates under `~/lab` that your CA signed, leaving out wildcard names. The Check does not use the stand-in sites' CAs. Keep your server running on `server` while it runs, and leave no client connected to it: the sample server serves one connection at a time.
