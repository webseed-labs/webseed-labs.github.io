你的隧道现在有一个方向能用了：数据包经隧道从主机 U 到达主机 V。主机 V 上的 `tcpdump` 记录显示，主机 V 发出了应答，但应答在某处被丢弃了，因为隧道只单向传送数据包。在这个任务中，你加上另一个方向，让返回的流量经隧道回到主机 U。

为此，你的客户端和服务器程序都必须从两个接口读取：TUN 接口和套接字。两者都是文件描述符，每个程序都必须监视它们，看数据何时从其中一个到来。

- 程序可以不停地轮询它们，看每个是否有数据。这样性能很差：没有数据时，进程在空循环中运行。
- 程序可以从其中一个读取。默认情况下，读操作会阻塞：进程被挂起，直到数据到来才继续运行。这样，没有数据时它不浪费 CPU 时间。

只等一个接口时，在读操作上阻塞效果很好。进程要等多个接口，就不能只在其中某一个上阻塞：它必须同时在所有接口上阻塞。Linux 的 `select()` 系统调用让程序能同时监视多个文件描述符。把要监视的文件描述符集合交给 `select()`，它会阻塞进程，直到其中某个有数据。然后检查是哪个收到了数据。在下面的 Python 代码中，`select()` 同时监视 TUN 和套接字两个文件描述符：

```python
# We assume that sock and tun file descriptors have already been created.

while True:
  # this will block until at least one interface is ready
  ready, _, _ = select.select([sock, tun], [], [])

  for fd in ready:
    if fd is sock:
       data, (ip, port) = sock.recvfrom(2048)
       pkt = IP(data)
       print("From socket <==: {} --> {}".format(pkt.src, pkt.dst))
       ... (code needs to be added by students) ...

    if fd is tun:
       packet = os.read(tun, 2048)
       pkt = IP(packet)
       print("From tun    ==>: {} --> {}".format(pkt.src, pkt.dst))
       ... (code needs to be added by students) ...
```

1. 把 TUN 客户端和 TUN 服务器中的 `while` 循环都换成这段代码。
2. 这段代码不完整：为每一行写着 `(code needs to be added by students)` 的地方编写代码。
3. 运行你的客户端和服务器，在主机 U 上用 `ping 192.168.60.5` 和 `telnet 192.168.60.5`（用户名 `seed`，密码 `dees`）测试隧道。
4. 测试的同时，用 `tcpdump` 抓包。

两者都能用之后，你的 VPN 隧道（不加密）就完成了。

> **Questions:** 在你抓到的数据包中，跟踪一个 ping 请求和它的应答。它们各自经过了哪些机器上的哪些接口和程序？

> **Differs from SEED:** SEED 要求提供 Wireshark 抓包记录；这里你用 `tcpdump`。

> **Check:** 检查通过的条件是：`client` 在端口 23 上收到 host1 的 telnet 登录提示，`host1` 显示同一个连接已经建立，`client` 上去往 `192.168.60.5` 的路由也从一个 TUN 接口出去。检查会像最简单的客户端那样，回应服务器的 telnet 选项请求。检查运行期间，`router` 会丢弃本该在 `10.9.0.0/24` 和 `192.168.60.0/24` 之间直接转发的数据包，所以普通路由无法通过。先运行你的客户端和服务器。检查会在 `host1` 上寻找来自 `client` 本身的连接，所以你的隧道必须原样传送数据包，不做地址或端口转换，SEED 的设计就是这样。
