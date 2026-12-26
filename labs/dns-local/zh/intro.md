### 机器

局域网是 `10.9.0.0/24`。这些机器都是主机（网络命名空间，WebSeed 用它代替容器）。前三台各有一个标签页，里面是它的 root shell：

- `user`，地址 `10.9.0.5`，受害者。它的 DNS 服务器是 `10.9.0.53`。
- `local-server`，地址 `10.9.0.53`，本地 DNS 服务器（BIND 9），缓存投毒攻击的目标。
- `attacker-ns`，地址 `10.9.0.153`，攻击者的域名服务器，托管攻击者的区域。
- `router`，地址 `10.9.0.11`，把局域网和外部网络 `10.8.0.0/24` 连起来（它在外部网络上的地址是 `10.8.0.11`）。

你的第一个终端 `seed@VM` 是攻击者，在局域网上的地址是 `10.9.0.1`（在外部网络上是 `10.8.0.1`）。在任意终端里，`seedsh HOST` 都能打开任意主机的 shell，`seedhosts` 会列出所有主机。嗅探或伪造数据包的程序需要 root 权限，所以用 `sudo` 运行它们。

### 文件和工具

你的文件是 `dns_sniff_spoof.py`，在 `seed@VM` 标签页的 `~/lab/volumes` 里（在每台主机上是 `/home/seed/lab/volumes`，因为这些主机共用一个文件系统）。它是 SEED 的示例代码，见任务 1 的“指南”。Scapy 使用的接口是局域网的网桥 `seednet`。要观察流量，在 `seed@VM` 标签页里运行 `tcpdump`，例如 `sudo tcpdump -i seednet -n udp port 53`。

这台机器是模拟出来的，所以使用 Scapy 的 Python 程序大约要 5 秒才能启动。

在 `local-server` 和 `attacker-ns` 标签页里，`/etc/bind` 是该服务器的文件夹，存放它的配置文件和区域文件。在其他标签页里，这两个文件夹是 `/srv/local-server` 和 `/srv/attacker-ns`。

### 替身互联网

这台机器无法访问互联网，所以由外部网络上的一台主机 `internet`（`10.8.0.20`）代替互联网上的域名服务器。它充当根服务器（`10.8.0.20`）、`com` 和 `net` 服务器（`10.8.0.21`、`10.8.0.22`），以及 `example.com` 服务器（`10.8.0.23`）和 `example.net` 服务器（`10.8.0.24`），回答查询。本地 DNS 服务器的根提示指向这台根服务器，所以一次查询会沿着真实的委派链走下去。`www.example.com` 的官方地址是 `93.184.216.34`。

### DNS 配置概要

**本地 DNS 服务器**。机器 `local-server` 运行 BIND 9 DNS 服务器。BIND 9 从主配置文件 `/etc/bind/named.conf` 读取配置。这个文件通常包含几个 `include` 条目：真正的配置在被包含的文件里。其中的 `/etc/bind/named.conf.options` 就是设置真正配置的地方。

- *简化*：现在的 DNS 服务器会随机选择 DNS 查询的源端口号，这让攻击困难得多。不过，仍有许多 DNS 服务器使用可预测的源端口号。为了简单起见，本实验的配置文件把源端口号固定为 `33333`。
- *关闭 DNSSEC*：DNSSEC 能防御针对 DNS 服务器的伪造攻击。为了展示没有它时攻击如何得手，配置文件关闭了这项保护。
- *DNS 缓存*：攻击过程中，你用下面两条命令查看本地 DNS 服务器上的 DNS 缓存。第一条把缓存内容转储到文件 `/var/cache/bind/dump.db`，第二条清空缓存。在 `local-server` 标签页里运行它们；在那里，`rndc` 不需要密钥选项。

```console
# rndc dumpdb -cache    // 把缓存转储到指定的文件
# rndc flush            // 清空 DNS 缓存
```

- *转发 `attacker32.com` 区域*：本地 DNS 服务器为 `attacker32.com` 域名设置了一个转发区域。对该域名下名字的查询，会转发给这个域名的域名服务器，它位于攻击者的域名服务器机器上。这个区域条目在 `named.conf` 文件里：

```
zone "attacker32.com" {
    type forward;
    forwarders {
        10.9.0.153;
    };
};
```

**用户机器**。机器 `user`（`10.9.0.5`）已经把 `10.9.0.53` 用作本地 DNS 服务器。这台服务器是它的解析器配置文件（`/etc/resolv.conf`）里的第一个 `nameserver` 条目，所以它是首选 DNS 服务器。

**攻击者的域名服务器**。攻击者的域名服务器托管两个区域：攻击者合法拥有的区域 `attacker32.com`，以及伪造的 `example.com` 区域。它们在 `/etc/bind/named.conf` 里配置：

```
zone "attacker32.com" {
        type master;
        file "/etc/bind/zone_attacker32.com";
};

zone "example.com" {
        type master;
        file "/etc/bind/zone_example.com";
};
```

### 测试 DNS 设置

在 `user` 标签页里运行下面的命令，确认实验环境设置正确。

**获取 `ns.attacker32.com` 的 IP 地址**。本地 DNS 服务器的配置文件里有 `forward` 区域条目，所以对于这条 `dig` 命令，它会把请求转发给攻击者的域名服务器。回答应当来自攻击者域名服务器的区域文件 `zone_attacker32.com`。如果不是，说明你的设置有问题。

```
root@user:~# dig ns.attacker32.com
```

**获取 `www.example.com` 的 IP 地址**。现在有两台域名服务器托管 `example.com` 域名：这个域名的官方域名服务器，以及攻击者的域名服务器。在 `user` 标签页里用下面两条命令分别查询它们，并比较两者的回答。

```
// Send the query to our local DNS server, which will send the query
// to example.com's official name server.
root@user:~# dig www.example.com

// Send the query directly to ns.attacker32.com
root@user:~# dig @ns.attacker32.com www.example.com
```

没有人会向 `ns.attacker32.com` 询问 `www.example.com` 的 IP 地址：大家问的是 `example.com` 域名的官方域名服务器。DNS 缓存投毒攻击的目的，就是让受害者转而去问 `ns.attacker32.com`。如果你的攻击成功，第一条 `dig` 命令（不带 `@` 选项的那条）得到的是攻击者给的假结果，而不是该域名合法域名服务器给的真实结果。

> **Note:** 固定的源端口有时会短暂被占用，所以查询偶尔会返回 `SERVFAIL`。再运行一次 `dig`。

### 检查

任务 1、2 和 3 有检查按钮。只有当改变回答的是伪造的应答，而不是被改动的服务器或网络时，检查才会通过。所以每项检查都会先确认：

- `local-server` 和 `internet` 上的 DNS 服务器是实验启动的那两个，使用实验的配置文件，没有改动，启动后也没有重新加载过；
- `local-server`、`router` 和 `internet` 的防火墙规则、路由和地址都保持实验设置的样子；对检查 1 来说，`user` 的网络也是如此。

如果有东西被改过，检查的提示会说明是什么。没有哪项检查会清空本地 DNS 服务器的缓存。每个任务末尾的检查框说明了该项检查看什么。

> **Differs from SEED:** 这些主机是网络命名空间，不是容器，它们共用一个文件系统。SEED 的 `local-dns-server` 在这里是 `local-server`，`attacker-ns` 名字不变。攻击者就是虚拟机本身（相当于 SEED 中以 host 模式运行的攻击者），所以不需要把程序复制进容器。SEED 的 `br-<id>` 接口在这里是 `seednet`。客户机无法访问互联网，所以互联网上的域名服务器由主机 `internet` 上的替身代替。BIND 9.20（Debian 13）取代了 BIND 9.16。它的配置没有 `dnssec-enable` 选项（用 `dnssec-validation no` 关闭 DNSSEC 验证）；固定的源端口仍然可用（BIND 会对此发出警告）；服务器也没有 IPv6。在 SEED 的 `named.conf` 文件中，区域文件放在 `/etc/bind`；这里它们在 `/srv/<host>` 里。检查按钮是额外加的：SEED 没有。
