在任务 2 里，你搭建的是无状态防火墙，它们单独检查每个数据包。但数据包通常并不独立：它们可能属于一个 TCP 连接，也可能是由其他数据包触发的 ICMP 数据包。把它们当作彼此独立来处理，就忽略了它们的上下文，可能导致防火墙规则不准确、不安全或者过于复杂。例如，无状态包过滤器很难做到只在先建立了连接时，才让 TCP 数据包进入你的网络。单独检查每个 TCP 数据包时，防火墙无从知道它是否属于一个已有的连接，除非它为每个连接保存一些状态信息。这样做的防火墙就是有状态防火墙。

### 任务 3.A：试验连接跟踪

为了支持有状态防火墙，内核用它的 `conntrack` 机制跟踪连接。这里你要试验这个机制，弄清楚对它来说什么算一个连接。ICMP 和 UDP 最值得关注，因为它们和 TCP 不同，没有连接。在 `router` 标签页里运行下面的命令，可以显示路由器的连接跟踪信息：

```
root@router:~# conntrack -L
```

在下面的每个实验里，先运行给出的命令，然后在路由器上运行 `conntrack -L`，等流量停止一段时间后再运行一次。

**ICMP 实验**。在 `hosta` 标签页（`10.9.0.5`）里：

```console
// On 10.9.0.5, send out ICMP packets
# ping 192.168.60.5
```

> **Questions:** 路由器为这次 ping 记录了什么？ICMP 连接状态保留多长时间？

**UDP 实验**。先在 `host1` 标签页（`192.168.60.5`）里启动服务器，再从 `hosta` 标签页（`10.9.0.5`）向它发送数据：

```console
// On 192.168.60.5, start a netcat UDP server
# nc -lu 9090

// On 10.9.0.5, send out UDP packets
# nc -u 192.168.60.5 9090
<type something, then hit return>
```

> **Questions:** UDP 没有连接，路由器却为这些 UDP 数据包记录了什么？UDP 连接状态保留多长时间？

**TCP 实验**。同样，先在 `host1` 标签页里启动服务器，再从 `hosta` 标签页连接它：

```console
// On 192.168.60.5, start a netcat TCP server
# nc -l 9090

// On 10.9.0.5, send out TCP packets
# nc 192.168.60.5 9090
<type something, then hit return>
```

> **Questions:** 路由器为这个 TCP 连接记录了什么？TCP 连接状态保留多长时间？

### 任务 3.B：搭建有状态防火墙

现在设置基于连接的防火墙规则。在下面的例子里，`-m conntrack` 选项使用 `conntrack` 模块。这是 `iptables` 一个非常重要的模块：它跟踪连接，`iptables` 依靠它的跟踪信息搭建有状态防火墙。`--ctstate ESTABLISHED,RELATED` 选项匹配属于 `ESTABLISHED` 或 `RELATED` 连接的数据包。所以这条规则让属于已有连接的 TCP 数据包通过：

```
iptables -A FORWARD -p tcp -m conntrack          \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
```

这条规则不包括 SYN 数据包，它们不属于任何已建立的连接。如果没有针对它们的规则，连接根本就建立不起来。所以要添加一条规则，接受进来的 SYN 数据包：

```
iptables -A FORWARD -p tcp -i eth0 --dport 8080 --syn  \
         -m conntrack --ctstate NEW -j ACCEPT
```

最后，把 `FORWARD` 的默认策略设为全部丢弃，这样，两条规则都没有接受的数据包就会丢掉：

```
iptables -P FORWARD DROP
```

用连接跟踪改写任务 2.C 的防火墙规则，但这次**添加一条规则，允许内部主机访问任何外部服务器**（任务 2.C 不允许这样做）。像任务 2.C 那样测试这些规则。

> **Questions:** 想一想，如果不用连接跟踪，你会怎样写出同样的规则（不必真的实现）。比较这两组规则：每种方法各有什么优点和缺点？

做完这个任务并点过检查按钮之后，清除所有规则，并把 `FORWARD` 链的默认策略改回 `ACCEPT`（`iptables -P FORWARD ACCEPT`）。

> **Check:** 检查测试的是任务 3.B 的策略：和任务 2.C 相同，只是 `host1` 现在可以 telnet 到 `10.9.0.5`。和任务 2.C 一样，规则只能设在 `router` 上，点检查按钮时保留这些规则。
