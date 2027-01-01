你的隧道能传送数据包，但不保护它们。在这个任务里，你用 TLS 保护隧道；只有受保护的隧道才算 VPN 隧道。

安全的隧道需要两样东西。一是机密性：经过隧道的内容是加密的。二是完整性：没有人能篡改或重放隧道里的流量，这由消息认证码（MAC）保证。传输层安全协议（TLS）两样都能提供：见[用 TLS 保护隧道](#concepts-tls-for-the-tunnel)。

1. TLS 通常建立在 TCP 之上。SEED 的示例 VPN 客户端和服务器用的是 UDP，所以如果你的也用 UDP，先把代码里的 UDP 通道换成 TCP 通道。TCP 传送的是字节流，不是数据包：一次 `read()` 可能返回半个数据包，也可能返回连在一起的两个。接收方必须知道每个数据包在哪里结束，所以先发送数据包的长度（比如用两个字节），再发送数据包。
2. 试一试 WebSeed 写的小型 TLS 服务器和客户端 `tlsserver.c` 和 `tlsclient.c`，并读懂它们：它们演示了你需要的 OpenSSL 调用。TLS 服务器必须有一个证书和对应的私钥。下面第二条命令生成一对供测试用，任务 4 会把它换掉。在 `seed@VM` 标签页里运行：

   ```
   $ cd ~/lab/volumes
   $ openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=test" -keyout server.key -out server.crt
   $ gcc -o tlsserver tlsserver.c -lssl -lcrypto
   $ gcc -o tlsclient tlsclient.c -lssl -lcrypto
   ```

   在 `server` 标签页里运行 `./tlsserver`，再在 `client` 标签页里运行 `./tlsclient 10.9.0.11`。
3. 在你的隧道两端之间建立一个 TLS 会话，让隧道的数据包经由它传送。用 OpenSSL 自己编写 TLS 部分（`gcc ... -lssl -lcrypto`）。[OpenSSL 的手册](https://docs.openssl.org/3.5/man3/)介绍了每个调用。SEED 教材 *Computer & Internet Security: A Hands-on Approach, 2nd Edition* 的第 25 章讲解了一个示例 TLS 客户端和服务器（`tlsclient` 和 `tlsserver`）。
4. 抓取隧道里的流量，确认它是加密的：在 `seed@VM` 标签页里运行 `sudo tcpdump -i seednet -n -X`，或者用 `-w` 把抓包保存下来。`seed@VM` 标签页可以通过 `seednet` 网桥嗅探整个 `10.9.0.0/24` 网络。

流量分析工具靠端口号识别 TLS/SSL 流量：它知道 `443` 是 HTTPS 的默认端口，但你的 VPN 服务器监听的是另一个非标准端口。SEED 还讲了两个步骤：在 Wireshark 里添加你的端口，以及用服务器的私钥解密流量。这两步只适用于 Wireshark。`tcpdump` 按原样显示数据包，不会解密。

> **Questions:** 在你的抓包里，每个数据包的哪些部分还能读懂，哪些看起来是随机的？`seednet` 上的人仍然能知道你这条隧道的哪些情况？

> **Differs from SEED:** SEED 的示例 `tlsclient` 和 `tlsserver` 不在它的代码仓库里，所以这里没有；你文件夹里同名的程序是 WebSeed 写的。
SEED 用 Wireshark 展示流量。

> **Check:** 检查 03 做和检查 02 一样的 ping，只有当 `seednet` 上 `10.9.0.5` 和 `10.9.0.11` 之间的隧道流量是 TLS 时才通过。一个填充内容和大小都随机的 ping 穿过隧道时，检查抓取 `seednet` 上的每个 IP 数据包。下面几点全部成立，检查才通过。两台机器之间的每个数据包都是 TCP，并且没有 ICMP 回显数据包经过 `seednet`。TCP 连接的数据是一串 TLS 记录（抓包里不需要有握手，因为你的隧道已经建好了）。ping 的填充内容和地址 `192.168.60.5` 不出现在 `seednet` 的任何数据包里。两个方向上，应用数据记录的字节看起来都是随机的。以明文发送数据包的隧道，即使套上看起来像 TLS 的头部，也通不过。让客户端和服务器保持运行，检查结束前不要自己运行 `ping`。
