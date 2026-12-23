`server-2`, at `10.9.0.6` (port 9090), gives one hint fewer. It prints the buffer's address but not the frame pointer, so you do not know the buffer's size.

```
$ echo hello | nc 10.9.0.6 9090
^C
```

Its log (`/var/log/seed/bof-server-2.log`):

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Buffer's address inside bof():     0x0000fffffffff3d0
==== Returned Properly ====
```

The buffer's size is in `server-code/Makefile`, but you may not use it: a real attacker would not have that file. You do know that the buffer is between 100 and 200 bytes. You also know that, because of memory alignment, the frame pointer's value is always a multiple of 8 on a 64-bit machine.

Build **one** payload that works for any buffer size in that range, and use it to get a root shell (a reverse shell). Trying one size at a time (brute force) does not earn full credit, because the more tries an attack needs, the more likely it is to be detected. Describe your method in your report, with evidence.

> **Check:** the Check passes when server 2's log shows output from your shellcode's command (SEED's `(^_^) SUCCESS SUCCESS (^_^)`, `Hello 64`, or the output of `id`), or while a program your payload started on server 2, such as a reverse shell, is still running. If you use a reverse shell, keep it open while you press Check.
