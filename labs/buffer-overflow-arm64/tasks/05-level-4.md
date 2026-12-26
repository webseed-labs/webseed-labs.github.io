`server-4`, at `10.9.0.8` (port 9090), is like Level 3, but its buffer is much smaller. It still reads up to 517 bytes. Its log:

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff120
Frame pointer (x29) inside bof():  0x0000fffffffff0e0
Buffer's address inside bof():     0x0000fffffffff100
==== Returned Properly ====
```

1. Compare the frame pointer of `bof()` with the buffer's address in its log.
2. Get a root shell on this server.

> **Questions:** What does the log tell you about the buffer? How did your attack get around its size?

> **Check:** the Check passes when server 4's log shows output from your shellcode's command (SEED's `(^_^) SUCCESS SUCCESS (^_^)`, `Hello 64`, or the output of `id`), or while a program your payload started on server 4, such as a reverse shell, is still running. If you use a reverse shell, keep it open while you press Check.
