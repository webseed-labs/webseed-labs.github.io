现在来看网站怎样用公钥证书保护网页浏览：用你的证书在 Apache 中建立一个 HTTPS 网站。Apache 支持 HTTPS，所以你只需要配置它，让它知道去哪里找私钥和证书。这台机器上已经有一个 `bank32.com` 的 HTTPS 网站；以它为例。

一台 Apache 服务器可以同时托管多个网站。对每个网站，它都需要知道存放网站文件的目录。这由网站的 `VirtualHost` 条目说明，条目写在 `/etc/apache2/sites-available` 里的一个文件中。文件 `bank32_apache_ssl.conf` 里有下面这个条目（`~/lab/volumes` 里有一份副本）：

```
<VirtualHost *:443>
    DocumentRoot /var/www/bank32
    ServerName www.bank32.com
    ServerAlias www.bank32A.com
    ServerAlias www.bank32B.com
    DirectoryIndex index.html
    SSLEngine On
    SSLCertificateFile    /certs/bank32.crt    (1)
    SSLCertificateKeyFile /certs/bank32.key    (2)
</VirtualHost>
```

它建立了 HTTPS 网站 `https://www.bank32.com`（`443` 端口是 HTTPS 的默认端口）。`ServerName` 给出网站的名称，`DocumentRoot` 说明网站文件存放在哪里。有了 `ServerAlias` 条目，网站可以有其他名称。第（1）行和第（2）行告诉 Apache 服务器证书和私钥在哪里：在 `/certs` 目录里。

> **Note:** Apache 运行在这台机器上。用 `sudo` 直接修改它的站点文件 `/etc/apache2/sites-available/bank32_apache_ssl.conf` 和 `/certs` 里的文件。下面命令中的 `#` 提示符表示 root：用 `sudo` 运行它们，例如 `sudo service apache2 start`。

要让网站工作，必须启用 Apache 的 `ssl` 模块，还必须启用这个网站。下面的命令完成这两件事；它们已经在这台机器上运行过了：

```console
# a2enmod ssl                 // 启用 SSL 模块
# a2ensite bank32_apache_ssl  // 启用这个文件描述的网站
```

### 启动 Apache 服务器

Apache 不会自动启动，因为你需要输入解锁私钥的密码。用下面第一条命令启动它：

```console
// Start the server
# service apache2 start

// Stop the server
# service apache2 stop

// Restart a server
# service apache2 restart
```

Apache 启动时，会加载每个 HTTPS 网站的私钥。`bank32` 的密钥是加密的，所以 Apache 会要求你输入解密它的密码：`dees`。一切设置妥当后，你就能浏览这个网站，浏览器和服务器之间的所有流量都是加密的。

### 你自己的 HTTPS 网站

你的证书是给 `www.bank32.com` 的，也就是上面那个站点已经使用的名称。所以让那个站点改用你的证书，替掉示例证书：

1. 用 `sudo` 把你的 `server.crt` 和 `server.key` 复制到 `/certs`。
2. 在站点文件 `/etc/apache2/sites-available/bank32_apache_ssl.conf` 里，把 `SSLCertificateFile` 和 `SSLCertificateKeyFile` 两行改成指向你的 `server.crt` 和 `server.key`（用 `sudo nano` 编辑）。
3. 重启 Apache，在它询问时输入你私钥的口令（`dees`）。
4. 访问你的 Web 服务器，URL 以 `https` 开头，不是 `http`。

> **Questions:** 访问你的网站时会发生什么？你很可能不会成功：为什么？（SEED 把原因留给你自己去找。）

然后解决这个问题，再访问一次你的 HTTPS 网站。

> **Note:** 这里没有浏览器。用 `curl` 访问网站，用 `openssl s_client -connect 10.9.0.80:443 -servername <name>` 查看 Apache 发送的内容。`curl --cacert FILE` 让这条 `curl` 命令信任 `FILE` 中的 CA 证书，而不是这台机器的 CA 证书。要让整台机器信任某个 CA 证书，把它复制到 `/usr/local/share/ca-certificates`，然后运行 `sudo update-ca-certificates`。和 SEED 一样，访问为什么失败、该给这些工具提供什么，由你自己去弄清。

> **Differs from SEED:** SEED 在容器里运行 Apache，和容器共享一个文件夹，并使用 Firefox。这里 Apache 运行在这台机器上，也没有浏览器。所以 SEED 讲共享文件夹的那段，以及把证书加载到 Firefox 的步骤，这里都省略了。

> **Check:** `10.9.0.80:443` 上的 Apache 会为你 `server.crt` 中的第一个 DNS 名称给出一张证书。当这张证书能针对这个主机名、用你自己 CA 的 `ca.crt` 验证通过时，检查通过。Apache 必须在运行：检查运行期间，不要停止它，也不要移动它的文件。
