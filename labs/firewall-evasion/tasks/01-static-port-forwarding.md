The firewall in the lab setup prevents outside machines from connecting to any TCP server on the internal network, other than the SSH server. In this task, we would like to use static port forwarding to evade this restriction. More specifically, we will use `ssh` to create a static port forwarding tunnel between host A (on the external network) and host B (on the internal network), so whatever data is received on A's port X will be sent to B, from where the data is forwarded to the target T's port Y. In the following command, we use `ssh` to create such a tunnel.

```
$ ssh -4NT -L <A's IP>:<A's port X>:<T's IP>:<T's port Y>  <user id>@<B's IP>

// -4: use IPv4 only, or we will see some error message.
// -N: do not execute a remote command.
// -T: disable pseudo-terminal allocation (save resources).
```

Regarding A's IP, typically we use `0.0.0.0`, indicating that our port forwarding will listen to the connection from all the interfaces on A. If we want to limit the connection from a particular interface, we should use that interface's IP address. For example, if we want to limit the connection to the loopback interface, so only the program on the local host can use this port forwarding, we can use `127.0.0.1:<port>` or simply omit the IP address (the default IP address is `127.0.0.1`).

### Lab task

Please use static port forwarding to create a tunnel between the external network and the internal network, so we can telnet into the server on `B1`. Please demonstrate that you can do such telnet from hosts `A`, `A1` and `A2`.

> **Questions:** Please answer the following questions:
>
> 1. How many TCP connections are involved in this entire process? You should run `tcpdump` to capture the network traffic, and then point out all the involved TCP connections from the captured traffic.
> 2. Why can this tunnel successfully help users evade the firewall rule specified in the lab setup?

> **Differs from SEED:** SEED suggests Wireshark or `tcpdump`; here you use `tcpdump`.

> **Check:** the Check passes when `hosta1` gets `hostb1`'s telnet login prompt from a port on `hosta` that an `ssh` process there listens on, and `hostb1` sees the connection arrive from `hostb`. It also needs the router's ingress firewall to still stop `hosta1` from reaching `hostb1`'s telnet server directly. Keep the tunnel running when you press Check.
