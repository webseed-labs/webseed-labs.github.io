### 主机

这台机器同时扮演两方。你是攻击者，地址 `10.9.0.1`。Web 服务器是 Apache，地址 `10.9.0.5`，在 `/etc/hosts` 中的名字是 `www.seed-server.com`。Apache 已经在运行。

### CGI 程序

Apache 的 CGI 文件夹 `/usr/lib/cgi-bin` 里有两个 CGI 程序：`vul.cgi` 打印 `Hello World`，`getenv.cgi` 打印它的环境变量。两个程序都以 `#!/bin/bash_shellshock` 开头，也就是有漏洞的 bash。试一试：

```
$ curl http://www.seed-server.com/cgi-bin/vul.cgi
```

两个 CGI 程序和站点文件 `server_name.conf` 的副本在 `~/lab` 中，供你阅读。真正的文件在 `/usr/lib/cgi-bin` 和 `/etc/apache2/sites-available` 中。用 `sudo` 修改它们。

### 工具

系统已装好 `curl`、`nc` 和 `sudo`。这里没有网页浏览器：SEED 讲义里用浏览器的地方，改用 `curl`。两个终端标签页都在攻击者 `10.9.0.1` 上；第二个标签页 `seed@VM (2)` 用于任务 4 的监听程序。

### 检查

任务 3 到任务 5 有检查按钮。检查 3 和检查 4 查看这台机器的 `/tmp` 文件夹和网络连接，不做任何修改。检查 5 会向 `vul.cgi` 发送一个自己的请求，事后清理干净。每个任务末尾的检查框写明了该任务的检查看什么。

> **Differs from SEED:** SEED 在 Docker 容器里运行 Web 服务器，你从虚拟机攻击它。这里没有容器：Apache 就在这台机器上运行，用的是容器的地址，而你是同一台机器上的攻击者。SEED 要你把 `www.seed-server.com` 加进 `/etc/hosts`；这里已经加好了。SEED 的虚拟机有浏览器；这台机器没有。检查按钮是额外加的：SEED 没有。
