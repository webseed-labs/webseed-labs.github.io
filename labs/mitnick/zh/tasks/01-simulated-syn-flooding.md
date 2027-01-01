Mitnick 那个时代的操作系统容易受 SYN 洪泛攻击，这种攻击能让目标静默，甚至让它停机。现代系统不会受到这么严重的伤害，所以这里你模拟它的效果：让受信任的服务器停下来。

光让受信任的服务器停下来还不够。X-Terminal 收到受信任服务器发来的 SYN 数据包时，会回一个 SYN+ACK 数据包。发送这个应答之前，它需要知道受信任服务器的 MAC 地址。X-Terminal 先查自己的 ARP 缓存。如果没有受信任服务器的条目，它就发出 ARP 请求询问 MAC 地址。受信任的服务器已经静默，没人回应这个请求，X-Terminal 发不出应答，TCP 连接也就建立不起来。

在真实的攻击中，受信任服务器的 MAC 地址本来就在 X-Terminal 的 ARP 缓存里。即使不在，攻击者也可以在让它静默之前，伪造一个从受信任的服务器发往 X-Terminal 的 ICMP 回显请求。X-Terminal 就会回应受信任的服务器，并把它的 MAC 地址存下来。

为了简化任务：

> **Note:** 这些步骤需要 root shell。任务 0 让 `x-terminal` 和 `trusted` 标签页停在了 `seed` 账户里，在每个标签页里输入 `exit` 回到 root。

1. 在 `trusted` 标签页里读出受信任服务器的 MAC 地址：它在 `ip link show eth0` 输出的 `link/ether` 那一行。要在让这台机器静默之前做这一步。
2. 在 `x-terminal` 标签页里，从 X-Terminal ping 一次受信任的服务器：`ping -c 1 10.9.0.6`。然后确认它的 MAC 地址已在缓存里：`arp -n` 显示 ARP 缓存。
3. 如果操作系统用缓存的 MAC 地址到达不了目的地，可能会删掉这个缓存条目。所以给 X-Terminal 的 ARP 缓存加一个永久条目。在 `x-terminal` 标签页里以 root 运行下面的命令，把 `<Server's MAC>` 换成你在第 1 步读到的受信任服务器的 MAC 地址：

   ```
   arp -s 10.9.0.6 <Server's MAC>
   ```

4. 让受信任的服务器停下来：在它自己的标签页（`trusted`）里用 `ip link set eth0 down` 让它静默。

> **Differs from SEED:** SEED 停掉受信任服务器的容器。这里受信任的服务器是一个网络命名空间，所以改为让它的网络接口静默。
