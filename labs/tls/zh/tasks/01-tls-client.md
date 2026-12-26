在这个任务中，你在 `client` 机器上用 Python 一部分一部分地编写一个 TLS 客户端。每一部分都展示 TLS 程序必须做对的一件事：握手、它信任的 CA、它检查的主机名，以及它发送的数据。

### 任务 1.a：TLS 握手

客户端和服务器要安全地通信，先得商定加密算法和密钥、消息认证码（MAC）算法，以及密钥交换算法。这正是 TLS 握手的主要工作（[握手](#concepts-the-handshake)）。

下面这个程序 `~/lab/volumes/handshake.py` 与第一个参数指定的服务器握手，并打印服务器的证书：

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

> **Note:** SEED 自带的 `handshake.py`，也就是你文件夹里的那个，还会打印密码算法和服务器的名字，上面的代码没有这两项。

1. 在 `seed@VM` 标签页里，用 `tcpdump` 观察网桥 `seednet` 上客户端的流量：运行 `sudo tcpdump -i seednet -n host 10.9.0.5`。如果想把流量存到文件里，改为运行 `sudo tcpdump -i seednet -n -w ~/lab/tls.pcap host 10.9.0.5`。
2. 在 `client` 标签页里，进入 `/home/seed/lab/volumes`，对 `www.example.com` 运行这个程序：

   ```
   root@client:/home/seed/lab/volumes# ./handshake.py www.example.com
   ```

3. 程序会停两次：一次在 TCP 连接建立之后，一次在握手之后。每次停下时，看一看到目前为止抓到的数据包，再按回车。
4. 再对 `www.example.org` 运行一次。

如果回答思考题需要，可以往程序里添加代码。Python `ssl` 模块的手册可以在网上找到。

> **Questions:** 客户端和服务器用的是哪种密码算法？`/etc/ssl/certs` 是做什么用的？程序的哪一步触发了 TCP 握手，哪一步触发了 TLS 握手？两者有什么关系？

> **Differs from SEED:** 网站服务器是这台机器上的替身，不是真实的互联网网站；抓包用 `tcpdump`，不用 Wireshark。

### 任务 1.b：CA 的证书

在任务 1.a 中，客户端信任 `/etc/ssl/certs` 里的每一个 CA。现在给它一个自己的文件夹 `client-certs`，里面只有你放进去的 CA 证书。这个文件夹已经在 `~/lab/volumes` 里了。

光有证书，CA 文件夹还不能用。为了找到服务器证书的颁发者，TLS 会计算颁发者身份的哈希值，然后在文件夹里找以这个哈希值命名的文件。所以每张 CA 证书的名字都要由它主题字段的哈希值构成：把证书改成这个名字，或者建一个以它命名的符号链接。下面 `openssl` 打印出哈希值，`ln` 建立链接：

```
$ openssl x509 -in someCA.crt -noout -subject_hash
4a6481c9

$ ln -s someCA.crt 4a6481c9.0
$ ls -l
total 4
lrwxrwxrwx 1 ... 4a6481c9.0 -> someCA.crt
-rw-r--r-- 1 ... someCA.crt
```

1. 在你的客户端程序里，把 `cadir` 这一行改成：

   ```python
   cadir = './client-certs'
   ```

2. 对 `www.example.com` 运行客户端。
3. 用你的客户端程序找出是哪张 CA 证书验证了 `www.example.com` 的证书。把这张证书从 `/etc/ssl/certs` 复制到 `client-certs`，并给它起哈希名。
4. 再运行一次客户端。如果一切正确，它现在就能和服务器通信了。
5. 对 `www.example.org` 做同样的事，它用的是另一个 CA。两个网站都必须能用这一个文件夹验证通过。

> **Questions:** `client-certs` 里没有证书时，客户端做了什么？为什么？每个网站各需要哪个 CA？你是怎么看出来的？

### 任务 1.c：试验主机名检查

证书能通过验证还不够：客户端还必须检查这张证书是不是签给它所请求的名字的（[检查服务器的证书](#concepts-checking-the-servers-certificate)）。在这个任务中，你给 `www.example.com` 的服务器起第二个名字，看看这项检查会怎么做。

> **Note:** 除了代理自己的那份（见任务 3），`seed@VM` 和三台主机上的 `/etc/hosts` 是同一个文件。直接在原文件上编辑：在主机里以 root 身份，或者在 `seed@VM` 上用 `sudo`，比如用 `nano`。`sed -i` 这类会替换文件的工具会失败，报错“busy”。

1. 获取 `www.example.com` 的 IP 地址：在 `client` 标签页里运行 `getent hosts www.example.com`。地址是 `10.8.0.11`。
2. 在 `/etc/hosts` 末尾加上这一行（IP 地址就是第 1 步得到的那个）：

   ```
   10.8.0.11   www.example2020.com
   ```

3. 用你的客户端程序连接 `www.example2020.com`：这一行设为 `True` 时连一次，设为 `False` 时再连一次：

   ```python
   context.check_hostname = False  # try both True and False
   ```

> **Questions:** 两种设置下各发生了什么？为什么？如果客户端不检查主机名，会带来什么安全后果？

> **Differs from SEED:** `dig` 要询问 DNS 服务器，而这台机器上没有负责这些名字的 DNS 服务器。所以第 1 步改用 `getent hosts`，它读取 `/etc/hosts`。SEED 编辑的是客户端容器自己的 `/etc/hosts`。

### 任务 1.d：发送和接收数据

现在向服务器发送一个请求，并读取它的响应。这些服务器是 HTTPS 服务器，所以请求必须是 HTTP 请求，否则服务器看不懂。下面的代码发送一个请求，并打印响应：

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

1. 把这段代码加到你的客户端程序里，放在握手之后，然后对 `www.example.com` 运行。
2. 修改 HTTP 请求，让它从 HTTPS 服务器获取图片文件。不需要显示图片。

> **Note:** 替身网站 `www.example.com` 上有一张图片 `/logo.png`。你也可以用 `curl` 获取它。

> **Questions:** 响应由哪几部分组成？图片的响应和网页的响应有什么不同？

> **Check:** 这项检查测试的是任务 1.b。用 `openssl s_client -CApath` 加上 `~/lab/volumes/client-certs`，如果能按各自的名字验证 `www.example.com` 和 `www.example.org` 两个网站，检查就通过。它只读取这个文件夹，不做任何改动。
