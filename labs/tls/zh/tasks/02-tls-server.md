你的 TLS 服务器运行在 `server` 机器（`10.9.0.43`）上。先建立一个你自己的证书颁发机构（CA），再用这个 CA 的私钥制作服务器的证书。这样会得到四个文件：你的 CA 的证书和私钥（`ca.crt` 和 `ca.key`），以及服务器的证书和私钥（`server.crt` 和 `server.key`）。服务器证书里的通用名称必须包含你的姓和当前年份。

1. 在 `~/lab/volumes` 里，用 PKI 实验中的 `openssl` 命令建立你的 CA，并制作服务器的证书。把服务器的文件放进 `server-certs`。
2. 给你的服务器起个名字：在 `/etc/hosts` 里加一行，把服务器证书的通用名称映射到 `10.9.0.43`。

> **Note:** 把你的 CA 的证书和密钥留在 `~/lab` 下：检查会在那里找。

> **Note:** 生成两个密钥时都不要设口令（用 OpenSSL 的 `-nodes` 选项）。下面的示例服务器和签名命令都不会提示你输入口令，加密的密钥会让它们无法使用。

> **Differs from SEED:** SEED 假定你从 PKI 实验带来这些文件。这里 PKI 实验运行在它自己的机器上，所以你要在本实验的机器上制作它们。

### 任务 2.a：实现一个简单的 TLS 服务器

`~/lab/volumes/server.py` 是一个示例服务器。它对每个连接都返回一个小网页：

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

你的 CA 的证书不在 `/etc/ssl/certs` 里，你也不应该把它加进去，因为那会影响整个系统。把它放进 `./client-certs` 文件夹，并像任务 1.b 那样给它起哈希名。

> **Note:** 这个示例服务器在一次连接失败时就会停止，比如客户端不信任它的证书时（它没有错误处理）。下面每做一次新的尝试之前，都用 `python3 server.py` 把它重新启动。

1. 在 `server` 标签页里，进入 `/home/seed/lab/volumes`，用 `python3 server.py` 启动服务器。
2. 在 `client` 标签页里，把 `cadir` 设为 `/etc/ssl/certs`，用任务 1 的客户端连接服务器的名字。
3. 把 `cadir` 设为 `./client-certs`，再连接一次。

> **Questions:** 用这两个文件夹时各发生了什么？为什么？

> **Differs from SEED:** SEED 自带的 `server.py` 监听端口 4433，加载 `mycert.crt`。这里的文件就是上面的代码，与讲义里的一致。

### 任务 2.b：用浏览器测试服务器程序

浏览器用签发服务器证书的那个 CA 的证书，来验证服务器的证书。你的 CA 不在浏览器的受信任 CA 列表里，所以你要手动加进去。这里由 `seed@VM` 上的 `curl` 扮演浏览器。你的服务器监听端口 `443`，这是 HTTPS 的默认端口。服务器的响应以一个空行开头，所以要给 `curl` 加上 `--http0.9`。

1. 在 `seed@VM` 标签页里，不带你的 CA 访问你的服务器。
2. 带上你的 CA 再访问一次：`curl --cacert ca.crt https://<your name>`。

如果想让这台机器上的所有程序都信任这个 CA（效果相当于把它导入 Firefox），把证书放进 `/usr/local/share/ca-certificates`，再运行 `sudo update-ca-certificates`。做完之后再把它删掉。

> **Questions:** 第一次访问时 `curl` 说了什么？为什么？它信任你的 CA 之后显示了什么？

> **Differs from SEED:** 这里没有浏览器，所以由 `curl` 代替 Firefox。SEED 在 Firefox 里导入 CA：打开页面 `about:preferences#privacy`，点 `View Certificates`，再打开 `Authorities` 标签页，最后选“Trust this CA to identify web sites”。

### 任务 2.c：包含多个名字的证书

很多网站有好几个名字。比如 `www.example.com`、`www.example.org` 和 `example.com` 可以指向同一台网站服务器。如果服务器的证书里没有客户端请求的名字，大多数 TLS 客户端会拒绝这台服务器。所以有多个名字的服务器，需要一张包含多个名字的证书。

X.509 扩展可以给证书附加额外的字段，其中主题备用名称（SAN）扩展可以列出更多名字。用它，你可以在 `subjectAltName` 字段里列出多个主机名。

1. 用你自己的名字写一个配置文件 `server_openssl.cnf`。下面的例子给出了主题字段的内容，并加了一个 `subjectAltName` 字段，列出几个名字，其中包括通配符名字 `*.bank32.com`。这个字段还必须包含通用名称字段里的名字，否则通用名称不会被当作有效的名字。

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

2. 用这条 `openssl req` 命令生成一个密钥对和一个证书签名请求：

   ```
   openssl req -newkey rsa:2048 -config ./server_openssl.cnf -batch \
               -sha256 -nodes -keyout server.key -out server.csr
   ```

3. 让你的 CA 复制这个扩展。出于安全考虑，CA 默认不会把请求里的扩展字段复制到它签发的证书中。允许复制的选项 `copy_extensions` 在 OpenSSL 的配置文件里是注释掉的，这个文件是 `/usr/lib/ssl` 里的 `openssl.cnf`。不要改这个全系统共用的文件。把它复制到你自己的文件夹，命名为 `myopenssl.cnf`，然后在副本里去掉这一行的注释：

   ```
   # Extension copying option: use with caution.
   copy_extensions = copy
   ```

4. 用请求（`server.csr`）制作服务器的证书（`server.crt`）。这条命令把请求里的所有扩展字段都复制到证书中。和 PKI 实验里的命令一样，它需要配置文件 `[ CA_default ]` 部分列出的那些文件夹和文件。

   ```
   openssl ca -md sha256 -days 3650 -policy policy_anything -config ./myopenssl.cnf -batch \
              -in server.csr -out server.crt \
              -cert ca.crt -keyfile ca.key
   ```

5. 把新的 `server.crt` 和 `server.key` 放进 `server-certs`，然后重启你的服务器。
6. 证明你的服务器支持多个主机名，包括你的域名下的任意主机名：在 `/etc/hosts` 里把它的几个名字映射到 `10.9.0.43`，然后逐个连接。

> **Questions:** 服务器的证书现在适用于哪些名字？通配符覆盖的名字能通过验证吗？

> **Check:** 检查通过的条件是：`10.9.0.43:443` 上的服务器返回一张证书，以证书主题备用名称中的某个名字为准，这张证书能用你制作的 CA 证书验证通过。你制作的 CA 证书，是指 `~/lab` 下一张标明 `CA:TRUE` 的自签名证书（`.crt`、`.pem` 或 `.cert` 文件）。检查从 `~/lab` 下由你的 CA 签发的证书中取名字，通配符名字除外。检查不使用替身网站的 CA。检查运行期间，让你的服务器在 `server` 上保持运行，也不要让任何客户端连着它：示例服务器一次只服务一个连接。
