一家叫 `bank32.com` 的公司（在你的实验里，是你自己的 Web 服务器）想从你的 CA 获得一张公钥证书。它先生成一个证书签名请求（CSR），里面有公司的公钥和身份信息。CSR 发给 CA，CA 核实请求中的身份信息，然后生成证书。

1. 为你的服务器生成一个 CSR。这条命令和生成 CA 自签名证书的那条很像，唯一的区别是 `-x509`。不带它，命令生成请求；带上它，命令生成自签名证书。下面这条是给 `www.bank32.com` 的，也就是本实验里你的 Web 服务器名。

   ```
   openssl req -newkey rsa:2048 -sha256 \
               -keyout server.key -out server.csr \
               -subj "/CN=www.bank32.com/O=Bank32 Inc./C=US" \
               -passout pass:dees
   ```

   它生成一对公钥和私钥，然后用公钥创建一个证书签名请求。

2. 查看 CSR 和私钥解码后的内容：

   ```
   openssl req -in server.csr -text -noout
   openssl rsa -in server.key -text -noout
   ```

### 添加备用名称

很多网站有好几个 URL。例如，`www.example.com`、`example.com`、`example.net` 和 `example.org` 都可以指向同一台 Web 服务器。浏览器执行主机名匹配策略：证书里的通用名必须和服务器的主机名一致，否则浏览器拒绝和服务器通信。

为了让一张证书能有多个名称，X.509 规范定义了可以附加到证书上的扩展。这个扩展叫主体备用名称（SAN）：它把多个主机名放进证书的 `subjectAltName` 字段。

CSR 可以从配置文件或命令行获得这样的字段。这里用命令行（SEED 的 TLS 实验用的是配置文件）。

再生成一次你的 CSR，带上两个备用名称：后面的任务要用到它们。把下面这个选项加到上面的 `openssl req` 命令里。`subjectAltName` 字段还必须包含通用名字段里的名称；否则，通用名就不算有效的名称。

```
-addext "subjectAltName = DNS:www.bank32.com,  \
                          DNS:www.bank32A.com, \
                          DNS:www.bank32B.com"
```

> **Check:** 当 `~/lab` 下名为 `server.csr` 的文件是一个有效的证书签名请求，并且它的主体备用名称中至少有三个 DNS 名称时，检查通过。
