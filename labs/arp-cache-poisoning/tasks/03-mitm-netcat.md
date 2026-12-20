This task is similar to Task 2, except that Hosts A and B are communicating using `netcat`, instead of `telnet`. Host M wants to intercept their communication, so it can make changes to the data sent between A and B. You can use the following commands to establish a `netcat` TCP connection between A and B:

```
On Host B (server, IP address is 10.9.0.6), run the following:
root@hostb:~# nc -lp 9090

On Host A (client), run the following:
root@hosta:~# nc 10.9.0.6 9090
```

Once the connection is made, you can type messages on A. Each line of messages will be put into a TCP packet sent to B, which simply displays the message. Your task is to replace every occurrence of your first name in the message with a sequence of `A`s. The length of the sequence should be the same as that of your first name, or you will mess up the TCP sequence number, and hence the entire TCP connection. You need to use your real first name, so we know the work is done by you.

> **Differs from SEED:** This task has no Check. SEED's `HostB` and `HostA` are `hostb` and `hosta`. As in Task 2, IP forwarding on `hostm` starts off. Turn it on and off with `sysctl net.ipv4.ip_forward=1` and `=0`, as Task 2 does.
