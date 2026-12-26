任务 1 让人觉得，从攻击者的网页不可能设置恒温器的温度：浏览器的同源策略保护挡住了它。在这个任务中，你要攻破这层保护。

思路是：这一策略看的是主机名，不是 IP 地址。只要网页请求的 URL 中用的是 `www.attacker32.com`，它们就符合策略，但不一定到达 `www.attacker32.com` 的 Web 服务器。

用户的浏览器向 `www.attacker32.com` 发送请求之前，需要知道这个名字的 IP 地址，所以用户的机器会发出 DNS 请求。如果本地 DNS 服务器没有缓存这个地址，请求最终会到达 `attacker32.com` 的域名服务器，而它由攻击者控制。所以应答由攻击者决定。

### 步骤 1：修改 JavaScript 代码

网页 `www.attacker32.com/change` 来自 `www.attacker32.com` 服务器，所以按同源策略，它只能与这台服务器交互。在攻击者的 Web 服务器上，它的 JavaScript 代码在 `~/lab/volumes/rebind_server/templates/js/change.js`。

1. 把代码的第一行从 `http://www.seediot32.com` 改成下面这一行（已安装 `nano`）：

   ```
   let url_prefix = 'http://www.attacker32.com'
   ```

2. 在 Firefox 中重新加载网页，再点一次按钮。

> **Questions:** Web 控制台里还有错误信息吗？为什么？

> **Note:** 攻击者的 Web 服务器每次收到请求，都按磁盘上的现状发送文件，所以不用重启任何东西。绕过 Firefox 的缓存重新加载网页（Ctrl+Shift+R），确保 Firefox 重新请求这个文件。

> **Differs from SEED:** SEED 的容器中，这个文件在 `/app/rebind_server/templates/js/change.js`，SEED 要你改完后重启容器。

### 步骤 2：实施 DNS 重绑定

代码现在把请求发往 `www.attacker32.com`，所以请求又回到了攻击者的 Web 服务器。你想让它们去往 IoT 服务器，DNS 重绑定能做到这一点（[DNS 重绑定](#concepts-dns-rebinding)）。首先，`www.attacker32.com` 映射到攻击者 Web 服务器的 IP 地址，这样用户从 `http://www.attacker32.com/change` 拿到的是真正的网页。然后，在点击按钮之前，你把这个名字重新映射到 IoT 服务器的 IP 地址，按钮的请求就会发到那里。

这个映射在区域文件 `zone_attacker32.com` 中，位于攻击者域名服务器的 `/etc/bind` 文件夹。它的第一个条目是应答的默认生存时间（`TTL`），单位是秒：一个应答能在 DNS 缓存中留多久。你可能需要修改它。区域文件的内容是：

```
$TTL 3D
@       IN      SOA   ns.attacker32.com. admin.attacker32.com. (
                2008111001
                8H
                2H
                4W
                1D)

@       IN      NS    ns.attacker32.com.

@       IN      A     10.9.0.180
www     IN      A     10.9.0.180
ns      IN      A     10.9.0.153
*       IN      A     10.9.0.100
```

1. 在 `attacker-ns` 标签页中编辑区域文件（`nano /etc/bind/zone_attacker32.com`）。
2. 让域名服务器重新加载区域数据：

   ```
   root@attacker-ns:~# rndc reload attacker32.com
   ```

3. 本地 DNS 服务器在前面的任务中已经缓存了 `www.attacker32.com` 的地址，会一直保留到 TTL 过期。为了不必等待，你可以在 `local-dns` 标签页中清空它的缓存，但只能在攻击开始之前。攻击一旦开始，就不要再碰本地 DNS 服务器。

   ```
   root@local-dns:~# rndc flush
   ```

> **Note:** 实验重启后，你的修改仍然保留。

两步都完成后，`change` 网页（来自 `www.attacker32.com`）上的按钮就能设置恒温器的温度。

> **Questions:** 你给应答设了多大的 TTL，它为什么重要？按钮的请求现在发到了哪里，浏览器为什么允许？

> **Differs from SEED:** 讲义自己印的区域文件有另一个 TTL（`1000`）和另一些地址（`10.9.0.22` 和 `10.9.0.21`），来自较旧的环境；上面这份是这里攻击者域名服务器上的文件，和 SEED 容器中的一样。

> **Check:** 检查按地址 `10.9.0.180` 向攻击者的 Web 服务器请求 `/js/change.js`，不管 `www.attacker32.com` 当时解析到哪里。如果文件像步骤 1 要求的那样，把 `url_prefix` 设为 `http://www.attacker32.com`，检查就通过。步骤 2 没有自己的检查：任务 3 的检查会扮演访问攻击者网页的用户。
