证书颁发机构（CA）签发数字证书，每张证书都证明其中指名的主体拥有某个公钥。商业 CA 充当根 CA（SEED 编写这个实验时，VeriSign 是最大的一家），你要付钱给它们才能得到证书。在这个实验里你不用付钱给任何人：你自己成为一个根 CA，再用它为别人（例如服务器）签发证书。这里你要建立这个 CA，并生成它的证书。

其他证书通常由另一个 CA 签名，但根 CA 的证书是自签名的。根 CA 的证书通常预装在操作系统、Web 浏览器和其他依赖 PKI 的软件里，这些软件无条件地信任它们。

### 配置文件

OpenSSL 的 `ca`、`req` 和 `x509` 命令使用一个配置文件，扩展名通常是 `.cnf`。OpenSSL 默认使用 `/usr/lib/ssl/openssl.cnf`。你需要修改它，所以在副本上改：

1. 把 `/usr/lib/ssl/openssl.cnf` 复制到你的工作目录 `~/lab/volumes`，命名为 `myCA_openssl.cnf`。任务 3 的命令会按这个名字让 OpenSSL 使用这份副本。
2. 准备好它的 `[ CA_default ]` 一节列出的东西。创建子目录、一个空的 `index.txt`，以及一个 `serial` 文件，里面以文本形式存放一个数（例如 `1000`）：

   ```
   [ CA_default ]
   dir             = ./demoCA         # Where everything is kept
   certs           = $dir/certs       # Where the issued certs are kept
   crl_dir         = $dir/crl         # Where the issued crl are kept
   database        = $dir/index.txt   # database index file.
   #unique_subject = no               # Set to 'no' to allow creation of
                                      # several certs with same subject.
   new_certs_dir   = $dir/newcerts    # default place for new certs.
   serial          = $dir/serial      # The current serial number
   ```

   这些路径都相对于 `./demoCA`。在 `~/lab/volumes` 里创建它们：

   ```
   $ cd ~/lab/volumes
   $ mkdir -p demoCA/certs demoCA/crl demoCA/newcerts
   $ touch demoCA/index.txt
   $ echo 1000 > demoCA/serial
   ```

3. 取消注释 `unique_subject` 那一行，允许多张证书有相同的主体：在这个实验里，你很可能会生成好几张这样的证书。

### 证书颁发机构

你的 CA 需要一张自签名证书。这让 CA 完全受信任，它的证书就是根证书。

1. 生成 CA 的密钥和证书：

   ```
   openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
               -keyout ca.key -out ca.crt
   ```

   这条命令会要求你输入密码。不要忘了它：每次用这个 CA 签发证书，你都要输入这个口令。它还会询问主体信息，例如 Country Name 和 Common Name。它生成两个文件：`ca.key` 存放 CA 的私钥，`ca.crt` 存放它的公钥证书。

   你也可以在命令行上给出主体和密码，这样就什么都不会问。这里 `-subj` 设置主体，`-passout pass:dees` 把密码设为 `dees`：

   ```
   openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 \
               -keyout ca.key -out ca.crt \
               -subj "/CN=www.modelCA.com/O=Model CA LTD./C=US" \
               -passout pass:dees
   ```

2. 查看 X509 证书和 RSA 密钥解码后的内容。`-text` 把内容解码成纯文本；`-noout` 不打印编码后的版本：

   ```
   openssl x509 -in ca.crt -text -noout
   openssl rsa  -in ca.key -text -noout
   ```

> **Note:** 在这台机器上，生成 4096 位的密钥要几秒钟。

> **Questions:** 根据这两条命令的输出：
>
> - 证书的哪一部分表明它是 CA 的证书？
> - 哪一部分表明它是自签名的？
> - RSA 有公钥指数 `e`、私钥指数 `d`、模数 `n`，以及两个秘密的数 `p` 和 `q`，满足 `n = pq`。在你的证书和密钥文件里找出它们各自的值。

> **Check:** 当 `~/lab` 下名为 `ca.crt` 的文件是一张自签名证书，并且声明自己属于 CA 时，检查通过。它必须是你自己的 CA 的证书，而不是 ModelCA 的。
