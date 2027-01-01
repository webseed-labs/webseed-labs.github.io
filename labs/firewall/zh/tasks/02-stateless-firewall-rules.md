Linux 有一个基于 Netfilter 的内置防火墙，叫作 `iptables`。严格地说，防火墙的内核部分叫 Xtables，`iptables` 是配置它的用户空间程序。不过 `iptables` 常常同时指这两者。在这个任务里，你要用它在 `router` 上搭建防火墙。

### iptables 的背景

`iptables` 防火墙既能过滤数据包，也能修改数据包。为了按用途管理规则，它把规则组织成表、链和规则。表说明其中的规则是做什么用的：用于数据包过滤的规则放在 `filter` 表里，修改数据包的规则放在 `nat` 表或 `mangle` 表里。

| 表 | 链 | 功能 |
| --- | --- | --- |
| filter | `INPUT`、`FORWARD`、`OUTPUT` | 数据包过滤 |
| nat | `PREROUTING`、`INPUT`、`OUTPUT`、`POSTROUTING` | 修改源或目的网络地址 |
| mangle | `PREROUTING`、`INPUT`、`FORWARD`、`OUTPUT`、`POSTROUTING` | 修改数据包内容 |

每个表包含若干条链，每条链对应一个 Netfilter 钩子：链说明了其中的规则在哪里生效。例如，`FORWARD` 链上的规则在 `NF_INET_FORWARD` 钩子上生效，`INPUT` 链上的规则在 `NF_INET_LOCAL_IN` 钩子上生效（[Netfilter 钩子](#concepts-netfilter-hooks)给出了每个钩子的位置）。要搭建防火墙，就往这些链里添加规则。例如，要阻止所有进来的 telnet 流量，就在 `filter` 表的 `INPUT` 链里添加一条规则。端口转发则必须修改数据包的目的地址：要把所有进来的 telnet 流量重定向到另一台主机的另一个端口，就在 `nat` 表的 `PREROUTING` 链里添加一条规则。

`iptables` 命令向各个表的链里添加规则。它的命令行参数很多，看起来复杂，但结构很简单。一条典型的命令在一个表的一条链里添加或删除一条规则。你给出表名（默认是 `filter`）、链名和操作。然后给出规则：一个模式，用来匹配经过的每个数据包。如果数据包匹配，就对它执行一个动作。手册见 [iptables(8)](https://man7.org/linux/man-pages/man8/iptables.8.html)。

```
iptables -t <table> -<operation> <chain>  <rule>   -j <target>
         ---------- --------------------  -------  -----------
            Table          Chain           Rule      Action
```

几条常用的命令：

```
// List all the rules in a table (without line number)
iptables -t nat -L -n

// List all the rules in a table (with line number)
iptables -t filter -L -n --line-numbers

// List the rules with their interfaces, and how many packets each one matched
iptables -L -n -v

// Delete rule No. 2 in the INPUT chain of the filter table
iptables -t filter -D INPUT 2

// Drop all the incoming packets that satisfy the <rule>
iptables -t filter -A INPUT <rule>  -j DROP
```

> **Note:** 这里只有你会添加规则，所以 `iptables -t nat -F` 是安全的：它清空 `nat` 表。不要清空 `raw` 表（`iptables -t raw -F`）：其中唯一的规则让连接跟踪保持开启，任务 3.A 需要它。

> **Differs from SEED:** SEED 提醒说 Docker 会往 `nat` 表里添加很多规则，因此 `iptables -t nat -F` 很危险。这里除了你，没有别的程序添加规则，所以这条警告不适用。SEED 的原文把端口转发规则放在 `mangle` 表的 `INPUT` 链里；修改目的地址要在 `nat` 表里做。

### 任务 2.A：保护路由器

这里你要设置规则，阻止外部机器访问路由器这台机器，只允许 ping。

1. 在 `router` 标签页里运行下面这些 `iptables` 命令：

   ```console
   # iptables -A INPUT  -p icmp --icmp-type echo-request -j ACCEPT
   # iptables -A OUTPUT -p icmp --icmp-type echo-reply   -j ACCEPT
   # iptables -P OUTPUT DROP     <- Set default rule for OUTPUT
   # iptables -P INPUT  DROP     <- Set default rule for INPUT
   ```

2. 在 `10.9.0.5` 上，也就是 `hosta` 标签页里，ping 路由器：`ping 10.9.0.11`。如果 ping 被拦下，就不会显示任何应答。按 Ctrl+C 停止 `ping`。
3. 在 `hosta` 标签页里 telnet 登录路由器：`telnet 10.9.0.11`。每台机器上都运行着 telnet 服务器，账户都是 `seed`，密码 `dees`。连接被拦下时，画面会一直停在 `Trying ...`，按 Ctrl+C 停止。连接成功时，会提示你登录：要离开，先按 Ctrl+]，再输入 `quit`。

> **Questions:** 你能 ping 通路由器吗？能 telnet 登录它吗？这四条规则各有什么作用？

**清理**。进入下一个任务之前，在 `router` 标签页里用下面的命令把 `filter` 表恢复到初始状态。`-F` 只删除规则，不改动策略，所以还要把每条链的策略改回来：

```console
# iptables -F
# iptables -P OUTPUT ACCEPT
# iptables -P INPUT  ACCEPT
# iptables -P FORWARD ACCEPT
```

> **Note:** 如果你在 `nat` 表里放过规则，也用 `iptables -t nat -F` 把它清空。

> **Differs from SEED:** SEED 还说可以重启容器来恢复所有的表。这里没有可以重启的容器。

### 任务 2.B：保护内部网络

这里你要在路由器上设置防火墙规则，保护内部网络 `192.168.60.0/24`。这要用到 `FORWARD` 链。

在 `INPUT` 链和 `OUTPUT` 链里，数据包的方向很清楚：要么是进入本机（`INPUT`），要么是离开本机（`OUTPUT`）。`FORWARD` 链是双向的：进入内部网络的数据包和去往外部网络的数据包都经过它。要指明方向，就加上接口选项 `-i xyz`（从接口 `xyz` 进来）和/或 `-o xyz`（从接口 `xyz` 出去）。内部网络和外部网络在不同的接口上：在 `router` 标签页里运行 `ip addr`，查出它们的名字。

对 ICMP 流量实施以下限制：

- 外部主机不能 ping 内部主机。
- 外部主机可以 ping 路由器。
- 内部主机可以 ping 外部主机。
- 内部网络和外部网络之间的其他所有数据包都要拦下。

加上 `-p icmp` 后，就能使用 ICMP 协议的匹配选项，`iptables -p icmp -h` 会列出全部选项。下面的例子丢弃 ICMP 回显请求：

```
iptables -A FORWARD -p icmp --icmp-type echo-request -j DROP
```

逐条测试这些限制：在 `hosta` 标签页里运行 `ping 192.168.60.5` 和 `ping 10.9.0.11`；在 `host1` 标签页里运行 `ping 10.9.0.5`。做完这个任务后，先像任务 2.A 的清理那样清空表，再继续。

> **Questions:** 内部主机可以 ping 外部主机，外部主机却不能 ping 内部主机。你的规则并不记录发出过哪些 ping，那它是怎样区分这两种情况的？

### 任务 2.C：保护内部服务器

这里你要保护内部网络（`192.168.60.0/24`）里的 TCP 服务器。你在路由器上设置的规则必须达到以下目标：

- 所有内部主机都运行着 telnet 服务器（监听端口 `23`）。外部主机只能访问 `192.168.60.5` 上的 telnet 服务器，不能访问其他内部主机上的。
- 外部主机不能访问其他内部服务器。
- 内部主机可以访问所有内部服务器。
- 内部主机不能访问外部服务器。
- 本任务不允许使用连接跟踪机制。后面的任务会用到它。

加上 `-p tcp` 后，就能使用 TCP 协议的匹配选项，`iptables -p tcp -h` 会列出全部选项。下面的例子接受从接口 `eth0` 进来、源端口为 `5000` 的 TCP 数据包：

```
iptables -A FORWARD -i eth0 -p tcp --sport 5000  -j ACCEPT
```

从两侧测试你的规则：在 `hosta` 标签页里运行 `telnet 192.168.60.5` 和 `telnet 192.168.60.6`，在 `host1` 标签页里运行 `telnet 10.9.0.5`。做完这个任务并点过检查按钮之后，先清空表，把 `FORWARD` 的策略也改回来，再继续：任务 3 开始时不能有规则。


> **Questions:** 没有连接跟踪，你的规则怎样让允许的 telnet 连接的回复通过？还有什么流量也能通过同样的规则？

> **Check:** 检查测试的是任务 2.C。它从 `hosta` 和 `host1` 尝试建立 telnet 连接，还会尝试连接 `192.168.60.5` 上的另一个服务器。规则只能设在 `router` 上：其他机器上不能有防火墙规则，它们的接口和路由也必须保持原样。点检查按钮时，保留你在 2.C 设置的规则。
