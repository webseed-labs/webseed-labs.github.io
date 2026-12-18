`server-4`, at `10.9.0.8` (port 9090), is like Level 3, but its buffer is much smaller. Compare the frame pointer of `bof()` with the buffer's address in its log. It still reads up to 517 bytes. Get a root shell on this server.

```
Got a connection from 10.9.0.1
Starting stack
Input size: 6
Frame pointer (x29) inside foo():  0x0000fffffffff120
Frame pointer (x29) inside bof():  0x0000fffffffff0e0
Buffer's address inside bof():     0x0000fffffffff100
==== Returned Properly ====
```

**Check:** as for Level 1, with server 4. If you use a reverse shell, keep it open while you press Check.
