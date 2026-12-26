`server-2` 在 `10.9.0.6`（端口 9090），少给一条提示。它打印缓冲区的地址，但不打印帧指针，所以你不知道缓冲区的大小。

1. 给它发一条无害的消息：

   ```
   $ echo hello | nc 10.9.0.6 9090
   ^C
   ```

2. 读它的日志（`/var/log/seed/bof-server-2.log`）：

   ```
   Got a connection from 10.9.0.1
   Starting stack
   Input size: 6
   Buffer's address inside bof():     0x0000fffffffff3d0
   ==== Returned Properly ====
   ```

缓冲区的大小写在 `server-code/Makefile` 里，但你不能用它：真正的攻击者拿不到这个文件。你确实知道两件事。缓冲区在 100 到 200 字节之间。而且由于内存对齐，在 64 位机器上，帧指针的值总是 8 的倍数。

构造**一个**载荷，让它对这个范围内的任意缓冲区大小都有效，并用它拿到 root shell（反向 shell）。不要一个大小一个大小地试（暴力破解）：攻击需要尝试的次数越多，就越可能被发现。

> **Questions:** 你的这一个载荷，怎样对范围内的每种缓冲区大小都有效？什么能表明它奏效了？

> **Check:** 检查通过的条件：服务器 2 的日志里出现你 shellcode 命令的输出（SEED 的 `(^_^) SUCCESS SUCCESS (^_^)`、`Hello 64` 或 `id` 的输出）；或者你的载荷在服务器 2 上启动的程序（例如反向 shell）仍在运行。如果你用反向 shell，点检查按钮时不要关掉它。
