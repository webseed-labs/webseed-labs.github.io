### 背景：IoT

攻击目标是防火墙后面的一台 IoT 设备，从外部无法直接访问它。你要让内部用户运行你的 JavaScript 代码，好让 DNS 重绑定攻击能与这台设备交互。

许多 IoT 设备内置一个简单的 Web 服务器，用户通过 Web API 与它们交互。防火墙通常让外部无法直接访问它们，所以许多设备没有实现强认证。攻击者一旦找到办法与它们交互，就能轻易破坏它们的安全。

这里用一个简单的 Web 服务器模拟这样一台有漏洞的 IoT 设备，它用来设置室温。它提供两个 API：`password` 和 `temperature`。要设置温度，向 `temperature` API 发送 HTTP 请求，带上两项数据：目标温度值和密码。密码是定期更换的秘密，但 `password` API 会把它给出来。所以要设置温度，先获取密码，再把它附在 `temperature` 请求中。

这个密码不是用来认证的：它用来挡住跨站请求伪造（CSRF）攻击。没有它，一次简单的 CSRF 攻击就够了，用不着更复杂的 DNS 重绑定攻击。为了简单，SEED 把密码写死了；在真实系统中，它会定期重新生成。

### 网络和机器

SEED 的实验有两个网络。家庭网络（`192.168.60.0/24`）模拟典型的家庭网络：用户机器和 IoT 设备都在上面，由路由器上的防火墙保护。外部网络（`10.9.0.0/24`）模拟外部世界：本地 DNS 服务器，以及攻击者的域名服务器和 Web 服务器。攻击者拥有域名 `attacker32.com`，由攻击者的域名服务器托管。Web 服务器托管着用于攻击的恶意网站。

这些机器都已经在运行，就在这台机器上：

| 机器 | 地址 | 是什么 | 标签页 |
|---|---|---|---|
| 用户机器（就是这台机器） | `10.9.0.1`、`192.168.60.1` | SEED 的用户虚拟机：Firefox（“浏览器”标签页）和你的 shell | `seed@VM` |
| `local-dns` | `10.9.0.53` | 本地 DNS 服务器（BIND）。它把 `attacker32.com` 转发给攻击者的域名服务器。 | `local-dns` |
| `attacker-ns` | `10.9.0.153` | 攻击者的域名服务器（BIND），负责区域 `attacker32.com` | `attacker-ns` |
| `attacker-www` | `10.9.0.180` | 攻击者的 Web 服务器 `www.attacker32.com` | |
| `iot` | `192.168.60.80` | IoT 设备的 Web 服务器 `www.seedIoT32.com` | |

`seedhosts` 列出这些机器。`local-dns` 和 `attacker-ns` 标签页是这两台机器上的 root shell；和 SEED 的容器一样，每个标签页都在 `/etc/bind` 中看到自己服务器的配置。

### 域名服务器

在这台机器上，域名服务器的文件在 `/srv/local-dns` 和 `/srv/attacker-ns`；每个标签页把自己的那份看作 `/etc/bind`。你对区域文件的修改在实验重启后仍然保留；**重置实验** 会换回 SEED 的文件。本地 DNS 服务器的缓存不会在实验重启后保留。

### Web 服务器

**攻击者的 Web 服务器** 运行 SEED 的 Flask 应用，代码来自你那份 SEED 的 `Labsetup/volumes/rebind_server`，位于 `~/lab/volumes/rebind_server`（即 `/home/seed/lab/volumes/rebind_server`）；SEED 的容器把它挂载在 `/app/rebind_server`。它的输出在 `/var/log/seed/attacker-www.log`。**IoT 服务器** 运行 SEED 的 `rebind_iot` 应用，位于 `/opt/seed/lab/lib/rebind_iot`，只读。

### 用户机器

用户机器已经按 SEED 的“配置用户虚拟机”一节配置好了：

- 步骤 0 和步骤 1：Firefox 的 DNS over HTTPS 已关闭，DNS 缓存时间（`network.dnsCacheExpiration`）为 10 秒。Firefox 每次启动都会这样设置。
- 步骤 2：`/etc/hosts` 中有 IoT 服务器的名字，没有任何包含 `attacker32.com` 的条目：

  ```
  192.168.60.80  www.seedIoT32.com
  ```

- 步骤 3：本地 DNS 服务器是 `/etc/resolv.conf` 中唯一的 `nameserver`：

  ```
  nameserver 10.9.0.53
  ```

Firefox 的设置页写着“Your browser is being managed by your organization”：这是 WebSeed 的策略，它禁用了附加组件（一个也装不了），并锁定了几项设置。

### 测试实验环境

用 `dig` 命令查询 `www.attacker32.com` 和 `ns.attacker32.com` 的 IP 地址。它们应该是 `10.9.0.180` 和 `10.9.0.153`。

```
$ dig www.attacker32.com
$ dig ns.attacker32.com
```

在 Firefox 中打开这两个 URL：它们显示恒温器和攻击者的网站。在恒温器上，拖动滑块可以改变温度设置。

```
http://www.seedIoT32.com
http://www.attacker32.com
```

### 检查

任务 2 和任务 3 有 **检查** 按钮。任务 2 的检查向攻击者的 Web 服务器请求 `/js/change.js`。任务 3 的检查扮演访问攻击者网站的用户：你的 Firefox 中有一个隐藏标签页（不在标签栏中），它有自己的 Cookie，不用代理，打开 `http://www.attacker32.com/`；任务 3 中有说明。为了区分受害者的请求和其他请求，IoT 服务器会把两类请求写进一个只有 root 能读的日志：每个 POST 请求，以及每个所用名字不是它自己名字的请求。它对这些请求的响应都带有头部 `X-WebSeed-Request`。

每个任务末尾的“检查”框说明了这项检查看什么。

> **Differs from SEED:** 这里没有容器：每台机器都在这里运行，`local-dns` 和 `attacker-ns` 标签页就是它们的 shell。这里省略了 SEED 的路由器：它只负责把家庭网络连到外部（用 NAT），并阻止外部访问 IoT 设备，没有哪个任务需要它；所以这台机器同时在两个网络上，而攻击者的机器根本访问不到 IoT 设备。SEED 的步骤 0 到 3 已经替你做好了（见上文）。域名服务器是 BIND 9.20。服务器是 SEED 的 Flask 应用，运行在 Debian 的 Flask 3.1 上，未做改动；IoT 服务器的请求日志和 `X-WebSeed-Request` 头部是 WebSeed 为检查加的。“检查”按钮是额外加的：SEED 没有。
