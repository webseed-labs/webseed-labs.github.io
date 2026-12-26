隧道可能在有连接经过时出故障。在这个实验中，你要弄清楚：底下的隧道暂时消失时，TCP 连接会怎样。

1. 在主机 U 上 `telnet` 到主机 V（`telnet 192.168.60.5`，用户名 `seed`，密码 `dees`）。
2. 保持 `telnet` 连接，断开 VPN 隧道：停止 `tun_client.py` 或 `tun_server.py` 程序。
3. 在 `telnet` 窗口中输入一些内容。
4. 不要等太久，就重新连上 VPN 隧道：再次运行 `./tun_client.py` 和 `./tun_server.py` 程序，设置好它们的 TUN 接口和路由。这时你会发现，把配置命令写进程序里能省很多事。
5. 隧道恢复后，观察 `telnet` 窗口。

> **Questions:** 隧道断开时，你能看到自己输入的内容吗？TCP 连接断了吗？隧道恢复后，`telnet` 连接会怎样，为什么？
