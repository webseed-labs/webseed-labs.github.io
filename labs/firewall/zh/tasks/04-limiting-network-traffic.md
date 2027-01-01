除了拦截数据包，防火墙还可以用 `iptables` 的 `limit` 模块限制通过它的数据包数量。这里你要用它限制从 `10.9.0.5` 进入内部网络的数据包数量。`iptables -m limit -h` 会显示这个模块的手册：

```
$ iptables -m limit -h
limit match options:
--limit avg             max average match rate: default 3/hour
                        [Packets per second unless followed by
                        /sec /minute /hour /day postfixes]
--limit-burst number    number to match in a burst, default 5
```

1. 在 `router` 标签页里运行下面的命令：

   ```console
   # iptables -A FORWARD -s 10.9.0.5 -m limit \
            --limit 10/minute --limit-burst 5 -j ACCEPT

   # iptables -A FORWARD -s 10.9.0.5 -j DROP
   ```

2. 在 `hosta` 标签页里，从 `10.9.0.5` ping `192.168.60.5`，持续约 30 秒，观察哪些 ping 得到了应答：`icmp_seq` 的编号里缺了哪个，哪个 ping 就没有得到应答。
3. 去掉第二条规则，再做一次实验。在 `router` 标签页里运行 `iptables -D FORWARD 2`，就能删除它。
4. 重新添加第二条规则，然后点检查按钮。
5. 像任务 2.A 的清理那样清除规则。如果留着它们，你在任务 5 里发送的数据包也会被丢弃。

> **Note:** 添加或列出第一条规则时，`iptables` 会显示 `Warning: Extension limit revision 0 not supported, missing kernel module?`。不用管它：限制照样有效。

> **Questions:** 有第二条规则和没有第二条规则时，各有哪些 ping 得到了应答？第二条规则是否必要？为什么？

> **Check:** 检查从 `hosta` 向 `192.168.60.5` 发送 20 个 ping，间隔 0.2 秒；如果你的规则限制了得到应答的 ping 的数量，检查就通过。点检查按钮时，两条规则都要保留。
规则只能设在 `router` 上：其他机器上不能有防火墙规则。
