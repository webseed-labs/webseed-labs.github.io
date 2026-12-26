The servers so far copy your input with `memcpy()`. The Level 3 server, `server-3` at `10.9.0.7` (port 9090), uses `strcpy()`, which stops at the first zero byte. Your payload can no longer contain any zeros.

That is the challenge, because addresses are harder to use on 64-bit machines. The program's addresses fit in 48 bits (up to `0x0000FFFFFFFFFFFF`), so the two highest bytes of every address are zero. Your payload needs at least one address, and `strcpy()` stops copying at the first zero.

1. Send the server a harmless message:

   ```
   $ echo hello | nc 10.9.0.7 9090
   ^C
   ```

2. Read its log:

   ```
   Got a connection from 10.9.0.1
   Starting stack
   Input size: 6
   Frame pointer (x29) inside foo():  0x0000fffffffff120
   Frame pointer (x29) inside bof():  0x0000ffffffffefc0
   Buffer's address inside bof():     0x0000ffffffffefe8
   ==== Returned Properly ====
   ```

3. Get a root shell on this server. You can use the shellcode from Task 1.

> **Questions:** How did you get your payload, address and all, past `strcpy()`?

> **Check:** the Check passes when server 3's log shows output from your shellcode's command (SEED's `(^_^) SUCCESS SUCCESS (^_^)`, `Hello 64`, or the output of `id`), or while a program your payload started on server 3, such as a reverse shell, is still running. If you use a reverse shell, keep it open while you press Check.
