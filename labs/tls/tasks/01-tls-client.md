In this task you build a TLS client in Python, one piece at a time, on the `client` machine. Each piece shows something a TLS program must get right: the handshake, the CAs it trusts, the host name it checks, and the data it sends.

### Task 1.a: TLS handshake

Before a client and a server can talk securely, they must agree on the encryption algorithm and key, the MAC algorithm and the key exchange algorithm. That is the main job of the TLS handshake ([The handshake](#concepts-the-handshake)).

This program, `~/lab/volumes/handshake.py`, runs a handshake with the server named in its first argument and prints the server's certificate:

```python
#!/usr/bin/env python3

import socket, ssl, sys, pprint

hostname = sys.argv[1]
port = 443
cadir = '/etc/ssl/certs'

# Set up the TLS context
context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
context.load_verify_locations(capath=cadir)
context.verify_mode = ssl.CERT_REQUIRED
context.check_hostname = True

# Create TCP connection
sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
sock.connect((hostname, port))
input("After making TCP connection. Press any key to continue ...")

# Add the TLS
ssock = context.wrap_socket(sock, server_hostname=hostname,
                            do_handshake_on_connect=False)
ssock.do_handshake()   # Start the handshake
pprint.pprint(ssock.getpeercert())
input("After handshake. Press any key to continue ...")

# Close the TLS Connection
ssock.shutdown(socket.SHUT_RDWR)
ssock.close()
```

> **Note:** SEED's shipped `handshake.py`, the one in your folder, also prints the cipher and the server's name, which the listing above does not.

1. In the `seed@VM` tab, watch the client's traffic on the bridge `seednet` with `tcpdump`: run `sudo tcpdump -i seednet -n host 10.9.0.5`. To save it to a file instead, run `sudo tcpdump -i seednet -n -w ~/lab/tls.pcap host 10.9.0.5`.
2. In the `client` tab, go to `/home/seed/lab/volumes` and run the program against `www.example.com`:

   ```
   root@client:/home/seed/lab/volumes# ./handshake.py www.example.com
   ```

3. The program stops twice: after the TCP connection, and after the handshake. At each stop, look at the packets captured so far, then press Enter.
4. Run it again against `www.example.org`.

Add code to the program if you need it to answer the questions. The manual for Python's `ssl` module is online.

> **Questions:** Which cipher do the client and the server use? What is `/etc/ssl/certs` for? Which step of the program sets off the TCP handshake, and which the TLS handshake, and how are the two related?

> **Differs from SEED:** the web servers are the stand-ins on this machine, not real Internet sites, and you capture with `tcpdump` instead of Wireshark.

### Task 1.b: CA's certificate

In Task 1.a the client trusted every CA in `/etc/ssl/certs`. Now give it a folder of its own, `client-certs`, that holds only the CA certificates you put there. The folder is in `~/lab/volumes` already.

A CA folder needs more than the certificates. To find the issuer of a server's certificate, TLS hashes the issuer's identity and looks in the folder for a file named after that hash. So each CA certificate needs a name made from the hash of its subject field: rename it, or make a symbolic link with that name. Here `openssl` prints the hash, and `ln` makes the link:

```
$ openssl x509 -in someCA.crt -noout -subject_hash
4a6481c9

$ ln -s someCA.crt 4a6481c9.0
$ ls -l
total 4
lrwxrwxrwx 1 ... 4a6481c9.0 -> someCA.crt
-rw-r--r-- 1 ... someCA.crt
```

1. In your client program, change the `cadir` line to this one:

   ```python
   cadir = './client-certs'
   ```

2. Run the client against `www.example.com`.
3. Use your client program to find out which CA certificate verifies `www.example.com`'s certificate. Copy that certificate from `/etc/ssl/certs` into `client-certs`, and give it its hash name.
4. Run the client again. If everything is right, it now talks to the server.
5. Do the same for `www.example.org`, which uses a different CA. Both sites must verify with the one folder.

> **Questions:** What did the client do while `client-certs` held no certificates, and why? Which CA does each site need, and how did you tell?

### Task 1.c: Experiment with the hostname check

A certificate that verifies is not enough: the client must also check that it is for the name it asked for ([Checking the server's certificate](#concepts-checking-the-servers-certificate)). In this task you give `www.example.com`'s server a second name, and see what the check does.

> **Note:** the `/etc/hosts` file is the same on `seed@VM` and on all three hosts, except the proxy's own (see Task 3). Edit it in place, as root in a host or with `sudo` on `seed@VM`, for example with `nano`. Tools that replace the file, such as `sed -i`, fail with "busy".

1. Get the IP address of `www.example.com`: run `getent hosts www.example.com` in the `client` tab. It is `10.8.0.11`.
2. Add this line at the end of `/etc/hosts` (the IP address is the one from step 1):

   ```
   10.8.0.11   www.example2020.com
   ```

3. Connect your client program to `www.example2020.com`, once with this line set to `True` and once with it set to `False`:

   ```python
   context.check_hostname = False  # try both True and False
   ```

> **Questions:** What happens with each setting, and why? If a client does not check the host name, what is the security consequence?

> **Differs from SEED:** `dig` asks a DNS server, and this machine has none for these names, so step 1 uses `getent hosts`, which reads `/etc/hosts`. SEED edits the client container's own `/etc/hosts`.

### Task 1.d: Sending and getting data

Now send the server a request and read its response. The servers are HTTPS servers, so the request must be an HTTP request, or the server does not understand it. This code sends one and prints the response:

```python
# Send HTTP Request to Server
request = b"GET / HTTP/1.0\r\nHost: " + \
          hostname.encode('utf-8') + b"\r\n\r\n"
ssock.sendall(request)

# Read HTTP Response from Server
response = ssock.recv(2048)
while response:
  pprint.pprint(response.split(b"\r\n"))
  response = ssock.recv(2048)
```

1. Add the code to your client program, after the handshake, and run it against `www.example.com`.
2. Change the HTTP request so that it fetches an image file from an HTTPS server. There is no need to display the image.

> **Note:** the stand-in `www.example.com` has an image, `/logo.png`. You can also fetch it with `curl`.

> **Questions:** What parts does the response have? How does the response for the image differ from the one for the page?

> **Check:** the Check tests Task 1.b. It passes when `openssl s_client -CApath` with `~/lab/volumes/client-certs` verifies both `www.example.com` and `www.example.org`, each for its own name. It reads the folder and changes nothing.
