实验运行在两个网络上，它们由一台带防火墙的路由器连接。在这个任务中，你要读懂路由器的规则（实验的其余部分都要绕过这些规则），并添加你自己的规则。

`10.8.0.0/24` 是外部网络，`192.168.20.0/24` 是内部网络。主机 `10.8.0.1` 是虚拟机，它是通往互联网的网关：两个网络中的主机把数据包路由到 `10.8.0.1`，以此访问互联网。路由已经设置好了。

### 路由器配置：设置 NAT

路由器上已经设置了这条 `iptables` 命令。它为从 `eth0` 接口出去的流量设置 NAT，发往 `10.8.0.0/24` 的数据包除外。有了这条规则，发往互联网的数据包会以路由器的地址 `10.8.0.11` 作为源地址。发往 `10.8.0.0/24` 的数据包不经过 NAT。

```
iptables -t nat -A POSTROUTING ! -d 10.8.0.0/24 -j MASQUERADE -o eth0
```

> **Note:** 在 `router` 上，`eth0` 总是连接 `10.8.0.0/24` 的接口，`eth1` 总是连接 `192.168.20.0/24` 的接口。在 `router` 上运行 `ip -br address` 可以看到它们。

> **Differs from SEED:** SEED 提醒说，路由器的接口名不一定固定，你可能需要在 `docker-compose.yml` 里修改它们，并重启容器。这里接口名是固定的。

### 路由器配置：防火墙规则

路由器上也已经设置了下面这些防火墙规则（见[防火墙：入站过滤和出站过滤](#concepts-firewalls-ingress-and-egress-filtering)）：

```
// Ingress filtering: only allows SSH traffic
iptables -A FORWARD -i eth0 -p tcp -m conntrack \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp --dport 22 -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp -j DROP

// Egress filtering: block www.example.com
iptables -A FORWARD -i eth1 -d 93.184.216.0/24 -j DROP
```

- 第一条规则放行属于已建立连接或相关连接的 TCP 数据包。这是一条有状态防火墙规则。
- 第二条规则放行 SSH。
- 第三条规则丢弃其他所有进来的 TCP 数据包，即既不满足第一条规则、也不满足第二条规则的数据包。
- 第四条规则是出站规则。它阻止内部主机向 `93.184.216.0/24`（`www.example.com` 所在的网络）发送数据包。

在每条命令里，`-A FORWARD` 把规则加到 `FORWARD` 链的末尾，这条链处理穿过路由器的数据包。后面是条件：`-i` 是数据包进来的接口，`-p` 是协议，`--dport` 是目的端口，`-d` 是目的地址。`-j` 说明怎样处理满足全部条件的数据包。

### 实验任务

1. 再屏蔽两个网站：直接在 `router` 上（`router` 标签页里）为它们添加防火墙规则。这两个网站是替身网站 `www.example.net` 和 `www.example.org`，它们的地址在 `/etc/hosts` 里。后面的任务会用到它们。（大多数热门的真实网站有好几个 IP 地址，而且这些地址时常会变；每个替身网站只有一个。）如果某条规则写错了，`iptables -L FORWARD -n --line-numbers` 会给规则编号，`iptables -D FORWARD 5` 删除第 5 条。
2. 检查每个网站都被屏蔽了：从 `hostb1` 用 `curl` 访问它。连接被拦下时，命令会一直等待，不再显示任何内容：按 Ctrl+C 停止。
3. 检查所有入站和出站规则都按预期工作。例如，在 `hosta1`（在 `seed@VM` 标签页里运行 `seedsh hosta1`）上运行 `telnet 192.168.20.5`，连接 `hostb1` 的 telnet 服务器。在 `hosta` 上运行 `ssh root@192.168.20.99`（密码 `dees`）。在 `hostb1` 上运行 `curl www.example.com`。要离开已连上的 `telnet`，先按 Ctrl+]，再输入 `quit`；`exit` 离开 `ssh`。


> **Questions:** 这些连接中哪些能通过？每个连接由哪条规则决定？`hostb1` 能向外 telnet 到 `hosta`（`10.8.0.99`）吗？为什么？

> **Note:** 如果你停止实验后再启动，设置程序只会恢复 SEED 的规则，所以要重新添加你的规则。后面的检查要求防火墙的入站规则和 `www.example.com` 那条规则仍然有效。

> **Differs from SEED:** SEED 要求你把规则加到设置文件里并重启容器，并允许你任选两个真实网站。这里客户机无法访问互联网，所以这两个网站是替身网站。
