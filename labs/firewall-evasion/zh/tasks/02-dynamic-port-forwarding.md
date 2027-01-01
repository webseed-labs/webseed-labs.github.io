静态隧道只把数据转发到一个目的地，所以要到达几个目的地就得建几条隧道。端口转发能让你访问被屏蔽的 `example.com` 网站，但防火墙可能屏蔽了许多其他网站，每个网站建一条 SSH 隧道太麻烦。在这个任务中，借助动态端口转发，一条隧道就能到达所有这些网站（见[动态转发和 SOCKS](#concepts-dynamic-forwarding-and-socks)）。

路由器已经屏蔽了 `example.com`，所以内部网络上的主机无法访问这个网站。在路由器上添加防火墙规则，再屏蔽两个网站，并检查它们确实被屏蔽了。

> **Note:** 如果你做了任务 0 的实验任务，那些规则就是这一段要求的规则。

### 任务 2.1：设置动态端口转发

`ssh` 在 `B` 和 `A` 之间建立一条动态端口转发隧道。在主机 `B` 上运行下面的命令，在动态端口转发中，这台主机常被称为代理：

```
ssh -4NT -D  <B's IP>:<B's port X>   <user id>@<A's IP>
```

B 的 IP 通常写 `0.0.0.0`：这样隧道会在 B 的所有接口上监听连接。

用 `curl` 测试隧道。`curl` 的代理选项让它把 HTTP 请求发给在端口 `X` 上监听的代理 B。代理经隧道把数据转发到隧道的另一端主机 A，A 再把数据转发给目标网站。这种代理是 SOCKS 第 5 版，所以 URL 里写的是 `socks5h`：

```
curl --proxy socks5h://<B's IP>:<B's port>  <blocked URL>
```

#### 实验任务

这里 B 是 `hostb`（`192.168.20.99`），A 是 `hosta`（`10.8.0.99`，用户 `root`，密码 `dees`）。

1. 在 `hostb` 上建立通往 `hosta` 的动态端口转发隧道。和任务 1 一样，命令会一直运行，不显示任何内容：不用管它，换其他终端继续。
2. 在内部网络的主机 `B`、`B1` 和 `B2`（即 `hostb`、`hostb1` 和 `hostb2`）上，用 `curl` 经代理访问所有被屏蔽的网站。被屏蔽的网站是替身网站 `www.example.com`，以及你在任务 0 中屏蔽的两个网站。

> **Questions:**
>
> 1. 哪台计算机真正与目标网站服务器建立了连接？
> 2. 这台计算机怎么知道该连接哪台服务器？

### 任务 2.2：用浏览器测试隧道

> **Note:** 这个任务省略了。像任务 2.1 那样用 `curl`。

> **Differs from SEED:** SEED 用虚拟机上的 Firefox 测试隧道（虚拟机以 `192.168.20.1` 接入内部网络）。然后它要求你在路由器上运行 `tcpdump`，断开隧道，并描述你看到的现象。WebSeed 的这些实验没有浏览器，虚拟机也不在内部网络上。

### 任务 2.3：用 Python 编写 SOCKS 客户端

端口转发要起作用，隧道必须知道把数据转发到哪里，也就是数据的最终目的地。静态隧道在你建立它时就得到了目的地，所以目的地是写死在隧道里的。动态隧道在建立时没有得到目的地，那代理怎么知道该把数据转发到哪里呢？

是应用程序告诉它的：应用程序和代理之间使用一种额外的协议。常用的这类协议是 SOCKS（Socket Secure），它是事实上的代理标准。所以，应用程序只有自己支持 SOCKS，才能使用 SOCKS 代理。`curl` 支持，Firefox 也支持，但 `telnet` 不支持，所以它不能直接使用这类代理。在这个任务中，你用 Python 编写一个非常简单的 SOCKS 客户端：

```
#!/bin/env python3
import socks

s = socks.socksocket()
s.set_proxy(socks.SOCKS5, "<proxy's IP>", <proxy's port>)
s.connect(("<server's IP or hostname>", <server's port>))

hostname = "www.example.com"
req = b"GET / HTTP/1.0\r\nHost: " + hostname.encode('utf-8') + b"\r\n\r\n"
s.sendall(req)
response = s.recv(2048)
while response:
  print(response.split(b"\r\n"))
  response = s.recv(2048)
```

#### 实验任务

> **Note:** SEED 的文件是 `/home/seed/lab` 里的 `socks_client.py`。编辑之前先把它复制成另一个名字（`cp socks_client.py my_client.py`），而且不要把副本命名为 `socks.py`：否则 Python 会导入你的程序，而不是 `socks` 模块。

1. 把程序补充完整。
2. 用它从主机 `B`、`B1` 和 `B2` 经任务 2.1 的代理访问 `http://www.example.com`。每台主机看到的文件都一样，所以一份副本就够了：`python3 /home/seed/lab/my_client.py`。


这个程序只发送 HTTP 请求，不发送 HTTPS 请求：因为有 TLS 握手，发送 HTTPS 请求要复杂得多。这个任务只需要 HTTP。

> **Check:** 这项检查测试的是任务 2.1。检查通过的条件是：`hostb1` 经 `hostb` 上一个 `ssh` 进程的 SOCKS 端口得到 `www.example.com` 的页面；网站看到请求来自 `hosta`。它还要求路由器针对 `www.example.com` 的出站规则仍然阻止 `hostb1` 直接访问该网站。按下检查时，让隧道保持运行。
