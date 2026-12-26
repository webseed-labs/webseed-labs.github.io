到目前为止，每条 `dig` 命令都用 `@<ip>` 指明要和哪台 DNS 服务器通信。对 `dig` 来说这没问题，但其他依赖 DNS 的软件会去问操作系统的本地 DNS 服务器。所以要告诉操作系统，你搭建的这台 DNS 服务器就是系统的本地 DNS 服务器。

用户机器（虚拟机）在它的解析器配置文件 `/etc/resolv.conf` 里，用 `nameserver` 条目列出它的 DNS 服务器。第一个条目是首选 DNS 服务器，所以本地 DNS 服务器的 IP 地址要放在那里，作为第一个 `nameserver` 条目。

> **Note:** 在这台虚拟机上，`/etc/resolv.conf` 是一个普通文件，没有任何程序会覆盖它。直接编辑它（用 `sudo`），让 `nameserver 10.9.0.53` 成为它的第一行 `nameserver`。实验结束时，要删除的就是这一行。

1. 在 `seed@VM` 标签页里，用 `sudo` 编辑 `/etc/resolv.conf`，把下面这一行放在其他所有 `nameserver` 行的前面：

   ```
   nameserver 10.9.0.53
   ```

2. 重复任务 5 的测试命令，但去掉 `@<ip>`。在每个应答里看 `SERVER` 这一行，它显示的是回答查询的服务器。如果设置没有生效，这里显示的会是另一个 IP 地址。

   ```
   $ dig abc.example.edu

   ...
   ;; ANSWER SECTION:
   abc.example.edu.	259200	IN	A	1.2.3.7

   ;; Query time: 3 msec
   ;; SERVER: 10.9.0.53#53(10.9.0.53)
   ...
   ```

> **Note:** 完成实验后，删除你添加的条目，否则它会在之后的实验里造成很多问题。如果以后网络正常却上不了网，原因很可能就是这个忘了删除的条目：它会让 DNS 查询失败。

> **Differs from SEED:** SEED 的虚拟机用动态主机配置协议（DHCP）获得网络设置，比如 IP 地址和本地 DNS 服务器。DHCP 客户端会用 DHCP 服务器提供的内容覆盖 `/etc/resolv.conf`。所以 SEED 把条目加到 `resolvconf` 的头文件 `/etc/resolvconf/resolv.conf.d/head` 里，再运行 `sudo resolvconf -u`，把头文件的内容放到生成的解析器配置文件前面。这台虚拟机既没有 DHCP 客户端，也没有 `resolvconf`。

> **Check:** 检查会再运行一遍检查 5 的测试，所以它同样会清空本地 DNS 服务器的缓存，并覆盖它的 `/etc/bind/dump.db`。然后它在虚拟机上运行不带 `@` 的 `dig www.example.edu`。当本地 DNS 服务器 `10.9.0.53` 回答了这个查询（看 `dig` 输出的 `SERVER` 行），并给出与 `example.edu` 服务器相同的地址时，检查通过。
