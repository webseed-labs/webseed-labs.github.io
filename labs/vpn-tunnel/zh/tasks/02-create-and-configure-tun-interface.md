你的 VPN 隧道建立在 TUN/TAP 之上。在这个任务中，你通过实验认识 TUN 接口：创建一个，配置它，然后从中读取数据包，再向它写入数据包。

TUN 和 TAP 是虚拟网络接口，完全由内核驱动在软件中实现。TAP 接口（取自 network tap）像一个以太网设备，传送第 2 层的数据包，例如以太网帧。TUN 接口（取自 network tunnel）工作在网络层，传送第 3 层的数据包，例如 IP 数据包。

接口上通常连着一个用户空间程序。内核发给接口的 IP 数据包会交给这个程序。程序写进接口的 IP 数据包会进入内核的网络协议栈，就像它们是从外部经这个接口进来的一样。程序用标准的 `read()` 和 `write()` 系统调用接收和发送它们。见[虚拟接口：TUN 和 TAP](#concepts-virtual-interfaces-tun-and-tap)。

下面这个 Python 程序是实验的基础，整个实验中你都要修改它。它已经在 `volumes/tun.py` 中。

```python
#!/usr/bin/env python3

import fcntl
import struct
import os
import time
from scapy.all import *

TUNSETIFF = 0x400454ca
IFF_TUN   = 0x0001
IFF_TAP   = 0x0002
IFF_NO_PI = 0x1000

# Create the tun interface
tun = os.open("/dev/net/tun", os.O_RDWR)
ifr = struct.pack('16sH', b'tun%d', IFF_TUN | IFF_NO_PI)
ifname_bytes  = fcntl.ioctl(tun, TUNSETIFF, ifr)

# Get the interface name
ifname = ifname_bytes.decode('UTF-8')[:16].strip("\x00")
print("Interface Name: {}".format(ifname))

while True:
   time.sleep(10)
```

### 任务 2.a：接口的名字

1. 在主机 U（`client`）上，让程序可执行，再以 root 权限运行它（`client` 标签页就是 root shell）：

   ```console
   // Go to the folder of the programs
   # cd /home/seed/lab/volumes

   // Make the Python program executable
   # chmod a+x tun.py

   // Run the program using the root privilege
   # ./tun.py
   ```

2. 几秒后，程序打印接口的名字，然后阻塞。在 `client` 上再打开一个 shell（点 **+**，再运行 `seedsh client`），列出所有接口：

   ```console
   # ip address
   ```

   你应该能找到一个叫 `tun0` 的接口。
3. 修改 `tun.py`，让接口名以你的姓开头，而不是 `tun`。如果你姓 smith，前缀就是 `smith`；如果你的姓很长，就用它的前五个字符。再运行一次，列出接口。

> **Questions:** 在 `ip address` 的输出中，TUN 接口的条目和 `eth0` 的有什么不同？

### 任务 2.b：设置 TUN 接口

TUN 接口还不能用，因为它还没有配置。它需要两样东西：一个 IP 地址；还要启用它，因为它现在是停用的。下面两条命令完成这两件事（把 `tun0` 换成你的接口名）：

```
// Assign IP address to the interface
ip addr add 192.168.53.99/24 dev tun0

// Bring up the interface
ip link set dev tun0 up
```


为了省事，把这两行加进 `tun.py`，让程序自己配置接口：

```python
os.system("ip addr add 192.168.53.99/24 dev {}".format(ifname))
os.system("ip link set dev {} up".format(ifname))
```

然后再运行一次 `ip address`。

> **Questions:** 输出和配置接口之前有什么不同？

### 任务 2.c：从 TUN 接口读取

从 TUN 接口出来的都是 IP 数据包。把从接口读到的数据转换成 Scapy 的 `IP` 对象，就能打印数据包的每个字段。把 `tun.py` 中的 `while` 循环换成下面这个：

```python
while True:
   # Get a packet from the tun interface
   packet = os.read(tun, 2048)
   if packet:
      ip = IP(packet)
      print(ip.summary())
```

> **Note:** 让 `./tun.py` 在 `client` 标签页中保持运行，在第二个 `client` shell 中运行 `ip address`、`ping` 等命令（在另一个标签页中运行 `seedsh client`）。

1. 在主机 U 上运行新的 `./tun.py`，并配置 TUN 接口。
2. 在主机 U 上 `ping` `192.168.53.0/24` 网络中的一台主机，看看 `tun.py` 打印什么。
3. 在主机 U 上 `ping` 内部网络 `192.168.60.0/24` 中的一台主机，例如主机 V（`192.168.60.5`），再看看 `tun.py`。

> **Questions:** 第一次 ping 时，`tun.py` 打印了什么？发生了什么，为什么？第二次 ping 时它打印了什么吗？为什么？

### 任务 2.d：向 TUN 接口写入

TUN 接口是虚拟网络接口，所以程序写进去的任何东西，都会作为 IP 数据包到达内核。

修改 `tun.py`：从 TUN 接口拿到一个数据包后，以收到的数据包为基础构造一个新数据包，再把新数据包写进 TUN 接口。新数据包怎么构造，由你决定。下面的代码演示了怎样向 TUN 接口写入 IP 数据包：

```python
# Send out a spoof packet using the tun interface
newip  = IP(src='1.2.3.4', dst=ip.src)
newpkt = newip/ip.payload
os.write(tun, bytes(newpkt))
```

在 Scapy 中，`ICMP in ip` 判断数据包有没有 ICMP 头部。`ip[ICMP].type` 在回显请求中是 `8`，在回显应答中是 `0`。应答要重复请求的 `id`、`seq` 和数据，数据就是 `ip[ICMP].payload`。`ip.show()` 打印数据包的所有字段。新构造的头部，由 Scapy 填写校验和；如果复制一个头部再修改，旧的校验和会留下来，它是错的。

1. 如果从 TUN 接口拿到的是 ICMP 回显请求，
就构造对应的回显应答，写进 TUN 接口。在主机 U 上用 `ping` 测试，确认代码按预期工作。
2. 不写 IP 数据包，而是向接口写一些任意数据。

> **Questions:** 你的应答回来时，`ping` 显示什么？写入不是 IP 数据包的数据时，会发生什么？
