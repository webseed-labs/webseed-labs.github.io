DNS 应答有一个附加部分，用来提供附加信息。实际上，它大多给出一些主机名的 IP 地址，尤其是权威部分中那些主机名的地址。这里你要伪造这个部分中的一些条目，看看目标本地 DNS 服务器会不会缓存它们。在对 `www.example.com` 查询的伪造应答中，除了回答部分的条目，再加上下面这些条目：

```
;; AUTHORITY SECTION:
example.com.            259200  IN   NS   ns.attacker32.com.
example.com.            259200  IN   NS   ns.example.com.

;; ADDITIONAL SECTION:
ns.attacker32.com.      259200  IN   A    1.2.3.4   (1)
ns.example.net.         259200  IN   A    5.6.7.8   (2)
www.facebook.com.       259200  IN   A    3.4.5.6   (3)
```

条目（1）和（2）与权威部分中的主机名有关。条目（3）和应答中的任何条目都没有关系，但它给用户提供了“好心”的帮助：他们不必再去查 Facebook 的 IP 地址。

> **Note:** 和任务 3 一样，对于经 UDP 传来的应答，BIND 9.20 只有在它带有 DNS Cookie 时，才接受其中的权威记录。所以你伪造的应答需要带上这个 Cookie，它的权威记录才算数。

1. 用 Scapy 伪造这个 DNS 应答。
2. 像任务 3 那样发动攻击：清空缓存，启动你的程序，在 `user` 标签页里运行 `dig www.example.com`。
3. 查看本地 DNS 服务器的缓存。

> **Questions:** 本地 DNS 服务器缓存了哪些条目，没有缓存哪些？为什么？
