This task is Task 2 again, with `netcat` in place of Telnet: M gets between A and B and changes what A sends.

Start a `netcat` server on B (`10.9.0.6`), in the `hostb` tab:

```console
# nc -lp 9090
```

Connect to it from A, in the `hosta` tab:

```console
# nc 10.9.0.6 9090
```

Now type messages on A. Each line goes to B in one TCP packet, and B prints it.

Write a program on M that replaces every occurrence of your first name in A's messages with a string of `A`s of the same length. The length matters: a longer or shorter payload throws off the TCP sequence numbers, and the connection breaks.

> **Note:** As in Task 2, turn IP forwarding on `hostm` on and off with `sysctl net.ipv4.ip_forward=1` and `=0`. It is off when the lab starts.
