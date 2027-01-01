防火墙不让外部机器连接内部网络上除 SSH 服务器以外的任何 TCP 服务器。在这个任务中，你用静态端口转发绕过这个限制（见 [SSH 端口转发](#concepts-ssh-port-forwarding)）。

`ssh` 在外部网络上的主机 A 和内部网络上的主机 B 之间建立一条静态端口转发隧道。A 在它的端口 X 上收到的任何数据都会送到 B，B 再把数据转发到目标 T 的端口 Y。下面的命令建立这样一条隧道，把每个 `<...>` 换成你自己的值：

```
ssh -4NT -L <A's IP>:<A's port X>:<T's IP>:<T's port Y>  <user id>@<B's IP>

// -4: use IPv4 only, or we will see some error message.
// -N: do not execute a remote command.
// -T: disable pseudo-terminal allocation (save resources).
```

A 的 IP 通常写 `0.0.0.0`：这样隧道会在 A 的所有接口上监听连接。如果只想在一个接口上接受连接，就写那个接口的 IP 地址。例如，要把隧道限制在回环接口上，只让 A 自己的程序使用它，就写 `127.0.0.1:<port>`，或者干脆不写 IP 地址（默认是 `127.0.0.1`）。

### 实验任务

这里 A 是 `hosta`（`10.8.0.99`），B 是 `hostb`（`192.168.20.99`，用户 `root`，密码 `dees`），T 是 `B1` 即 `hostb1`（`192.168.20.5`）上的 telnet 服务器。

1. 在 `hosta` 上，在外部网络和内部网络之间建立一条静态端口转发隧道，让你能 telnet 登录 `B1` 上的服务器。端口 X 可以任选一个大于 1023 的端口，例如 `8000`。输入密码后，命令不显示任何内容，一直运行：隧道已经建好。让它继续运行，需要 `hosta` 的另一个 shell 时，点 **+** 并运行 `seedsh hosta`。
2. 在你想观察其流量的机器上启动 `tcpdump`。
3. 从主机 `A`、`A1` 和 `A2`（即 `hosta`、`hosta1` 和 `hosta2`）经隧道 telnet 登录 `B1`（`seedsh hosta1` 会打开 `hosta1` 上的 shell）。`telnet <address> <port>` 连接到你指定的端口，而不是 telnet 自己的端口。


> **Questions:**
>
> 1. 整个过程涉及多少个 TCP 连接？在你抓到的流量中逐一指出它们。
> 2. 这条隧道为什么能绕过实验环境中的防火墙规则？

> **Differs from SEED:** SEED 建议用 Wireshark 或 `tcpdump`；这里用 `tcpdump`。

> **Check:** 检查通过的条件是：`hosta1` 从 `hosta` 上某个由 `ssh` 进程监听的端口得到 `hostb1` 的 telnet 登录提示；`hostb1` 看到这个连接来自 `hostb`。它还要求路由器的入站防火墙仍然阻止 `hosta1` 直接访问 `hostb1` 的 telnet 服务器。按下检查时，让隧道保持运行。
