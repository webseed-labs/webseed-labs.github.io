### 主机

实验的局域网是 `10.9.0.0/24`。你的第一个终端是攻击者 `10.9.0.1`，它能看到局域网上的全部流量，就像 SEED 的攻击者容器在 host 模式下那样。其他机器是主机（网络命名空间，WebSeed 用它们代替容器），每台都运行着 telnet 服务器：

- `victim`，地址 `10.9.0.5`
- `user1`，地址 `10.9.0.6`
- `user2`，地址 `10.9.0.7`

`victim`、`user1` 和 `user2` 三个标签页分别给你每台主机上的一个 root shell。在任何终端里，`seedsh HOST` 都能打开一个这样的 shell，`seedhosts` 会列出所有主机。在这些主机里，以 `seed` 身份 telnet，密码是 `dees`：

```
root@user1:~# telnet 10.9.0.5
```

### 文件

你的文件在 `~/lab` 里，其中有任务 1.2 要用的 `volumes/synflood.c`。这些主机共用一个文件系统，所以你在一台主机上创建的文件，在所有主机上都看得到。

### 查看和发送数据包

要查看流量，在攻击者终端里对局域网的网桥 `seednet` 运行 `tcpdump`，例如 `sudo tcpdump -i seednet -n tcp port 23`。做嗅探的 Scapy 程序应该设置 `iface="seednet"`。发送数据包的程序需要 root 权限，所以用 `sudo` 运行它们。

### 检查

任务 1 和任务 4 有检查按钮。每次检查都查看受害者的 TCP 连接，不做任何改动。每个任务末尾的检查框写明了它的检查看什么。

> **Differs from SEED:** 这些主机是网络命名空间，不是容器，而且共用一个文件系统。SEED 建议用 Wireshark 查看流量；这里用 `tcpdump`。这里省略了 SEED 的任务 1.3（SYN Cookie）：这台机器的内核编译时没有启用 SYN Cookie，所以受害者从不使用它。检查按钮是额外加的：SEED 没有。
