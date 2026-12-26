### 主机

本实验的 DNS 系统有四台域名服务器，各自承担 DNS 基础设施中的一种角色。在现实中，它们位于不同的网络；这里为了简单，它们共用一个网络 `10.9.0.0/24`。它们的角色是：

- 本地 DNS 服务器 `local-dns`，`10.9.0.53`：为其他计算机完成 DNS 解析过程。
- 根服务器 `root-server`，`10.9.0.30`：负责根区域的域名服务器。
- `edu` 服务器 `edu-server`，`10.9.0.60`：负责 `edu` 区域的域名服务器，这个区域是一个顶级域（TLD）。
- `example.edu` 服务器 `example-edu`，`10.9.0.65`：负责 `example.edu` 区域的域名服务器。

每台域名服务器都是 BIND 9，运行在一台主机（一个网络命名空间）上。每台主机在自己的标签页里有一个 root shell。在任何终端里，`seedsh HOST` 都能打开一台主机的 shell，`seedhosts` 列出所有主机。你的第一个标签页 `seed@VM` 是地址为 `10.9.0.1` 的虚拟机，也就是讲义里说的“虚拟机（容器之外）”。你在这里运行 `dig`。

### 配置文件

每台域名服务器都有自己的 `/etc/bind` 目录。除本地 DNS 服务器外，所有域名服务器都有相同的两个文件 `named.conf` 和 `named.conf.options`；每台还有自己的区域文件，以及自己的 `named.conf.seedlabs`，后者由 `named.conf` 引入。本地 DNS 服务器有 `named.conf`、`named.conf.options`、一个空的提示文件 `root.hints`，以及一个指向这个提示文件的 `named.conf.default-zones`。

在主机的标签页里，它的目录是 `/etc/bind`。在 `seed@VM` 标签页里，同样的文件在 `/etc/netns/<host>/bind`（要用 `sudo`）。停止并重新启动实验后，你的修改仍然保留。

每台服务器都把自己的工作目录、转储文件、pid 文件和会话密钥放在自己的 `/etc/bind` 里，所以四台服务器不会共用它们。`rndc dumpdb -cache` 把服务器的缓存写入 `/etc/bind/dump.db`。

### 重新加载服务器

所有域名服务器都已经在运行，用的是 SEED 一开始给你的配置。每个任务里，你要按任务的说明做出修改，然后让服务器加载这些修改。在那台服务器的标签页里：

- 修改区域文件或 `root.hints` 之后，运行 `rndc reload`。
- 在 `named.conf` 或 `named.conf.seedlabs` 里添加 `zone` 条目之后，运行 `rndc reconfig`。
- 如果服务器停止了，用 `named -c /etc/bind/named.conf` 重新启动它。

### 不能上网

这台机器不能上网。真实的域名服务器都无法访问，比如根区域里 `com` 和 `net` 的服务器。所以，需要这些服务器的名字（`www.example.com`、`www.example.net`、`www.syr.edu`）会从你的本地 DNS 服务器得到 `SERVFAIL`。任务要求你用 `dig <name> NS` 查找真实的域名服务器时，请在你自己的电脑上查。

### 检查

任务 1、2、4、5 和 6 有检查按钮。每项检查都像讲义那样，在虚拟机上用 `dig` 发送 DNS 查询，从不读取你的文件。检查 5 和 6 还会清空本地 DNS 服务器的缓存，再用 `rndc dumpdb -cache` 把缓存读出来，这会覆盖它的 `/etc/bind/dump.db`。每个任务末尾的检查框写明了该任务的检查看什么。

> **Differs from SEED:** SEED 把域名服务器放在 Docker 容器里运行，每次修改后都要用 `docker-compose` 重新构建。这里它们是主机，随实验一起启动，没有什么需要重新构建：你只需重新加载服务器。SEED 的容器用 `service named start` 启动 BIND。
>
> - SEED 的容器名是 `example-edu-10.9.0.65` 这样的形式。这里的主机是 `example-edu`、`edu-server`、`root-server` 和 `local-dns`。
> - SEED 的服务器把工作目录和转储文件放在 `/var/cache/bind`。这里每台服务器把它们，连同 pid 文件和会话密钥，放在自己的 `/etc/bind` 里。选项文件里没有 `dnssec-enable`（BIND 9.20 已经去掉了它；验证由 `dnssec-validation no` 关闭），也没有 IPv6。本地 DNS 服务器还允许所有客户端使用递归，SEED 用的旧版 BIND 默认就是这样。
> - 本地 DNS 服务器的提示文件是 `/etc/bind/root.hints`，不是 `/usr/share/dns/root.hints`。
> - SEED 的虚拟机和容器能上网；这台机器不能。
> - 检查按钮是额外加的，SEED 没有。
