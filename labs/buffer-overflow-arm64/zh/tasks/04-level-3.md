前面的服务器都用 `memcpy()` 复制你的输入。第 3 级服务器 `server-3`（`10.9.0.7`，端口 9090）用的是 `strcpy()`，它遇到第一个零字节就停止。你的载荷里不能再有任何零。

难点就在这里，因为在 64 位机器上，地址更难用。程序的地址只占 48 位（最大到 `0x0000FFFFFFFFFFFF`），所以每个地址的最高两个字节都是零。你的载荷至少需要一个地址，而 `strcpy()` 遇到第一个零就停止复制。

1. 给服务器发一条无害的消息：

   ```
   $ echo hello | nc 10.9.0.7 9090
   ^C
   ```

2. 读它的日志：

   ```
   Got a connection from 10.9.0.1
   Starting stack
   Input size: 6
   Frame pointer (x29) inside foo():  0x0000fffffffff120
   Frame pointer (x29) inside bof():  0x0000ffffffffefc0
   Buffer's address inside bof():     0x0000ffffffffefe8
   ==== Returned Properly ====
   ```

3. 在这台服务器上拿到 root shell。你可以用任务 1 的 shellcode。

> **Questions:** 你是怎样让载荷连同其中的地址一起通过 `strcpy()` 的？

> **Check:** 检查通过的条件：服务器 3 的日志里出现你 shellcode 命令的输出（SEED 的 `(^_^) SUCCESS SUCCESS (^_^)`、`Hello 64` 或 `id` 的输出）；或者你的载荷在服务器 3 上启动的程序（例如反向 shell）仍在运行。如果你用反向 shell，点检查按钮时不要关掉它。
