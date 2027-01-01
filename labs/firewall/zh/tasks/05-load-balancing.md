除了防火墙，`iptables` 还有很多用途。这里你要试试其中一种：负载均衡。你要用它在内部网络的三台 UDP 服务器之间均衡负载。首先，在主机 `192.168.60.5`、`192.168.60.6` 和 `192.168.60.7` 上各启动一个服务器。`host1` 有自己的标签页。另外两台要用 **+** 再打开两个终端，在一个里运行 `seedsh host2`，在另一个里运行 `seedsh host3`。`-k` 选项让服务器能接收来自多台主机的 UDP 数据报：

```console
# nc -luk 8080
```

`statistic` 模块用来做负载均衡。下面的命令显示它的手册。它有两种模式，`random` 和 `nth`，两种你都要试：

```
$ iptables -m statistic -h
statistic match options:
 --mode mode         Match mode (random, nth)
 random mode:
[!] --probability p  Probability
 nth mode:
[!] --every n        Match every nth packet
 --packet p          Initial counter value (0 <= p <= n-1, default 0)
```

### 使用 nth 模式（轮询）

在 `router` 标签页里，为所有发往端口 `8080` 的 UDP 数据包设置下面这条规则。它使用 `statistic` 模块的 `nth` 模式，实现轮询式的负载均衡策略。每三个数据包里，它选出第 0 个（第一个），把它的目的 IP 地址和端口号改成 `192.168.60.5` 和 `8080`。修改后的数据包继续前进。

```console
# iptables -t nat -A PREROUTING -p udp --dport 8080      \
         -m statistic --mode nth --every 3 --packet 0  \
         -j DNAT --to-destination 192.168.60.5:8080
```

不匹配这条规则的数据包继续前进，既不修改，也不拦截。有了这条规则，你发往路由器端口 `8080` 的 UDP 数据包，每三个里有一个会到达 `192.168.60.5`。在 `hosta` 标签页里，从 `10.9.0.5` 发送几个。这条命令每运行一次，就发送一个数据包；如果它没有自己结束，就按 Ctrl+C。收到数据包的服务器会显示 `hello`：

```console
// On 10.9.0.5
# echo hello | nc -u 10.9.0.11 8080
```


在路由器上添加更多规则，让三台内部主机收到的数据包数量相等。

> **Questions:** 你的每条规则做了什么？为什么它们能平均分配数据包？

### 使用 random 模式

现在用另一种模式做负载均衡。先清除 `nth` 规则：在 `router` 标签页里运行 `iptables -t nat -F`。下面这条规则以概率 `P` 选中匹配的数据包；把 `P` 换成一个概率值：

```
iptables -t nat -A PREROUTING -p udp --dport 8080   \
         -m statistic --mode random --probability P \
         -j DNAT --to-destination 192.168.60.5:8080
```

用这种模式写你的负载均衡规则，让每台内部服务器得到的流量大致相同：不会完全相同，但数据包总数很大时会很接近。

> **Questions:** 你的每条规则用的是什么概率？为什么？

> **Check:** 检查从 `hosta` 向 `10.9.0.11` 的端口 `8080` 发送 60 个 UDP 数据报，每个都来自一个新的源端口。然后它统计到达 `host1`、`host2` 和 `host3` 的数据报。三台主机都收到一部分时，检查通过。点检查按钮时，保留你的规则；你的 `nc -luk 8080` 服务器可以继续运行。规则只能设在 `router` 上：其他机器上不能有防火墙规则。
