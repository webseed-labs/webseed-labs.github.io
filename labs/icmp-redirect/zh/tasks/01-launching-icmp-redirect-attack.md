ICMP 重定向告诉主机：去某个目的地要改用另一个路由器。在这个任务里，你要在 `seed@VM` 标签页里以攻击者的身份伪造一条重定向，让受害者把发往 `192.168.60.5` 的数据包交给恶意路由器。（[ICMP 重定向](#concepts-icmp-redirects)）

Linux 有针对 ICMP 重定向攻击的防御措施：它可以拒绝重定向。在这个实验里，受害者已经设置为接受 ICMP 重定向消息：

```
// To turn the protection on, set its value to 0
root@victim:~# sysctl net.ipv4.conf.all.accept_redirects=0
```

在目前的配置下，受害者经由路由器（`10.9.0.11`）到达 `192.168.60.0/24` 网络。在 `victim` 标签页里运行 `ip route`，你会看到：

```
root@victim:~# ip route
10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5
192.168.60.0/24 via 10.9.0.11 dev eth0
```

### 发起攻击

受害者的内核在接受重定向之前，会做一次合理性检查。它查看重定向数据包里的 `ip2`，确认这条重定向是由受害者发出的数据包引发的。检查得多严，取决于操作系统。Ubuntu 20.04 只核对 `ip2` 与引发重定向的原始数据包的类型和目的 IP 地址是否一致；Ubuntu 22.04 及以后的版本查得更严。所以，如果受害者在攻击期间不发送任何 ICMP 数据包，攻击可能永远不会成功。让 `ip2` 通过这项检查最简单的办法，是嗅探受害者发出的一个数据包。不过这不是必需的，也鼓励你试试别的方法。

> **Note:** 攻击者这边交给 Scapy 的接口是 `seednet`。在这个内核上，第一条重定向可能被忽略，第二条才被接受，所以在判定失败之前再发一次。如果重定向的 `ip2` 是你编造的数据包，它也可能被忽略；正如 SEED 的说明所说，这个内核接受引用了受害者真实发出的数据包的重定向。

1. 在下面的代码框架里，把标有 `@@@@` 的地方填上值：

   ```python
   #!/usr/bin/python3

   from scapy.all import *

   ip = IP(src = @@@@,  dst = @@@@)
   icmp = ICMP(type=@@@@, code=@@@@)
   icmp.gw = @@@@

   # The enclosed IP packet should be the one that
   # triggers the redirect message.
   ip2 = IP(src = @@@@, dst = @@@@)
   send(ip/icmp/ip2/ICMP());
   ```

2. 攻击期间，让受害者不断向 `192.168.60.5` 发送 ICMP 数据包，例如在 `victim` 标签页里运行 `ping 192.168.60.5`。
3. 在 `seed@VM` 标签页里用 `sudo python3` 以 root 身份运行你的程序。
4. 查看受害者的路由缓存。ICMP 重定向不改路由表，改的是路由缓存；缓存条目在过期之前优先于路由表的条目。要显示和清空缓存，在 `victim` 标签页里运行：

   ```
   // Display the routing cache
   root@victim:~# ip route show cache
   192.168.60.5 via 10.9.0.111 dev eth0
       cache <redirected> expires 296sec

   // Clean the routing cache
   root@victim:~# ip route flush cache
   ```

5. 在受害者上运行 traceroute，看看它的数据包是否改走了别的路由：

   ```
   root@victim:~# mtr -n 192.168.60.5
   ```

> **Differs from SEED:** 提示符和 `ip route` 的输出显示的是本实验的主机。

### 攻击在什么情况下依然有效？

攻击成功后，趁重定向还在缓存里，点检查按钮。然后按下面的方式改动攻击，每次都看看它是否仍然成功：

1. 重定向到远程机器：把 `icmp.gw` 设为一台不在本地局域网上的计算机的地址。
2. 重定向到同一网络上一台不存在的机器：把 `icmp.gw` 设为一台已离线或不存在的本地计算机的地址。
3. SEED 的 Compose 文件为恶意路由器设了下面这些条目，本实验也设了。在 `mal-router` 标签页里用 `sysctl -w` 把它们的值改为 `1`，再发起一次攻击。

   ```
   net.ipv4.conf.all.send_redirects=0
   net.ipv4.conf.default.send_redirects=0
   net.ipv4.conf.eth0.send_redirects=0
   ```

> **Questions:**
>
> - 问题 1：能用 ICMP 重定向攻击把流量重定向到一台远程机器吗？你的实验说明了什么？为什么？
>
> - 问题 2：能用 ICMP 重定向攻击把流量重定向到同一网络上一台不存在的机器吗？你的实验说明了什么？为什么？
>
> - 问题 3：这三个 `send_redirects` 条目的作用是什么？把它们改为 `1` 后，你看到了什么？为什么？

> **Check:** 检查通过的条件：受害者的路由缓存里，到 `192.168.60.5` 的路由经过 `10.9.0.111`，并带有 `cache <redirected>`；受害者的路由表和路由规则也与实验设置的一致。你手动添加的路由（`ip route add`）不能通过，改动过的 `192.168.60.0/24` 路由也不能，因为检查要的是内核接受了的重定向。在条目过期之前点检查按钮，也就是重定向之后大约五分钟内。检查运行时，不要添加路由，也不要清空路由缓存。
