### 实验的机器

局域网是 `10.9.0.0/24`。你的第一个终端 `seed@VM` 是攻击者，`10.9.0.1`。它能看到局域网上的全部流量，就像 SEED 的攻击者容器在 host 模式下那样。其他机器是主机（网络命名空间，WebSeed 用它代替容器）：

- X-Terminal，`x-terminal`，在 `10.9.0.5`
- 受信任的服务器，`trusted`，在 `10.9.0.6`

标签页 `x-terminal` 和 `trusted` 分别给你这两台机器上的 root shell。`seedsh HOST` 在任何终端里打开一台主机的 shell，`seedhosts` 列出所有主机。两台主机都运行 `rsh` 服务器，也都有 `rsh` 客户端。

### 账户和文件

每台机器上都有一个叫 `seed` 的账户（密码 `dees`）。用 `su seed` 切换到它。

你的文件在 `~/lab`。在主机的终端里，同一个文件夹是 `/home/seed/lab`。

这些机器共用一个文件系统。`/tmp` 和 `seed` 账户的主目录 `/home/seed`，在 X-Terminal、受信任的服务器和攻击者上都是同一个。`/tmp` 或 `/home/seed` 里的文件在哪台机器上都看得到，`.rhosts` 也一样。

### 观察和发送数据包

要观察流量，就在攻击者终端里对局域网的网桥 `seednet` 运行 `tcpdump`，例如 `sudo tcpdump -i seednet -n tcp`。嗅探用的 Scapy 程序要设置 `iface="seednet"`。发送数据包的程序需要 root 权限，所以用 `sudo` 运行。

### rsh 程序

在现代 Linux 上，`rsh` 命令通常是指向 `ssh` 的链接。为了重现这次攻击，这些机器装了老旧、不安全的 `rsh-redone` 客户端和服务器。它们并不安全，如今没人再用；`ssh` 取代了它们。

### 检查

任务 2 和任务 3 有检查按钮。这些机器共用一个文件系统，所以检查不会只凭一个文件就认可。它们还要找证据，证明这件事是 X-Terminal 的 `rsh` 服务器为一条伪造连接做的。这条连接声称来自受信任的服务器，实验里却没有任何东西真正打开过它。X-Terminal 的 `rsh` 服务器由 WebSeed 的一个小程序启动，这个小程序把这份记录保存在只有 root 能读的地方。它不改变 `rsh` 的行为。检查不会改动你的任何文件。每个任务末尾的检查框写明了它的检查看什么。

> **Differs from SEED:** 这些机器是网络命名空间，不是容器，它们共用一个文件系统。X-Terminal 的 `rsh` 服务器通过 WebSeed 的小记录程序运行，供检查使用。X-Terminal 还会比普通 Linux 更早放弃沉默的对端（`tcp_orphan_retries` 为 3），这样一次攻击不会挡住下一次。SEED 停掉受信任服务器的容器；这里改为让它的网络接口静默（任务 1）。SEED 用 Wireshark；这里用 `tcpdump`。攻击者上已经装好了 `rsh` 客户端，所以不需要 SEED 的 `apt-get` 步骤。检查按钮是额外加的：SEED 没有。
