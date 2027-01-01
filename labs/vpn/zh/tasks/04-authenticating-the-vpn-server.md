建立 VPN 之前，两端都必须检查对方。VPN 客户端要确认服务器不是冒牌的。VPN 服务器要确认用户可以使用私有网络。在这个任务里，你让客户端检查服务器；服务器检查客户端放在任务 5。

服务器通常用公钥证书证明自己的身份，就像 HTTPS 中的 Web 服务器那样。VPN 服务器从证书颁发机构（CA）获得证书。客户端连接时，服务器用证书证明自己就是预期的服务器。你可以从头编写一个认证协议（比如 TLS/SSL），但 OpenSSL 已经完成了大部分工作。把 TLS 会话配置正确，OpenSSL 就会替你做这些检查。

服务器认证要做三项检查（见[认证服务器](#concepts-authenticating-the-server)）：

- 服务器的证书有效。
- 服务器拥有这个证书。
- 服务器是预期的服务器。如果用户想访问 `example.com`，服务器就必须是 `example.com`，而不是别的网站。

你的 `miniVPN` 必须能和不同机器上的 VPN 服务器配合使用，所以不要把 VPN 服务器的主机名硬编码在程序里。主机名由用户在命令行上输入。这个名字代表用户的意图：在第三项检查里用它，也用它查出服务器的 IP 地址。你文件夹里的 `hostname.c` 演示了怎样由主机名得到 IP 地址。它查的是 `www.example.com`，这个名字在这里没有地址：换成 `server` 再试。

1. 建立你自己的 CA。PKI 实验讲了怎样充当 CA 并签发证书。
2. 给服务器取个名字：名字里要包含你的姓，不要用 `vpnlabserver.com`。用你的 CA 为这个名字给服务器签发证书。下面的命令在 `~/lab/volumes` 里运行，为名叫 `vpn.example.com` 的服务器完成第 1 步和第 2 步：把这个名字换成你的服务器的名字。

   ```
   // The CA's private key and certificate
   openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=My VPN CA" -keyout ca.key -out ca.crt

   // The server's private key, and a request for a certificate
   openssl req -newkey rsa:2048 -nodes -subj "/CN=vpn.example.com" -keyout server.key -out server.csr

   // The server's certificate, signed by the CA
   openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -out server.crt
   ```

3. 把这个名字和服务器地址 `10.9.0.11` 加进 `/etc/hosts`，让 `client` 能解析它。所有主机共用这个文件：在 `seed@VM` 里用 `sudo` 编辑它。
4. 把你的 CA 证书交给客户端。客户端要验证服务器，就需要签发服务器证书的那个 CA 的证书。OpenSSL 在文件夹里按证书主题（subject）字段的哈希查找 CA 证书。把证书保存在一个文件夹里，再创建一个指向它的符号链接（或者把它改名），用它主题的哈希命名：

   ```
   $ mkdir ~/lab/volumes/ca
   $ cp ~/lab/volumes/ca.crt ~/lab/volumes/ca/
   $ cd ~/lab/volumes/ca
   $ openssl x509 -in ca.crt -noout -subject_hash
   (a hash is printed)

   $ ln -s ca.crt $(openssl x509 -in ca.crt -noout -subject_hash).0
   ```


5. 配置客户端的 TLS 会话，让它用命令行上给出的名字做这三项检查。在 `SSL_connect()` 之前，用三个调用来设置：[`SSL_CTX_load_verify_locations()`](https://docs.openssl.org/3.5/man3/SSL_CTX_load_verify_locations/) 指定 CA 证书在哪里，[`SSL_CTX_set_verify()`](https://docs.openssl.org/3.5/man3/SSL_CTX_set_verify/) 指定检查失败时怎么办，[`SSL_set1_host()`](https://docs.openssl.org/3.5/man3/SSL_set1_host/) 指定预期的名字。

6. 第三项检查的两种结果都试一试：一是认证成功，服务器就是预期的服务器；二是认证失败，服务器不是预期的服务器。试第二种时，用一个指向 `10.9.0.11`、但不是证书上那个名字的名字：`/etc/hosts` 里已经有 `server` 了。

> **Questions:** 你代码里的哪几行分别完成这三项检查？第三项检查失败时，你的客户端怎么做？

> **Differs from SEED:** 这里没有互联网，所以略去了 SEED 中连接 Google 真实服务器的例子（`./tlsclient www.google.com 443`）。
