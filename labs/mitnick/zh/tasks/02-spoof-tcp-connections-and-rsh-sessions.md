受信任的服务器“被打垮”之后，你就可以冒充它，试着和 X-Terminal 建立 `rsh` 会话。`rsh` 运行在 TCP 之上，所以你先要在受信任的服务器和 X-Terminal 之间建立一条 TCP 连接，再在这条连接里运行 `rsh`。

Mitnick 攻击的一个难点是预测 TCP 序列号。当时能做到，是因为序列号没有随机化。现代系统会把它们随机化，作为抵御 TCP 会话劫持的防御措施，所以预测行不通（[可预测的序列号](#concepts-predictable-sequence-numbers)）。为了模拟当初的情形，你可以嗅探数据包、读出序列号，而不用去猜。

**限制。** 为了尽量贴近当初的攻击，你不能使用嗅探到的数据包里的每个字段，因为 Mitnick 根本没法嗅探。你的攻击程序只能使用捕获数据包里的以下字段：

- **TCP 序列号字段。** 不包括确认号字段。
- **TCP 标志字段。** 它告诉你每个捕获的 TCP 数据包是什么类型。Mitnick 知道 X-Terminal 发的是哪些类型的数据包，因为它们是三次握手的一部分。所以为了简化任务，允许使用这个字段。
- **所有长度字段：** IP 头部长度、IP 总长度和 TCP 头部长度。Mitnick 确切知道它们的值，所以为了简化任务，允许使用它们。

**rsh 的行为。** 要伪造 `rsh` 会话，你需要了解 `rsh` 的行为。发动攻击之前，先捕获一个真实的会话并研究它：

1. 如果你在任务 1 里让受信任的服务器静默了，就在 `trusted` 标签页里用 `ip link set eth0 up` 让它恢复。
2. 在 `seed@VM` 标签页里捕获 `seednet` 上的数据包：`sudo tcpdump -i seednet -n tcp`。
3. 在 `trusted` 标签页里，以 `seed` 身份（先 `su seed`）从受信任的服务器向 X-Terminal 发起 `rsh` 会话：

   ```
   // On the trusted server
   $ rsh 10.9.0.5 date
   ```

4. 攻击之前，再次让受信任的服务器静默（`ip link set eth0 down`）。

下面是这样一个会话的数据包记录。`10.9.0.6` 是受信任的服务器，`10.9.0.5` 是 X-Terminal。不带 TCP 数据的数据包不显示 `Len`。

```
# The first connection
   SRC IP    DEST IP   TCP Header
1  10.9.0.6  10.9.0.5  1023 -> 514 [SYN] Seq=778933536
2  10.9.0.5  10.9.0.6  514 -> 1023 [SYN,ACK] Seq=10879102 Ack=778933537
3  10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933537 Ack=10879103
4  10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933537 Ack=10879103 Len=20
                       RSH Session Establishment
                       Data: 1022\x00seed\x00seed\x00date\x00
5  10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879103 Ack=778933557

# The second connection
6  10.9.0.5  10.9.0.6  1023 -> 1022 [SYN] Seq=3920611526
7  10.9.0.6  10.9.0.5  1022 -> 1023 [SYN,ACK] Seq=3958269143 Ack=3920611527
8  10.9.0.5  10.9.0.6  1023 -> 1022 [ACK] Seq=3920611527 Ack=3958269144

# Going back to the first connection
9  10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879103 Ack=778933557 Len=1
                       Data: \x00
10 10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933557 Ack=10879104
11 10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879104 Ack=778933557 Len=29
                       Data: Sun Feb 16 13:41:17 EST 2020
```

一个 `rsh` 会话有两条 TCP 连接。主机 A（客户端）发起第一条。主机 B 上的 `rshd` 进程在端口 514 上监听连接请求。数据包 1 到 3 是三次握手。连接建立后，客户端向主机 B 发送 `rsh` 数据（用户 ID 和命令）（数据包 4）。`rshd` 检查用户；如果允许这个用户，它就另起一条到客户端的 TCP 连接。

第二条连接用来传送错误消息。记录里没有出错，所以它从没用上，但它必须建立起来，否则 `rshd` 不会继续。数据包 6 到 8 是它的三次握手。

第二条连接建立后，主机 B 在第一条连接上给客户端发送一个零字节，主机 A 确认它。然后主机 B 上的 `rshd` 运行客户端发来的命令，并在第一条连接上把输出发回去。SEED 把攻击分成两个子任务，每条连接一个。

> **Questions:** 记录里的哪些数据包必须由攻击者冒充受信任的服务器发送？其中哪些值取决于 Mitnick 看不到的数据包？

### 任务 2.1：伪造第一条 TCP 连接

攻击者用伪造的 SYN 数据包发起第一条 TCP 连接。X-Terminal 用 SYN+ACK 回应这个 SYN，发往受信任的服务器。受信任的服务器已经被打垮，所以不会重置连接。攻击者在同一个网络上，所以能嗅探到这个数据包，拿到序列号。

在 `seed@VM` 标签页里用 `sudo` 运行你的程序。想同时观察 X-Terminal 的数据包，就在 `x-terminal` 标签页里运行 `tcpdump -i eth0 -n tcp`。

**步骤 1：伪造 SYN 数据包。** 写一个程序，伪造从受信任的服务器发往 X-Terminal 的 SYN 数据包（记录里的数据包 1）。TCP 头部的标志字段有六个标准 TCP 控制位。在 Scapy 里，你这样设置和测试它们：

```python
# 'U': URG bit
# 'A': ACK bit
# 'P': PSH bit
# 'R': RST bit
# 'S': SYN bit
# 'F': FIN bit

tcp = TCP()

# Set the SYN and ACK bits
tcp.flags = "SA"

# Check whether the SYN and ACK are the only bits set
if tcp.flags == "SA":

# Check whether the SYN and ACK bits are set
if 'S' in tcp.flags and 'A' in tcp.flags:
```

SYN 数据包的源端口必须是 `1023`。用别的端口，`rsh` 会在连接建立后重置连接。如果这一步成功，`tcpdump` 会显示一个 SYN+ACK 数据包离开 X-Terminal（记录里的数据包 2）。

**步骤 2：回应 SYN+ACK 数据包。** X-Terminal 发出 SYN+ACK 后，受信任的服务器必须发送 ACK 数据包，完成三次握手（记录里的数据包 3）。它的确认号必须是 `S+1`，其中 `S` 是 SYN+ACK 里的序列号。

在真实的攻击中，Mitnick 看不到 SYN+ACK，因为它发给了受信任的服务器，而不是他。所以他只能猜序列号。在这个实验里，你可以通过嗅探拿到它。

用 Scapy 写先嗅探后伪造的程序，在攻击者的机器上运行。下面是一个骨架。遵守上面的限制。

```python
#!/usr/bin/python3
from scapy.all import *

x_ip      = "10.9.0.5"  # X-Terminal
x_port    = 514         # Port number used by X-Terminal

srv_ip    = "10.9.0.6"  # The trusted server
srv_port  = 1023        # Port number used by the trusted server

# Add 1 to the sequence number used in the spoofed SYN
seq_num     = 0x1000 + 1


def spoof(pkt):
  global seq_num   # We will update this global variable in the function

  old_ip  = pkt[IP]
  old_tcp = pkt[TCP]

  # Print out debugging information
  tcp_len = old_ip.len - old_ip.ihl*4 - old_tcp.dataofs*4  # TCP data length
  print("{}:{} -> {}:{}  Flags={} Len={}".format(old_ip.src, old_tcp.sport,
                         old_ip.dst, old_tcp.dport, old_tcp.flags, tcp_len))

  # Construct the IP header of the response
  ip = IP(src=srv_ip, dst=x_ip)

  # Check whether it is a SYN+ACK packet or not;
  #   if it is, spoof an ACK packet

  # ... Add code here ...

myFilter = 'tcp'   # You need to make the filter more specific
sniff(iface='seednet', filter=myFilter, prn=spoof)
```

**步骤 3：伪造 rsh 数据包。** 连接建立后，攻击者向 X-Terminal 发送 `rsh` 数据。它的结构是：

```
[port number]\x00[uid_client]\x00[uid_server]\x00[your command]\x00
```

数据有四个部分：一个端口号、客户端的用户 ID、服务器的用户 ID 和一条命令。X-Terminal 用这个端口号建立第二条连接（任务 2.2）。这里两个用户 ID 都是 `seed`。四个字段之间用一个零字节分隔，数据末尾再用一个零字节结束。下面的例子告诉 X-Terminal：你会在端口 9090 上监听第二条连接，要运行的命令是 `touch /tmp/xyz`：

```python
data = '9090\x00seed\x00seed\x00touch /tmp/xyz\x00'
send(IP()/TCP()/data, verbose=0)
```

修改步骤 2 的先嗅探后伪造程序，让它向 X-Terminal 发送 `rsh` 数据包（记录里的数据包 4）。如果这一步成功，`tcpdump` 会显示 X-Terminal 向受信任服务器的 `9090` 端口发起 TCP 连接，这就是你写在 `rsh` 数据里的端口。

> **Questions:** `touch` 命令在 X-Terminal 上运行了吗？为什么？

### 任务 2.2：伪造第二条 TCP 连接

第一条连接建立后，X-Terminal 发起第二条。`rshd` 用它发送错误消息。你的攻击用不到它，但如果它没有建立起来，`rshd` 就会停下，不运行你的命令。所以要用伪造帮 X-Terminal 和受信任的服务器把它建立起来。

1. 再写一个先嗅探后伪造的程序。它嗅探发往受信任服务器 9090 端口的 TCP 流量（假设你在任务 2.1 里用的是 `9090`）。一看到 SYN 数据包，就回一个 SYN+ACK 数据包。记录里的数据包 7 就是一个例子。
2. 再试之前，先删掉旧的 `/tmp/xyz`，这样你能看到新文件出现：`rm -f /tmp/xyz`。
3. 重复任务 2.1 的攻击时，让这个程序一直运行。
4. 如果两条连接都建立起来，`rshd` 就会运行 `rsh` 数据里的命令。用 `ls -l /tmp/xyz` 查看 `/tmp` 文件夹：`/tmp/xyz` 在不在？它的时间戳和当前时间对得上吗？

> **Differs from SEED:** `tcpdump` 代替了 Wireshark，嗅探接口是 `seednet`。X-Terminal 会比普通 Linux 更早放弃沉默的对端（`tcp_orphan_retries` 为 3），所以一次结束的攻击不会挡住同样端口上的下一次。

> **Check:** 检查在这些条件都满足时通过：`/tmp/xyz` 存在，属于 `seed`，比这次实验会话新，并且是 X-Terminal 的 `rsh` 服务器为一条伪造连接创建的，这条连接冒充受信任的服务器 `10.9.0.6`。这些机器共用一个文件系统，所以光有一个谁都能创建的文件还不够：检查还要求是 X-Terminal 的 `rsh` 服务器运行了创建它的命令。由真实机器（受信任的服务器或攻击者）打开的 `rsh` 会话不算。
