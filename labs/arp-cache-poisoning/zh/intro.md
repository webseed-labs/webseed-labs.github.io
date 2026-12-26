### 主机

局域网是 `10.9.0.0/24`，上面有三台机器。每台机器都是一台主机（一个网络命名空间，WebSeed 用它代替容器），在自己的标签页里有一个 root shell：

- `hosta`（SEED 的 A），受害者：IP 地址 `10.9.0.5`，MAC 地址 `02:42:0a:09:00:05`。
- `hostb`（SEED 的 B），受害者：IP 地址 `10.9.0.6`，MAC 地址 `02:42:0a:09:00:06`。
- `hostm`（SEED 的 M），攻击者：IP 地址 `10.9.0.105`，MAC 地址 `02:42:0a:09:00:69`。在它的标签页里发动攻击。

A 和 B 各运行一个 telnet 服务器（用户 `seed`，密码 `dees`）。这些 MAC 地址和 SEED 容器的一样，所以任务 2 骨架代码里的地址不用改。在任何一台主机上，`ip link show eth0` 都会显示它的 MAC 地址，就在 `link/ether` 字段里。

在主机的标签页里，`arp -n` 显示它的 ARP 缓存，`ip neigh` 也可以。`seedsh HOST` 能在任何终端里打开任一主机的 shell，`seedhosts` 列出所有主机。

### 观察局域网

第四个标签页 `seed@VM` 是各台主机接入的交换机。它在局域网上没有地址。要观察帧，就在那里运行 `sudo tcpdump -i seednet -n`。

### 文件

你的文件在每台主机的 `/home/seed/lab` 里：`arp_attack.py`（任务 1 的骨架代码）和 `mitm_sample.py`（任务 2 的骨架代码）。所有主机看到的是同一份文件，所以不用在它们之间复制。在 `seed@VM` 标签页里，同一个文件夹是 `~/lab`。

使用 Scapy 的 Python 程序启动大约要 5 秒，因为这台机器是模拟出来的。

### IP 转发

实验开始时，`hostm` 上的 IP 转发是关闭的：在那里运行 `sysctl net.ipv4.ip_forward`，输出是 `net.ipv4.ip_forward = 0`。任务 2 会告诉你怎样打开和关闭它。

### 检查

任务 1 和任务 2 有检查按钮。每次检查都读取两个受害者的 ARP 缓存，不做任何改动。它只认 ARP 数据包产生的条目：你手动添加的条目（`arp -s`、`ip neigh add`）不能通过。每个任务末尾的检查框写明了这个检查要看什么。

> **Differs from SEED:** 这里的主机是网络命名空间，不是容器，它们共用一个文件系统。SEED 的 `HostA`、`HostB` 和 `HostM` 在这里叫 `hosta`、`hostb` 和 `hostm`，因为这里的主机名都是小写。SEED 允许你从虚拟机或攻击者容器发动攻击，攻击者容器和虚拟机共享一个文件夹。这里你从 `hostm` 发动攻击，文件已经在每台主机上，`seed@VM` 标签页在局域网上也没有地址。SEED 建议用 Wireshark 观察帧；这里用 `tcpdump`。检查按钮是额外加的：SEED 没有。
