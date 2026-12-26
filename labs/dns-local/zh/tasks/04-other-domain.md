在任务 3 中，你给本地 DNS 服务器的缓存投了毒，让 `ns.attacker32.com` 成为 `example.com` 域名的域名服务器。现在试着把攻击扩展到另一个域名。在对 `www.example.com` 查询的伪造应答中，往权威部分再加一个条目，让 `ns.attacker32.com` 也成为 `google.com` 的域名服务器：

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS   ns.attacker32.com.
google.com.             259200  IN      NS   ns.attacker32.com.
```

> **Note:** 和任务 3 一样，对于经 UDP 传来的应答，BIND 9.20 只有在它带有 DNS Cookie 时，才会保留它的权威部分。

1. 稍微改一下你的攻击代码，加上第二条记录。你攻击的仍然是对 `example.com` 的查询，而不是对 `google.com` 的查询。
2. 像任务 3 那样对本地 DNS 服务器发动攻击：清空缓存，启动你的程序，在 `user` 标签页里运行 `dig www.example.com`。
3. 查看 DNS 缓存，看看哪条记录被缓存了。

> **Questions:** 本地 DNS 服务器缓存了两条 NS 记录中的哪一条？它为什么会保留一条而不保留另一条？
