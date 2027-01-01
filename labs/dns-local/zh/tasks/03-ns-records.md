任务 2 的缓存投毒攻击只影响一个主机名 `www.example.com`。对于另一个主机名，比如 `mail.example.com`，你还得再攻击一次。如果一次攻击就能影响整个 `example.com` 域名，效率会更高。

思路是利用 DNS 应答的权威部分。伪造应答时，除了在回答部分放入回答，再在权威部分加上下面这条记录。本地 DNS 服务器一旦缓存了它，之后查询 `example.com` 域名下的任何主机名，都会把 `ns.attacker32.com` 当作域名服务器。`ns.attacker32.com` 由攻击者控制（它的 IP 地址是 `10.9.0.153`），所以它能对任何查询给出伪造的回答。

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS       ns.attacker32.com.
```

> **Note:** 对于经 UDP 传来的应答，只有当它带有 DNS Cookie 时，本地 DNS 服务器才会保留它的权威部分。DNS Cookie 是一个 EDNS 选项（代码 10），它的前 8 个字节是查询中的客户端 Cookie，后面至少还有 8 个字节。查询的 OPT 记录就是 `pkt[DNS].ar`，其中的 Cookie 选项 `optcode` 为 10，有一个 `client_cookie` 字段。在 Scapy 里，把你应答中的这个选项构造成一个 `DNSRROPT`，里面带一个 `EDNS0TLV(optcode=10, optdata=...)`，`optdata` 是查询的客户端 Cookie 再加 8 个字节，并把它放进应答的附加部分（相应地设置 `arcount`）。

1. 在你的攻击代码里加入一条伪造的 NS 记录。任务 1 的“指南”里有 DNS 应答数据包中 NS 记录的示例，SEED 教材里也有详细的指导。
2. 清空本地 DNS 服务器的缓存：在 `local-server` 标签页里运行 `rndc flush`。
3. 发动攻击：启动你的程序，再在 `user` 标签页里运行 `dig www.example.com`。
4. 在 `user` 标签页里，对 `example.com` 域名下的其他主机名运行 `dig`，比如 `mail.example.com`。如果攻击成功，每个名字都会从 `ns.attacker32.com` 得到一个假 IP 地址。
5. 像任务 2 那样查看本地 DNS 服务器的缓存，看看伪造的 NS 记录在不在里面。和任务 2 一样，你的应答和真实的应答在赛跑：如果缓存里是真实的域名服务器，让程序继续运行，`rndc flush`，再查一次 `www.example.com`。

> **Questions:** 在缓存转储中，哪些记录把本地 DNS 服务器关于 `example.com` 的查询送往 `ns.attacker32.com`？会持续多久？[防御措施](#concepts-defences)中的哪一项能阻止这种攻击？

> **Differs from SEED:** BIND 9.20（Debian 13）要求经 UDP 传来的应答带有上面说的 DNS Cookie，才会保留它的权威部分。SEED 的 Ubuntu 20.04 上的 BIND 9.16 没有这个要求。

> **Check:** 如果本地 DNS 服务器的缓存里把 `ns.attacker32.com` 记为 `example.com` 的域名服务器，检查就通过。检查会自己转储缓存，从不清空缓存，并要求 `local-server` 保持实验设置的样子。
