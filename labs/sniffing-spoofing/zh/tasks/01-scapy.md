这组任务里，你在攻击者上、在 `seed@VM` 标签页里用 Scapy 嗅探和伪造数据包。大多数嗅探和伪造工具只做一件固定的事。Scapy 是 Python 库：它本身就是工具，也可以作为你写工具时的组件。

Scapy 程序就是在开头导入 Scapy 全部模块的 Python 程序。用 root 运行它，因为伪造数据包需要 root 权限。在这里 Scapy 启动要大约 5 秒。先用 `cd ~/lab` 进入放文件的目录，再用 `nano mycode.py` 把下面的程序存成 `mycode.py`：

```python
#!/usr/bin/env python3

from scapy.all import *

a = IP()
a.show()
```

然后运行它，下面两种方式都可以：

```
$ sudo python3 mycode.py
###[ IP ]###
  version   = 4
  ihl       = None
  ...

$ chmod a+x mycode.py
$ sudo ./mycode.py
```

Python 的交互模式一次运行一行代码，实验中要经常改代码时，这样更方便：

```
$ sudo python3
>>> from scapy.all import *
>>> a = IP()
>>> a.show()
###[ IP ]###
  version   = 4
  ihl       = None
  ...
```

### 任务 1.1：嗅探数据包

Wireshark 是最流行的嗅探器，用起来简单，却很难在它之上搭建别的工具。这里你改用 Python 程序嗅探。示例程序 `~/lab/sniffer.py` 在 `seednet` 接口上嗅探 ICMP 数据包：

```python
#!/usr/bin/env python3
from scapy.all import *

def print_pkt(pkt):
  pkt.show()

pkt = sniff(iface='seednet', filter='icmp', prn=print_pkt)
```

要在多个接口上嗅探，就把一个列表交给 `iface`：

```python
iface=['seednet', 'seed0']
```

#### 任务 1.1A

Scapy 每捕获一个数据包，就调用一次回调函数 `print_pkt()`，由 `print_pkt()` 把数据包打印出来。在 `seed@VM` 标签页里、在 `~/lab` 下，先用 root 权限运行嗅探器，再不用 root 运行。

1. 用 root 权限启动嗅探器：

   ```
   $ chmod a+x sniffer.py
   $ sudo ./sniffer.py
   ```

2. 在 `hosta` 标签页里运行 `ping 10.9.0.6`，制造一些 ICMP 流量，看嗅探器打印什么。用 Ctrl+C 把两个都停下。
3. 不用 root 再次启动嗅探器：`./sniffer.py`。

> **Questions:** 不用 root 运行嗅探器时会发生什么？为什么？

#### 任务 1.1B

嗅探器通常只要某几类数据包，由过滤器把它们挑出来。Scapy 的过滤器用的是 BPF（伯克利包过滤器）语法：[捕获过滤器](#concepts-capture-filters)做了概括，[它的手册](https://www.tcpdump.org/manpages/pcap-filter.7.html)列出了所有可用的词。依次把下面每个过滤器写进 `sniffer.py` 的 `filter`，并用它运行嗅探器：

- 只要 ICMP 数据包。
- 来自某个特定 IP 地址、目的端口为 23 的任意 TCP 数据包。在 `hosta` 标签页里运行 `telnet 10.9.0.6` 会产生这样的流量。
- 来自或发往某个特定子网的数据包。子网任选，比如 `128.230.0.0/16`，但不要选虚拟机所在的 `10.9.0.0/24`。在 `hosta` 标签页里运行 `ping 128.230.0.1` 会产生这样的流量：没有机器回应，但请求会经过局域网。

### 任务 1.2：伪造 ICMP 数据包

Scapy 能把 IP 数据包的任何字段设成任何值。这里你用它向局域网上另一台机器发送 ICMP 回显请求，源 IP 地址由你来选。接收方如果接受了请求，就会向这个伪造的地址发回显应答。下面的代码伪造一个 ICMP 数据包：

```
>>> from scapy.all import *
>>> a = IP()
>>> a.dst = '10.9.0.5'
>>> b = ICMP()
>>> p = a/b
>>> send(p)
.
Sent 1 packets.
```

> **Differs from SEED:** SEED 的示例发往 `10.0.2.3`，那是它自己虚拟机网络上的地址。这里发往 `10.9.0.5`，也就是 `hosta`。

`a = IP()` 创建 IP 类的对象，IP 头部的每个字段都是它的一个属性。`ls(a)` 或 `ls(IP)` 列出这些属性和它们的值，`a.show()` 和 `IP.show()` 也可以。`a.dst = '10.9.0.5'` 设置目的 IP 地址。你没有设置的字段取默认值：

```
>>> ls(a)
version    : BitField (4 bits)       = 4               (4)
ihl        : BitField (4 bits)       = None            (None)
tos        : XByteField              = 0               (0)
len        : ShortField              = None            (None)
id         : ShortField              = 1               (1)
flags      : FlagsField (3 bits)     = <Flag 0 ()>     (<Flag 0 ()>)
frag       : BitField (13 bits)      = 0               (0)
ttl        : ByteField               = 64              (64)
proto      : ByteEnumField           = 0               (0)
chksum     : XShortField             = None            (None)
src        : SourceIPField           = '127.0.0.1'     (None)
dst        : DestIPField             = '127.0.0.1'     (None)
options    : PacketListField         = []              ([])
```

`b = ICMP()` 创建 ICMP 对象，它的类型默认是回显请求。`p = a/b` 把 `a` 和 `b` 叠成一个新对象。IP 类重载了 `/`，所以这里它不做除法：它把 `b` 作为 `a` 的载荷加进去，并相应地修改 `a` 的字段。结果是一个 ICMP 数据包，由 `send()` 发出去。

1. 在 `hosta` 标签页里运行 `tcpdump -i eth0 -n icmp`，观察到达 `hosta` 的 ICMP 数据包。
2. 在 `seed@VM` 标签页里修改示例代码，把数据包的源 IP 地址改成你选的一个地址，然后发送。
3. 看 `hosta` 上 `tcpdump` 的输出。

> **Questions:** `hosta` 接受你伪造的请求了吗？`tcpdump` 输出里的哪几行能说明这一点？应答发到了哪里？

### 任务 1.3：Traceroute

这里你要自己写 `traceroute`：用 Scapy 写的工具，估算从虚拟机到目的地之间隔着几个路由器。它用的是 IP 头部的生存时间（TTL）字段：

1. 向目的地发一个数据包（类型不限），把它的 TTL 设为 1。第一个路由器会丢弃它，并发回一条 ICMP 错误消息：生存时间已超过。这条消息告诉你第一个路由器的 IP 地址。
2. 再发一个 TTL 为 2 的数据包，得到第二个路由器的地址。
3. 每一轮把 TTL 加一，直到你的数据包到达目的地。

结果只是估计：理论上这些数据包不一定都走同一条路由，不过在短时间内可能会走同一条。下面的代码是这个过程的一轮：

```python
a = IP()
a.dst = '192.168.60.5'
a.ttl = 3
b = ICMP()
send(a/b)
```

完成这些轮次有两种做法，哪种都可以：

- 手动：用 **+** 再打开一个终端，在里面运行 `sudo tcpdump -i seednet -n icmp`。每一轮修改 TTL，并根据 `tcpdump` 的显示记下每个 IP 地址。
- 用循环：适合熟悉 Python 的人。`r = sr1(a/b, timeout=2)` 像 `send()` 一样发送数据包，并返回第一个回应；没有回应时返回 `None`。`r.src` 是回应来自的地址。

> **Note:** `192.168.60.5` 是主机 `remote`，它在主机 `router` 后面。

> **Differs from SEED:** SEED 的示例发往真正互联网上的 `1.2.3.4`。这台机器没有互联网，所以示例改为发往 `remote`。

> **Questions:** 虚拟机和 `192.168.60.5` 之间有几个路由器？是哪个数据包告诉了你每个路由器的地址？

### 任务 1.4：先嗅探后伪造

现在把嗅探和伪造结合起来，用 Scapy 写先嗅探后伪造的程序。它需要同一局域网上的两台机器：虚拟机和用户机器 `hosta`。

你从 `hosta` 用 `ping` 去 ping IP 地址 X，这会发出 ICMP 回显请求。如果 X 存活，`ping` 会收到回显应答并打印出来。你的程序运行在虚拟机上，通过嗅探监视局域网。每当它看到 ICMP 回显请求，不管目标 IP 地址是什么，都立刻伪造回显应答发出去。所以 `ping` 总能收到应答，X 无论是否存活，看起来都是活的。

回显应答带着和请求相同的标识符（`id`）、序列号（`seq`）和数据：`ping` 就是这样把它们对应起来的。`pkt.show()` 打印的任何字段，你的回调函数都能读到：`pkt[IP].src`、`pkt[ICMP].type`，数据则是 `pkt[Raw].load`。

1. 写好程序，在 `seed@VM` 标签页里启动它，并让它一直运行。
2. 在 `hosta` 标签页里，依次 `ping` 下面三个 IP 地址：

   ```
   root@hosta:~# ping 1.2.3.4     # a non-existing host on the Internet
   root@hosta:~# ping 10.9.0.99   # a non-existing host on the LAN
   root@hosta:~# ping 8.8.8.8     # an existing host on the Internet
   ```

要解释看到的结果，你需要懂一点路由和 ARP。目的地在自己的局域网上时，`hosta` 把数据包直接发给那台机器；其他数据包都交给路由器。无论哪种情况，它都要先知道接手数据包的那台机器的 MAC 地址。它用广播的 ARP 请求来问，只有那台机器会回答。下面的命令显示 `hosta` 去往某个目的地时用哪个路由器，就在 `via` 后面：

```
root@hosta:~# ip route get 1.2.3.4
```

> **Questions:** 三次 ping 中哪些收到了应答？哪些应答来自你的程序？结合 `ip route get` 的输出和你对 ARP 的了解，解释每个结果。

> **Differs from SEED:** SEED 的 `8.8.8.8` 是真正互联网上的一台主机。这里它是攻击者的一个地址，会像那台主机一样回应 ping。

> **Check:** 检查测试的是任务 1.4。它在你的程序运行时，从 `hosta` 向 `1.2.3.4` 运行 `ping -c 2`，ping 收到应答就通过。它先确认只有伪造的应答才能通过。以下情况它都不通过：`1.2.3.4` 是任何一台机器的地址；攻击者转发数据包；任何机器有防火墙或 NAT 规则；`hosta` 有固定的邻居条目，或者去往 `1.2.3.4` 的路由被改过。它分不出你的程序是 Scapy 还是 C 写的，而且只测试 `1.2.3.4`：三次 ping 你都要自己做。点 **检查任务 1** 之前先启动你的程序，并让它一直运行。
