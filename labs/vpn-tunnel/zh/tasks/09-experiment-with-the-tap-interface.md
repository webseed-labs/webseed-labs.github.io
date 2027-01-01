在这个任务中，你试用一个 TAP 接口，了解它和你用过的 TUN 接口有什么不同。

TAP 接口的工作方式和 TUN 接口很像。主要区别在于内核一端接在哪里：TUN 接口接在 IP 层，TAP 接口接在 MAC 层。所以经过 TAP 接口的数据包带有 MAC 头部，而经过 TUN 接口的数据包只带 IP 头部。除了承载 IP 数据包的帧，TAP 接口后面的程序还会收到其他类型的帧，例如 ARP 帧。

这个实验只用 VPN 客户端 `client`。创建 TAP 接口的代码和创建 TUN 接口的相同，只是接口类型不同：TAP 用 `IFF_TAP`，TUN 用 `IFF_TUN`。下面的程序省略了相同的代码：从 `tun_client.py` 的副本开始改（`cp tun_client.py tap.py`）。配置 TAP 接口的方法和配置 TUN 接口完全一样。

```python
...

tap = os.open("/dev/net/tun", os.O_RDWR)
ifr = struct.pack('16sH', b'tap%d', IFF_TAP | IFF_NO_PI)
ifname_bytes  = fcntl.ioctl(tap, TUNSETIFF, ifr)
ifname = ifname_bytes.decode('UTF-8')[:16].strip("\x00")
...

while True:
   packet = os.read(tap, 2048)
   if packet:
      ether = Ether(packet)
      print(ether.summary())
```

程序从 TAP 接口读取数据，转换成 Scapy 的 `Ether` 对象，再打印它的字段。

1. 如果 `tun_client.py` 还在 `client` 上运行，先停止它。在那里运行这个程序，并配置 TAP 接口。
2. `ping` `192.168.53.0/24` 网络中的一个 IP 地址，看看程序打印什么。

> **Questions:** 程序打印了什么，为什么？

为了让实验更有意思，检查从 TAP 接口拿到的每个以太网帧：如果是 ARP 请求，就构造对应的 ARP 应答，写进 TAP 接口。下面的示例代码就是这样做的：

```python
while True:
   packet = os.read(tap, 2048)
   if packet:
      print("--------------------------------")
      ether = Ether(packet)
      print(ether.summary())

      # Send a spoofed ARP response
      FAKE_MAC   = "aa:bb:cc:dd:ee:ff"
      if ARP in ether and ether[ARP].op == 1 :
         arp       = ether[ARP]
         newether  = Ether(dst=ether.src, src=FAKE_MAC)
         newarp    = ARP(psrc=arp.pdst, hwsrc=FAKE_MAC,
                         pdst=arp.psrc, hwdst=ether.src, op=2)
         newpkt     = newether/newarp

         print("***** Fake response: {}".format(newpkt.summary()))
         os.write(tap, bytes(newpkt))
```

用 `arping` 命令对任意 IP 地址测试你的 TAP 程序。它通过你指定的接口，为这个地址发出 ARP 请求。如果你的伪造 ARP 应答的 TAP 程序能用，你就会收到应答。按 Ctrl+C 停止 `arping`。例如：


```
arping -I tap0 192.168.53.33
arping -I tap0 1.2.3.4
```

> **Differs from SEED:** SEED 讲义的第二段代码读写的是 `tun`；这里两段代码都用 `tap`，也就是第一段代码给文件描述符起的名字。
