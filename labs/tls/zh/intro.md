### 主机

实验的局域网是 `10.9.0.0/24`。网中有三台机器，它们都是主机（网络命名空间，WebSeed 用它代替容器）：

- `client`：`10.9.0.5`
- `server`：`10.9.0.43`
- `proxy`：`10.9.0.143`

`client`、`server` 和 `proxy` 三个标签页分别是这三台主机上的 root shell。在任意终端里，`seedsh HOST` 都能打开这样一个 shell，`seedhosts` 会列出所有主机。你的第一个终端 `seed@VM` 是 SEED 的虚拟机：`10.9.0.1`，在同一个局域网上。它是任务 3 中的受害者。

### 文件

你的文件在 `~/lab/volumes`（`/home/seed/lab/volumes`）里。SEED 让三台机器共享这个文件夹，这里也一样：在每台主机的终端里，它都是 `/home/seed/lab/volumes`，所以先进入这个文件夹。里面有任务 1 用的 `handshake.py`、任务 2 用的 `server.py`，以及 `client-certs` 和 `server-certs` 两个文件夹。

### 网站

三个网站代替互联网：`www.example.com`、`www.example.org` 和 `www.example.net`。它们运行在这台机器上，地址分别是 `10.8.0.11`、`10.8.0.12` 和 `10.8.0.13`，`/etc/hosts` 把它们的名字映射到这些地址。`www.example.com` 和 `www.example.net` 的证书来自同一个 CA，`www.example.org` 的证书来自另一个 CA。两个 CA 的证书都装在这台机器上，就像真实 CA 的证书一样。`www.example.net` 有一个登录表单。

### 工具

已安装 `openssl`、`curl`、`python3`、`tcpdump` 和 `sudo`。SEED 用 Firefox 的地方，你用 `curl` 或 `openssl s_client`；SEED 用 Wireshark 的地方，你用 `tcpdump`。要观察流量，就在第一个终端里对局域网的网桥运行 `tcpdump`，例如 `sudo tcpdump -i seednet -n tcp port 443`。这里没有网页浏览器，这台机器也无法访问互联网。

### 检查

任务 1、2 和 3 有检查按钮。每项检查都会读取 `~/lab` 下你的文件，并连接网站、你的服务器或你的代理；它不做任何改动。检查 2 和 3 会在 `~/lab` 下寻找你自己的 CA 证书，所以把它（和它的密钥）留在那里。每个任务末尾的检查框说明了该项检查看什么。

> **Differs from SEED:** 这些机器是网络命名空间，不是容器，它们共用一个文件系统。SEED 访问的互联网网站（`www.example.com` 等）在这里是这台机器上的替身网站，它们的证书来自为本实验制作的两个 CA。所以这个实验可以离线完成。这里没有浏览器，也没有 Wireshark。SEED 的 `dig` 和真实网站的地址，换成了 `/etc/hosts` 里的名字。检查按钮是额外加的：SEED 没有。
