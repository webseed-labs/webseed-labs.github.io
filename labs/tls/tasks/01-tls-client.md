In this task you build a simple TLS client step by step. Through the process you see the essential elements of TLS programming and its security considerations. You run the client program on the `client` machine.

### Task 1.a: TLS handshake

Before a client and a server can communicate securely, several things need to be set up first, including what encryption algorithm and key will be used, what MAC algorithm will be used, and what algorithm will be used for the key exchange. The client and the server need to agree on these cryptographic parameters. That is the main purpose of the TLS Handshake Protocol. In this task you look at the handshake.

The following code starts a TLS handshake with a TLS server. The name of the server is the first command line argument. It is in `~/lab/volumes/handshake.py`.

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

```
root@client:/home/seed/lab/volumes# ./handshake.py www.example.com
```

**Tasks.** Use the code to communicate with an HTTPS web server (use `www.example.com` and `www.example.org`). You may need to add code to complete the tasks. The manual for Python's `ssl` module is online.

> **Questions:** Report the following:
>
> - What is the cipher used between the client and the server?
> - Print out the server certificate in the program.
> - Explain the purpose of `/etc/ssl/certs`.
> - Capture the network traffic during the execution of the program with `tcpdump` on the bridge `seednet`, and explain your observation. In particular, explain which step triggers the TCP handshake, and which step triggers the TLS handshake. Explain the relationship between the TLS handshake and the TCP handshake.

> **Note:** capture in the `seed@VM` terminal, for example with `sudo tcpdump -i seednet -n -w ~/lab/tls.pcap host 10.9.0.5`. SEED's shipped `handshake.py`, the one in your folder, also prints the cipher and the server's name, which the listing above does not.

> **Differs from SEED:** the web servers are the stand-ins on this machine, not real Internet sites, and you capture with `tcpdump` instead of Wireshark.

### Task 1.b: CA's certificate

In the previous task you used the certificates in the `/etc/ssl/certs` folder to verify the server's certificate. In this task you create your own certificate folder, and put the corresponding certificates in it to do the verification.

Create a folder called `client-certs` (it is in `~/lab/volumes` already), and change the `cadir` line in the client program to the following. Run the client program and report your observation.

```python
cadir = './client-certs'
```

You need to put the corresponding CA's certificate into your `client-certs` folder. Use your client program to find out what CA certificate is needed to verify the `www.example.com` server's certificate, and then copy the certificate from `/etc/ssl/certs` to your own folder. Run your client program again. If you have done everything correctly, your client program should be able to talk to the server.

Copying the CA's certificate to `./client-certs` is not enough. When TLS tries to verify a server certificate, it generates a hash value from the issuer's identity information, uses this hash value as part of the file name, and then uses this name to find the issuer's certificate in `./client-certs`. So you need to rename each CA's certificate using the hash value generated from its subject field, or make a symbolic link out of the hash value. In the following command, `openssl` generates a hash value, which is then used to create a symbolic link.

```
$ openssl x509 -in someCA.crt -noout -subject_hash
4a6481c9

$ ln -s someCA.crt 4a6481c9.0
$ ls -l
total 4
lrwxrwxrwx 1 ... 4a6481c9.0 -> someCA.crt
-rw-r--r-- 1 ... someCA.crt
```

**Additional requirement:** do this task for two different web servers that use different CA certificates (`www.example.com` and `www.example.org`).

### Task 1.c: Experiment with the hostname check

The objective of this task is to help you understand the importance of hostname checks at the client side. Do the following steps with the client program.

- **Step 1:** Get the IP address of `www.example.com`. On the `client`, run `getent hosts www.example.com`. It is `10.8.0.11`.
- **Step 2:** Modify the `/etc/hosts` file, and add the following entry at the end of the file (the IP address is what you got in Step 1).

  ```
  10.8.0.11   www.example2020.com
  ```

- **Step 3:** Switch the following line in the client program between `True` and `False`, and then connect your client program to `www.example2020.com`. Describe and explain your observation.

  ```python
  context.check_hostname = False  # try both True and False
  ```

> **Questions:** **The importance of the hostname check.** Based on this experiment, explain the importance of the hostname check. If the client program does not perform the hostname check, what is the security consequence? Explain.

> **Note:** the `/etc/hosts` file is the same on `seed@VM` and on all three hosts, except the proxy's own (see Task 3). Edit it in place, as root in a host or with `sudo` on `seed@VM`, for example with `nano`. Tools that replace the file, such as `sed -i`, fail with "busy".

> **Differs from SEED:** `dig` asks a DNS server, and this machine has none for these names, so Step 1 uses `getent hosts`, which reads `/etc/hosts`. SEED edits the client container's own `/etc/hosts`.

### Task 1.d: Sending and getting data

In this task you send data to the server and get its response. Since the servers are HTTPS servers, you need to send HTTP requests to the server. Otherwise the server will not understand your request. The following code shows how to send an HTTP request and read the response.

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

**Tasks.** (1) Add the data sending and receiving code to your client program, and report your observation. (2) Modify the HTTP request, so you can fetch an image file of your choice from an HTTPS server (there is no need to display the image).

> **Note:** the stand-in `www.example.com` has an image, `/logo.png`. You can also fetch it with `curl`.

> **Check:** the Check tests Task 1.b. It passes when `openssl s_client -CApath` with `~/lab/volumes/client-certs` verifies both `www.example.com` and `www.example.org`, each for its own name. It reads the folder and changes nothing.
