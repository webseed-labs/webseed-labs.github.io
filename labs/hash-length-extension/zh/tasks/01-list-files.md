先像合法客户端那样使用服务器：这样的客户端知道一个密钥，所以能计算任何请求的 MAC。

列出服务器文件的请求是这样的：

```
http://www.seedlab-hashlen.com/?myname=<name>&uid=<need-to-fill>&lstcmd=1&mac=<need-to-calculate>
```

- `myname` 是你的名字，不含空格。服务器拒绝没有它的请求，MAC 也把它算在内。
- `uid` 是 `~/lab/image_flask/app/LabHome/key.txt` 里的一个用户 ID，这个文件每行是一个 `uid:key` 对。任何 `uid` 都行，配上它的密钥；例子用的是 `1001`，它的密钥是 `123456`。
- `mac` 是密钥和请求参数（`R`，只含参数部分）的 SHA-256 哈希，两者之间用冒号隔开。

1. 用冒号连接密钥和 `R`。以 `JohnDoe` 和 `uid` `1001` 为例：

   ```
   Key:R = 123456:myname=JohnDoe&uid=1001&lstcmd=1
   ```

2. 对结果做哈希，得到 MAC。`-n` 让 `echo` 不在末尾加换行，否则哈希会变：

   ```
   $ echo -n "123456:myname=JohnDoe&uid=1001&lstcmd=1" | sha256sum
   7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3  -
   ```

3. 发送完整的请求：

   ```
   $ curl 'http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&mac=7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3'
   ```

   服务器返回网页，`curl` 显示网页的 HTML，而不是把它渲染出来。URL 两边的引号让 shell 不把 `&` 当作命令分隔符。

4. 现在发送 `download` 命令，配上新的 MAC，确认你拿回了文件的内容。一个请求可以同时带两个命令，比如这个：

   ```
   http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&download=secret.txt&mac=<mac>
   ```

> **Questions:** MAC 正确时，网页上写着什么？改动 `R` 的一个字符，但仍发送旧的 MAC：服务器会怎么做？为什么？

> **Differs from SEED:** SEED 从浏览器发送请求。这里你用 `curl`。
