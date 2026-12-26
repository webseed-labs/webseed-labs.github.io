在这个任务里，你要在 M 上伪造 ARP 数据包，让 A 把 B 的 IP 地址映射到 M 的 MAC 地址。这样，A 就会把本该发给 B 的数据包发给 M。这是中间人（MITM）攻击的前一半；任务 2 和任务 3 补上其余部分。

数据包由 Scapy 构造。下面这段骨架代码在 `/home/seed/lab/arp_attack.py` 里，它发送一个 ARP 数据包：

```python
#!/usr/bin/env python3
from scapy.all import *

E = Ether()
A = ARP()
A.op = 1     # 1 for ARP request; 2 for ARP reply

pkt = E/A
sendp(pkt)
```

设置你的数据包需要的字段。`ls(ARP)` 和 `ls(Ether)` 会列出每个类的字段。不设置的字段，取第三列里的默认值：

```
root@hostm:~# python3
>>> from scapy.all import *

>>> ls(Ether)
dst        : DestMACField                        = (None)
src        : SourceMACField                      = (None)
type       : XShortEnumField                     = (36864)

>>> ls(ARP)
hwtype     : XShortField                         = (1)
ptype      : XShortEnumField                     = (2048)
hwlen      : ByteField                           = (6)
plen       : ByteField                           = (4)
op         : ShortEnumField                      = (1)
hwsrc      : ARPSourceMACField                   = (None)
psrc       : SourceIPField                       = (None)
hwdst      : MACField                            = ('00:00:00:00:00:00')
pdst       : IPField                             = ('0.0.0.0')
```

要看攻击是否成功，就看 A 的 ARP 缓存：在 `hosta` 标签页里运行 `arp -n`。（加上 `-i` 和一个接口名，只显示这个接口的条目。）

```console
# arp -n
Address     HWtype  HWaddress           Flags Mask  Iface
10.9.0.6    ether   02:42:0a:09:00:06   C           eth0
```

> **Note:** M 的 MAC 地址在 `hostm` 上 `ip link show eth0` 输出的 `link/ether` 字段里。

> **Differs from SEED:** 提示符和 `arp -n` 的输出显示的是本实验的主机。你的 Scapy 打印的字段类型和上面的输出略有不同。

试一试下面三种方法，记下每一种能不能给 A 的缓存投毒。

### 任务 1.A（使用 ARP 请求）

在 M 上构造一个 ARP 请求，把 B 的 IP 地址映射到 M 的 MAC 地址。把它发给 A，然后查看 A 的缓存。

### 任务 1.B（使用 ARP 应答）

在 M 上构造一个 ARP 应答，把 B 的 IP 地址映射到 M 的 MAC 地址，发给 A。在两种场景下各试一次：

- 场景 1：B 的 IP 地址已经在 A 的缓存里。
- 场景 2：B 的 IP 地址不在 A 的缓存里。要删除它，在 `hosta` 标签页里运行 `arp -d 10.9.0.6`。

### 任务 1.C（使用免费 ARP 消息）

在 M 上构造一个免费 ARP 数据包，把 B 的 IP 地址映射到 M 的 MAC 地址。在和任务 1.B 相同的两种场景下各试一次。

免费 ARP 数据包是一种特殊的 ARP 请求。主机主动广播它，用自己的地址更新其他所有主机的缓存。它有三个特征：

- 源 IP 地址和目的 IP 地址相同，都是发送它的主机的地址。
- 目的 MAC 地址，无论在 ARP 头部还是以太网头部里，都是广播地址（`ff:ff:ff:ff:ff:ff`）。
- 它不等待应答。

> **Questions:** 哪些方法给 A 的缓存投毒成功了？在哪些场景下？这说明这些 Linux 主机接受哪些 ARP 消息？把你的答案和 [ARP 为什么谁都相信](#concepts-why-arp-trusts-anyone)一节对照一下。

> **Check:** 当 `hosta` 的 ARP 缓存把 B 的 IP 地址 `10.9.0.6` 映射到 M 的 MAC 地址，并且这个条目是 ARP 数据包产生的，检查就通过。你手动添加的条目不能通过。趁条目还在缓存里，运行检查。
