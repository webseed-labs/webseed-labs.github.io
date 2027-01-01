VPN 常被用来绕过防火墙。在这个任务中，你先用 VPN 绕过入站防火墙，再绕过出站防火墙。OpenVPN 是做这件事的强大工具，但这里你用 SSH，它常被称为穷人版 VPN（见[基于 SSH 的 VPN](#concepts-vpns-over-ssh)）。服务器要允许 VPN，必须先修改 SSH 的一些默认设置。下面是 `/etc/ssh/sshd_config` 中的改动，`hosta` 和 `hostb` 上已经改好了：

```
PermitRootLogin yes
PermitTunnel    yes
```

### 任务 3.1：绕过入站防火墙

下面这条 `ssh` 命令建立一条从客户端到服务器的 VPN 隧道。它在 VPN 客户端和服务器上各创建一个 TUN 接口 `tun0`，并用一条加密的 TCP 连接把两个 TUN 接口连起来。选项 `0:0` 中的每个零都表示 `tun0`。[SSH 手册](https://man.openbsd.org/ssh)详细解释了 `-w` 选项。

```
ssh -w 0:0 root@<VPN Server's IP>
```

创建 TUN 接口需要 root 权限，所以隧道两端都需要 root。因此要以 root 身份运行这条命令，并登录服务器上的 root 账户。这条命令只建立隧道：两端都还需要更多配置。下面这条改进后的命令包含了其中一部分。这里的服务器是 `hostb`：

```console
# ssh -w 0:0 root@192.168.20.99 \
      -o "PermitLocalCommand=yes" \
      -o "LocalCommand= ip addr add 192.168.53.88/24 dev tun0 && \
                        ip link set tun0 up" \
      -o "RemoteCommand=ip addr add 192.168.53.99/24 dev tun0 && \
                        ip link set tun0 up"
root@192.168.20.99's password:     <- Password: dees
```

`LocalCommand` 条目是在 VPN 客户端上运行的命令。它配置客户端的 TUN 接口：给接口分配地址 `192.168.53.88/24`，并启用它。`RemoteCommand` 条目是在 VPN 服务器上运行的命令，用来配置服务器的 TUN 接口。这些配置还不完整：还需要更多配置。

只有路由把数据包指向 `tun0`，数据包才会进入隧道。`ip route` 列出主机的路由。下面的命令修改路由，其中的地址是虚构的：

```
// Packets to this network go into tun0
ip route replace 172.16.5.0/24 dev tun0

// Packets to this one host go to the router 10.1.1.1
ip route add 172.16.5.7 via 10.1.1.1

// Which way does a packet to this host go?
ip route get 172.16.5.8

```

即使这个网络已经有路由，`replace` 也能用，例如 `hosta` 上已有到 `192.168.20.0/24` 的路由；这时用 `add` 会失败，显示 `File exists`。到某一台主机的路由优先于到它所在网络的路由。

#### 实验任务

1. 在 `A` 和 `B` 之间建立一条 VPN 隧道，以 `B` 作为 VPN 服务器：在 `hosta` 上运行改进后的命令。输入密码后，它不显示任何内容，一直运行：让它继续运行，再打开 `hosta` 的另一个 shell（点 **+**，再运行 `seedsh hosta`）。在那里运行 `ping 192.168.53.99`，隧道正常时会得到应答。
2. 完成隧道还需要的所有配置。先跟着一个数据包从 `hosta` 走到 `hostb1`，再跟着应答走回来：路上每台机器用的是哪条路由？然后看 SSH 连接本身，它的目的地是 `192.168.20.99`：如果它的数据包被送进由它自己承载的隧道，隧道就会中断。
3. 在你想观察其流量的机器上启动 `tcpdump`。在 `router` 上，它还能显示走错路的数据包。
4. 从 `hosta` 经隧道 telnet 到 `B`、`B1` 和 `B2`（`hostb`、`hostb1` 和 `hostb2`）。`B` 在隧道里的地址是 `192.168.53.99`。

> **Note:** 要重新开始，就在运行 `ssh` 的标签页里按 Ctrl+C。`tun0` 会消失，经过它的路由也一起消失。如果你替换了 `hosta` 到内部网络的路由，再次运行 `ssh` 之前先把它加回来：`ip route add 192.168.20.0/24 via 10.8.0.11`。

> **Questions:** 在你抓到的流量中，隧道的数据包经过路由器时是什么样子？防火墙为什么没有拦下它们？

### 任务 3.2：绕过出站防火墙

现在用 VPN 绕过出站防火墙。路由器屏蔽了三个外部网站，所以 `192.168.20.0/24` 上的主机无法访问它们。你的目标和任务 2 相同，只是用 VPN 代替动态端口转发。像任务 3.1 那样建立隧道，但这次 `B` 是 VPN 客户端，`A` 是 VPN 服务器。

有一个问题要先解决。按上面的设置，来自 VPN 客户端的数据包经隧道到达 VPN 服务器时，源 IP 地址是 `192.168.53.88`。VPN 服务器把它转发给互联网网关，网站的响应也回到这个网关。但网关对 `192.168.53.0/24` 网络一无所知：这个网络是你为 TUN 接口编出来的。所以网关没有通往它的路由，也不知道这个数据包应该发给 VPN 服务器。网站的响应就被丢弃了。

要解决这个问题，在 VPN 服务器上设置你自己的 NAT 服务器。这样，来自 `192.168.53.88` 的数据包出去时，源 IP 地址总会被换成 VPN 服务器 `A` 的 IP 地址（`10.8.0.99`）。下面的命令在 VPN 服务器的 `eth0` 接口上创建一个 NAT 服务器：

```console
# iptables -t nat -A POSTROUTING -j MASQUERADE -o eth0
```

#### 实验任务

1. 现在就点检查按钮：它测试的是任务 3.1。通过之后，用 Ctrl+C 停止那条隧道。两条隧道都用 `tun0`，所以第一条还在运行时，第二条会失败，显示 `Tunnel device open failed`。
2. 在 `B` 和 `A` 之间建立一条 VPN 隧道，以 `A` 作为 VPN 服务器：在 `hostb` 上运行下面的命令。

   ```console
   # ssh -w 0:0 root@10.8.0.99 \
         -o "PermitLocalCommand=yes" \
         -o "LocalCommand= ip addr add 192.168.53.88/24 dev tun0 && \
                           ip link set tun0 up" \
         -o "RemoteCommand=ip addr add 192.168.53.99/24 dev tun0 && \
                           ip link set tun0 up"
   ```

3. 在 `hosta` 上设置 NAT，并完成隧道需要的其余配置。先让 `hostb` 能用。然后跟着 `hostb1` 和 `hostb2` 的数据包走一遍（它们把所有数据包都发给 `router`），再跟着发给它们的应答走一遍。如果一个 TCP 数据包从 `eth0` 进来，而 `router` 没有见过它所属的连接是怎样开始的，就会把它丢弃。
4. 在你想观察其流量的机器上启动 `tcpdump`。
5. 从
 `B`、`B1` 和 `B2` 用 `curl` 经隧道访问被屏蔽的网站。

> **Questions:** 在你抓到的流量中，请求离开 `hosta` 发往网站时带的是哪个源地址？防火墙为什么没有拦下隧道的数据包？

> **Differs from SEED:** 在 SEED 的虚拟机中，数据包经 VirtualBox 的 NAT 服务器出去。这里同样的事发生在虚拟机上，它是互联网网关（`10.8.0.1`），也提供替身网站。

> **Check:** 这项检查测试的是任务 3.1。检查通过的条件是：`hosta` 到 `192.168.20.5` 的路由从一个 TUN 接口出去；`hosta` 得到 `hostb1` 的 telnet 登录提示；`hostb1` 看到这个连接来自一个不在 `10.8.0.0/24` 上的地址。它还要求路由器的入站防火墙仍然阻止 `hosta1` 直接访问 `hostb1` 的 telnet 服务器。按下检查时，让隧道保持运行。
