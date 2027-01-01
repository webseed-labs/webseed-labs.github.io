在这个任务中，你把 TUN 接口出来的每个 IP 数据包，放进一个新 IP 数据包的 UDP 载荷里，发给另一台计算机。像这样把原来的数据包放进一个新的数据包里，就是 IP 隧道（见[封装：数据包里的数据包](#concepts-encapsulation-a-packet-inside-a-packet)）。隧道是标准的客户端/服务器编程，可以建立在 TCP 或 UDP 之上；这里用 UDP。

### 服务器程序 `tun_server.py`

`tun_server.py` 运行在 VPN 服务器 `router` 上。它是一个标准的 UDP 服务器程序：监听端口 `9090`，打印收到的任何内容。它假定 UDP 载荷是一个 IP 数据包，所以把载荷转换成 Scapy 的 `IP` 对象，打印其中数据包的源地址和目的地址。

```python
#!/usr/bin/env python3

from scapy.all import *

IP_A = "0.0.0.0"
PORT = 9090

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind((IP_A, PORT))

while True:
   data, (ip, port) = sock.recvfrom(2048)
   print("{}:{} --> {}:{}".format(ip, port, IP_A, PORT))
   pkt = IP(data)
   print("   Inside: {} --> {}".format(pkt.src, pkt.dst))
```

把它存为 `~/lab/volumes` 中的 `tun_server.py`，再用 `chmod a+x tun_server.py` 让它可执行，就像任务 2.a 中对 `tun.py` 做的那样。

### 客户端程序 `tun_client.py`

把你的 TUN 程序 `tun.py` 改名为 `tun_client.py`（`mv tun.py tun_client.py`）。通过 UDP 向另一台计算机发送数据，是标准的套接字编程。把程序中的 `while` 循环换成下面的代码。把 `SERVER_IP` 和 `SERVER_PORT` 换成 VPN 服务器上服务器程序的 IP 地址和端口：`10.9.0.11` 和 `9090`。

```python
# Create UDP socket
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

while True:
   # Get a packet from the tun interface
   packet = os.read(tun, 2048)
   if packet:
      # Send the packet via the tunnel
      sock.sendto(packet, (SERVER_IP, SERVER_PORT))
```

### 测试

> **Note:** `client` 和 `router` 分别是 VPN 客户端和服务器，两个标签页都是 root shell。在每个标签页里，先进入程序所在的文件夹：`cd /home/seed/lab/volumes`。

1. 在 `router` 标签页中运行 `./tun_server.py`。
2. 在 `client` 标签页中运行 `./tun_client.py`。
3. 在第二个 `client` shell（`seedsh client`）中，`ping` `192.168.53.0/24` 网络中的任意一个 IP 地址，看看服务器打印什么。
4. `ping` 主机 V（`192.168.60.5`），看看 ICMP 数据包是否经隧道到达 VPN 服务器。

> **Questions:** 第一次 ping 时，VPN 服务器打印了什么，为什么？发往主机 V 的 ping 经过隧道了吗？如果没有，问题出在哪里？

你的目标是通过隧道访问私有网络 `192.168.60.0/24` 中的主机，所以发往主机 V 的 ping 必须经过隧道。这是路由的工作：发往 `192.168.60.0/24` 网络的数据包必须路由到 TUN 接口，也就交给了 `tun_client.py`。下面的命令演示了如何向路由表添加一个条目：

```
ip route add <network> dev <interface> via <router ip>
```


TUN 接口后面是你的程序，不是路由器，所以不要写 `via <router ip>`。

在 `client` 上添加这条路由。它和接口一样，`tun_client.py` 一停止就会消失。所以命令成功之后，也把它加进程序，就像任务 2.b 那样。然后再
 `ping` 一次 `192.168.60.0/24` 中的某个 IP 地址，确认 `tun_server.py` 经隧道收到了 ICMP 数据包。
