X.509 证书包含关于一个公钥的数据，以及颁发者对这些数据的签名。这里你用自己的程序检查这个签名：获取一台服务器的证书，再取得颁发者的公钥，用它验证签名。

> **Note:** 网站 `www.example.org` 是运行在这台机器上的替身，地址是 `10.9.0.80`。它的证书链与真实网站的结构相同：一个根 CA、一个中间 CA 和服务器的证书，每一个都用 RSA 和 SHA-256 签名。本实验的根 CA 在这台机器上是受信任的（它在 `/etc/ssl/certs` 里）。在 SEED 展示真实网站输出的地方，你的输出里的名字和数字会不同。

> **Differs from SEED:** SEED 从真实的 Web 服务器下载证书，并让你选一个 `www.example.org` 以外的网站。这台机器不能上网，所以它为 `www.example.org` 运行了一个替身。只有这一个网站，所以大家都用同一个。网站只发送一张证书时，SEED 从 Firefox 里取根 CA 的证书。本实验没有浏览器，它的根 CA 也已经受信任。

### 步骤 1：从 Web 服务器获取证书

1. 把服务器的证书下载到文件 `certs.txt`：

   ```
   $ cd ~/lab
   $ openssl s_client -connect www.example.org:443 -showcerts < /dev/null > certs.txt
   ```

   这条命令连接后会等待输入，`< /dev/null` 让它读不到输入，于是自己结束。终端里仍会出现几行关于连接的信息。

2. 用 `less certs.txt` 查看这个文件（方向键移动，`q` 退出），找到这两张证书。在“Certificate chain”部分，第一张证书的使用者字段（subject，即以 `s:` 开头的那一行）是 `www.example.org`：这是服务器的证书。它的颁发者字段（issuer，即以 `i:` 开头的那一行）说明了它由谁颁发。第二张证书的使用者就是第一张的颁发者，所以第二张属于一个中间 CA。你要用这个 CA 的证书来验证服务器的证书。

3. 把每张证书复制到一个文件里，从含有 `BEGIN CERTIFICATE` 的那一行到含有 `END CERTIFICATE` 的那一行，包括这两行。第一张命名为 `c0.pem`，第二张命名为 `c1.pem`。不必手工复制：`grep -n CERTIFICATE certs.txt` 会打印这些行的行号；再用 `sed -n '5,9p' certs.txt > c0.pem` 这样的命令，就能把第 5 到 9 行复制到 `c0.pem`（行号换成你的）。

如果你只拿到一张证书，那么服务器的证书就是由根 CA 签名的，你需要根 CA 的证书。这里根 CA 的证书在这台机器上已经受信任。

### 步骤 2：从颁发者的证书中提取公钥（e, n）

OpenSSL 可以打印 X.509 证书的属性。`-modulus` 打印 `n`。没有选项能打印 `e`，但你可以打印所有字段，从中找到它。

```
For modulus (n):
$ openssl x509 -in c1.pem -noout -modulus

Print out all the fields, find the exponent (e):
$ openssl x509 -in c1.pem -text -noout
```

### 步骤 3：从服务器的证书中提取签名

没有 OpenSSL 命令能提取签名字段。打印所有字段：签名就是末尾 `Signature Value:` 之后的那一块数字。

```
$ openssl x509 -in c0.pem -text -noout
...
    Signature Algorithm: sha256WithRSAEncryption
    Signature Value:
        84:a8:9a:11:a7:d8:bd:0b:26:7e:52:24:7b:b2:55:9d:ea:30:
        89:51:08:87:6f:a9:ed:10:ea:5b:3e:0b:c7:2d:47:04:4e:dd:
        ......
```

上面的数字是 SEED 的例子，你的会不同。如果签名算法不是基于 RSA 的，就不能用那张证书做这个任务。

把这一块复制到文件 `signature` 里。这里 `sed` 删除到 `Signature Value:` 为止的所有行，剩下的写进文件：

```
$ openssl x509 -in c0.pem -text -noout | sed '1,/Signature Value/d' > signature
```

然后去掉空格和冒号，得到给你的程序用的十六进制字符串。`tr -d` 会删除你指定的字符，`echo` 用来换行：

```
$ cat signature | tr -d '[:space:]:'; echo
```

> **Note:** 这个字符串和模数都比终端的一行长，而从终端复制的文本会在折行处多出换行。更省事的办法是让你的程序从参数（`argv`）里读这些数。shell 会把 `$(COMMAND)` 换成命令打印的内容：`./verify $(cat signature | tr -d '[:space:]:')`。至于模数，在步骤 2 的命令后面加上 `| cut -d= -f2`，就能去掉 `Modulus=`。

### 步骤 4：提取服务器证书的主体

CA 为证书签名的方法是：计算证书的哈希，再为这个哈希签名。所以验证签名时，你也需要这个哈希。哈希是在加上签名之前算出的，所以计算哈希时要去掉签名块。除非你了解证书的格式，否则很难找出参与哈希的是哪一部分。

X.509 证书用 ASN.1（抽象语法标记一，Abstract Syntax Notation One）编码。只要能解析 ASN.1 结构，就能提取任何字段。`openssl asn1parse` 能做到这一点：

```
$ openssl asn1parse -i -in c0.pem
    0:d=0  hl=4 l=1522 cons: SEQUENCE
    4:d=1  hl=4 l=1242 cons:  SEQUENCE           <- 1
    8:d=2  hl=2 l=   3 cons:   cont [ 0 ]
   ... ...
 1250:d=1  hl=2 l=  13 cons:  SEQUENCE           <- 2
 1252:d=2  hl=2 l=   9 prim:   OBJECT            :sha256WithRSAEncryption
 1263:d=2  hl=2 l=   0 prim:   NULL
 1265:d=1  hl=4 l= 257 prim:  BIT STRING
```

这些数字是 SEED 的例子，你的偏移量会不同。每行开头的数字是偏移量。标着 1 的字段是证书的主体，也就是参与哈希的部分；标着 2 的字段是签名块。在 SEED 的例子里，主体从偏移量 4 到 1249，签名块从 1250 到末尾。在 X.509 证书里，主体总是从偏移量 4 开始；它在哪里结束，取决于证书的长度。

1. 用 `-strparse` 取出偏移量 4 处的字段，也就是不含签名块的主体：

   ```
   $ openssl asn1parse -i -in c0.pem -strparse 4 -out c0_body.bin -noout
   ```

2. 计算它的哈希：

   ```
   $ sha256sum c0_body.bin
   ```

### 步骤 5：验证签名

现在你有了 CA 的公钥、CA 的签名和服务器证书的主体。用你自己的程序验证签名。CA 签的是前面加了填充的哈希，格式是 PKCS#1 v1.5（[数字签名](#concepts-digital-signatures)）：依次是字节 `00 01`、许多 `FF` 字节、`00`、几个表明哈希算法的固定字节，最后是哈希。`BN_bn2hex` 不打印开头的 `00`。

OpenSSL 有一条命令能替你验证证书，但这个任务要求用你自己的程序。之后再用它检验你的答案。`-untrusted` 用来给出中间 CA 的证书：

```
$ openssl verify -untrusted c1.pem c0.pem
```

> **Questions:** 你的程序从签名算出了什么？它怎样判断签名是否有效？
