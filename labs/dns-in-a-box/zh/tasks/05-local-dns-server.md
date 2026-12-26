计算机需要一个主机名的 IP 地址（或者反过来）时，会去问一个帮手：本地 DNS 服务器（它不一定在本地）。本地 DNS 服务器完成整个 DNS 解析过程，再把结果发回给这台计算机。这里你要在 `local-dns` 主机上设置本地 DNS 服务器。

### 根提示文件

如果本地 DNS 服务器在缓存里找不到答案，就会从根服务器开始，一步一步地向外部的域名服务器获取答案。所以它需要知道根服务器的 IP 地址。

BIND 的配置文件 `/etc/bind/named.conf` 引入了 `/etc/bind/named.conf.default-zones`，其中有一个根区域的条目。这个条目指明根区域的提示文件，本地 DNS 服务器就是靠这个文件知道根服务器的 IP 地址的。SEED 的条目是：

```
zone "." {
	type hint;
	file "/usr/share/dns/root.hints";
};
```

> **Note:** 在 `local-dns` 上，`/etc/bind/named.conf.default-zones` 里的区域条目指明的是空文件 `/etc/bind/root.hints`，而不是上面的 `/usr/share/dns/root.hints`。

根提示文件列出根区域的域名服务器（真实的根区域有 13 台），以及它们的 IPv4 和 IPv6 地址。下面是真实文件的一个片段：

```
.                        3600000      NS    A.ROOT-SERVERS.NET.
A.ROOT-SERVERS.NET.      3600000      A     198.41.0.4
A.ROOT-SERVERS.NET.      3600000      AAAA  2001:503:ba3e::2:30
...
```

1. 在 `local-dns` 标签页里，向空文件 `/etc/bind/root.hints` 添加记录，让你的本地 DNS 服务器使用你的根服务器，而不是真实的根服务器。
2. 运行 `rndc reload`，让服务器加载你的修改。

### 测试

在虚拟机的 `seed@VM` 标签页里，向本地 DNS 服务器发送下面这些 DNS 查询，它的 IP 地址是 `10.9.0.53`：

```
$ dig @10.9.0.53 www.example.edu
$ dig @10.9.0.53 www.example.com
$ dig @10.9.0.53 www.example.net
$ dig @10.9.0.53 www.syr.edu
$ dig @10.9.0.53 www.xyz.<TLD registered with your root server>
$ dig @10.9.0.53 www.xyz.<TLD not registered with your root server>
```

> **Note:** 这台机器不能上网，所以你的根服务器指向的真实服务器（比如 `a.gtld-servers.net`）都无法访问。需要它们的名字，比如 `www.example.com`，会得到 `SERVFAIL`。

> **Questions:** 本地 DNS 服务器对每个名字怎样应答？为什么？把第一条查询再发一次：有什么变化？为什么？[缓存与 TTL](#concepts-caching-and-ttl) 有助于回答第二个问题。

> **Differs from SEED:** SEED 用 `docker-compose` 构建并启动容器。这里服务器已经在运行。上面的区域条目是 SEED 的：SEED 的镜像会把 `root.hints` 复制到 `/usr/share/dns/`。SEED 的容器能上网；这台机器不能。

> **Check:** 检查先像任务 1、2、4 的检查那样，测试这三个任务构成的委派链。然后它清空本地 DNS 服务器的缓存（`rndc flush`），从虚拟机向它查询 `www.example.edu`，再用 `rndc dumpdb -cache` 读出它的缓存。这一步会覆盖 `local-dns` 上的 `/etc/bind/dump.db`（想保留的转储请先复制一份）。通过的条件有两个。一是本地 DNS 服务器给出的地址与 `example.edu` 服务器给出的相同，并且是解析得到的答案，而不是以该区域自己的服务器身份给出的。二是它的缓存里有根服务器对 `edu` 的转介，以及 `edu` 服务器对 `example.edu` 的转介：这说明它是从根开始解析的。走捷径，比如在 `local-dns` 上放一份区域的副本，或者使用转发器，都不能通过。
