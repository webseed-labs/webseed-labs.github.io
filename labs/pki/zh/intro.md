### 文件

你的工作目录是 `~/lab/volumes`（`/home/seed/lab/volumes`）。里面有 `bank32_apache_ssl.conf`（Apache 站点文件的一份副本，供你阅读）和一个 `README.md`。`openssl`、`curl` 和 `sudo` 已经装好。这台机器不能访问互联网，也没有 Web 浏览器。

### Web 服务器

Web 服务器是 Apache，就在这台机器上，地址是 `10.9.0.80`，提供 `www.bank32.com`。它真正的文件是 `/etc/apache2/sites-available/bank32_apache_ssl.conf`、`/var/www/bank32` 里的站点，以及 `/certs` 里的证书和密钥。用 `sudo` 直接修改它们。Apache 一开始没有运行。和 SEED 一样，你要自己用 `sudo service apache2 start` 启动它，并输入它加载的私钥的口令，`bank32` 的口令是 `dees`。

这里没有浏览器，所以你用 `curl` 访问网站（`curl https://<name>`），并用 `openssl s_client -connect 10.9.0.80:443 -servername <name>` 查看 Apache 为某个名称发送的证书。

### DNS 设置

SEED 以 `www.bank32.com` 为例，并要求你给自己的服务器用一个不同的名称。除非你的老师给了你一个名称，否则就用你的姓加上年份，例如 `www.smith2020.com`。你不需要拥有这个域名。把它加到 `/etc/hosts` 里，就能把它映射到服务器的地址（`www.bank32.com` 的条目已经在里面了）：

```
10.9.0.80   www.bank32.com
10.9.0.80   www.smith2020.com
```

### 检查

任务 1 到 4 和任务 6 有检查按钮。每个检查都在 `~/lab` 下的任何位置按名字查找你的文件（`ca.crt`、`server.csr`、`server.crt`），不改动任何东西。检查 4 和检查 6 还会连接 `10.9.0.80:443` 上的 Apache，所以 Apache 必须在运行。每个任务末尾的“检查”一栏说明它的检查看什么。

> **Differs from SEED:** 这里没有容器，也没有浏览器。Web 服务器运行在这台机器上，所以你用 `sudo` 直接修改它的文件，而不是经由共享文件夹复制。SEED 用 Firefox 的地方，你用 `curl` 和 `openssl s_client`。任务 5 用的是在 `/etc/hosts` 里映射的 `www.example.com`，因为没有真实的网站可以冒充。检查要找的文件名和位置，SEED 并没有要求。检查按钮是额外加的：SEED 没有。
