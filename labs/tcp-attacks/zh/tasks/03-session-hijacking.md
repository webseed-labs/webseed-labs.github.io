TCP 会话劫持把恶意内容注入两个受害者之间已有的连接。在 telnet 会话里，攻击者可以注入命令，比如删除一个重要文件的命令。服务器执行这些命令，就像是用户自己敲进去的一样（[会话劫持与反向 shell](#concepts-session-hijacking-and-reverse-shells)）。你同样和受害者在同一个局域网上。

### 手动发起攻击

1. 在 `seed@VM` 标签页里查看 telnet 流量：`sudo tcpdump -i seednet -n -S tcp port 23`。
2. 在 `user1` 标签页里开启一个到受害者的 telnet 会话：`telnet 10.9.0.5`，然后以 `seed` 登录，密码是 `dees`。
3. 用 Scapy 写出伪造的数据包，把每个 `@@@@` 换成正确的值。`data` 是你要注入的命令。

   ```python
   #!/usr/bin/env python3
   from scapy.all import *

   ip = IP(src="@@@@", dst="@@@@")
   tcp = TCP(sport=@@@@, dport=@@@@, flags="A", seq=@@@@, ack=@@@@)
   data = "@@@@"
   pkt = ip/tcp/data
   ls(pkt)
   send(pkt, verbose=0)
   ```

4. 在第二个攻击者 shell 里，用 `sudo python3` 以 root 身份运行你的程序。`+` 标签页会打开一个这样的 shell，即 `seed@VM (2)`，`tcpdump` 也能继续运行。
5. 看看服务器有没有执行你的命令。创建文件的命令很容易检验：这些主机共用一个文件系统，所以在任何标签页里都能找这个文件。

> **Questions:** 你是怎样选择序列号和确认号的？攻击之后，在 `user1` 标签页的 telnet 会话里打字，会发生什么？为什么？

### 选做：自动发起攻击

让每个值都取自嗅探到的数据包，并在 `sniff()` 里设置 `iface`（`seednet`）。
