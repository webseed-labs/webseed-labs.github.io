Before this task, you need to create a certificate authority (CA), and use the CA's private key to create a server certificate. The PKI lab, which this lab depends on, shows how. Here we assume all the required certificates already exist: the CA's public-key certificate and private key (`ca.crt` and `ca.key`), and the server's public-key certificate and private key (`server.crt` and `server.key`). The common name in the server certificate must contain your last name and the current year.

You use the `server` machine to run the TLS server program. Set up the DNS mapping so that the name of your TLS server points to the IP address of the `server` machine (`10.9.0.43`).

> **Note:** make your CA and your server's certificate here, with the PKI lab's `openssl` commands, in `~/lab/volumes` (put the server's files in `server-certs`). Add the name mapping to `/etc/hosts`. Keep your CA's certificate and key under `~/lab`: the Checks look there.

> **Differs from SEED:** SEED assumes you bring these files from the PKI lab. Here the PKI lab runs on its own machine, so you make them in this one.

### Task 2.a: Implement a simple TLS server

In this task you implement a simple TLS server. You use the client program from Task 1 to test it. A sample server is in `~/lab/volumes/server.py`:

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

**Testing.** Use the client program from Task 1 to test the server. In Task 1, the client program loads the trusted certificates from the `/etc/ssl/certs` folder. In this task, the CA is created by you, and its certificate is not in that folder. We do not recommend adding this CA to that folder, because that affects the whole system. Store the CA's certificate in the `./client-certs` folder, and then follow the instructions in Task 1 to set up the folder. Test your program using the `/etc/ssl/certs` folder and the `./client-certs` folder, respectively. Describe your observation and explain why.

> **Differs from SEED:** SEED's shipped `server.py` listens on port 4433 and loads `mycert.crt`. The file here is the listing above, as in the handout.

### Task 2.b: Testing the server program using browsers

In this task you test your TLS server program using the browser on the VM. First, point your browser to the server, report what you see from the browser, and explain why. The server listens on port `443`, the default port for HTTPS.

For a browser to talk to your TLS server, it needs to verify the server's certificate. It has to use the certificate of the issuer CA to do that. Since this CA is created in the lab, the browser does not have it on its trusted certificate list. You have to add it by hand. In Firefox, the page `about:preferences#privacy` has a `View Certificates` button. In the `Authorities` tab you can import your own certificates, and choose "Trust this CA to identify web sites".

Show that a browser can talk to your TLS server and display the content the server returns.

> **Note:** use `curl` on `seed@VM` in place of the browser. First visit the server without your CA, then with it: `curl --cacert ca.crt https://<your name>`. To trust the CA for every program on this machine, as importing it into Firefox does, put the certificate in `/usr/local/share/ca-certificates` and run `sudo update-ca-certificates`. Remove it again when you finish. Because the server's reply starts with a blank line, add `--http0.9` to `curl`.

> **Differs from SEED:** there is no browser, so `curl` stands in for Firefox.

### Task 2.c: Certificate with multiple names

Many websites have different URLs. For example, `www.example.com`, `www.example.org` and `example.com` can all point to the same web server. Because of the hostname matching policy of most TLS clients, the common name in a certificate must match the server's hostname, or the clients refuse to communicate with the server.

To allow a certificate to have multiple names, the X.509 specification defines extensions that attach to a certificate. This extension is the Subject Alternative Name (SAN) extension. With it you can list several hostnames in the `subjectAltName` field of a certificate.

To make a certificate signing request with this field, use a configuration file with all the necessary information. The following file is an example. It gives the content of the subject field, and adds a `subjectAltName` field in the extension. The field lists several alternative names, including the wildcard name `*.bank32.com`. The field must also include the name from the common name field. Otherwise, the common name is not accepted as a valid name.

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

The following `openssl req` command makes a pair of public and private keys and a certificate signing request:

```
openssl req -newkey rsa:2048 -config ./server_openssl.cnf -batch \
            -sha256 -keyout server.key -out server.csr
```

When a CA signs a certificate, for security reasons it does not copy the extension fields of the request into the final certificate by default. To allow the copying, you change OpenSSL's configuration file. By default `openssl` uses `openssl.cnf` from the `/usr/lib/ssl` directory. In this file the `copy_extensions` option is disabled (commented out). Do not change this system-wide file. Copy it to your own folder and rename it `myopenssl.cnf`. Then uncomment this line:

```
# Extension copying option: use with caution.
copy_extensions = copy
```

Now the following command makes the server's certificate (`server.crt`) from its certificate signing request (`server.csr`), and copies all the extension fields of the request into the final certificate:

```
openssl ca -md sha256 -days 3650 -config ./myopenssl.cnf -batch \
           -in server.csr -out server.crt \
           -cert ca.crt -keyfile ca.key
```

Show that your server supports multiple hostnames, including any hostname in your domains.

> **Check:** the Check passes when the server at `10.9.0.43:443` answers with a certificate that verifies, for a name in its subject alternative name, against a CA certificate that you made: a self-signed certificate under `~/lab` (a `.crt`, `.pem` or `.cert` file) that says `CA:TRUE`. It takes the names from the certificates under `~/lab` that your CA signed, leaving out wildcard names. The Check does not use the stand-in sites' CAs. Keep your server running on `server` while it runs, and leave no client connected to it: the sample server serves one connection at a time.
