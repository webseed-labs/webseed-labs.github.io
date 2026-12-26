`server-4` 在 `10.9.0.8`（端口 9090），和第 3 级相似，但它的缓冲区小得多。它仍然最多读取 517 个字节。它的日志：

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff120
Frame pointer (x29) inside bof():  0x0000fffffffff0e0
Buffer's address inside bof():     0x0000fffffffff100
==== Returned Properly ====
```

1. 比较日志里 `bof()` 的帧指针和缓冲区的地址。
2. 在这台服务器上拿到 root shell。

> **Questions:** 关于缓冲区，日志告诉了你什么？你的攻击是怎样绕过它的大小限制的？

> **Check:** 检查通过的条件：服务器 4 的日志里出现你 shellcode 命令的输出（SEED 的 `(^_^) SUCCESS SUCCESS (^_^)`、`Hello 64` 或 `id` 的输出）；或者你的载荷在服务器 4 上启动的程序（例如反向 shell）仍在运行。如果你用反向 shell，点检查按钮时不要关掉它。
