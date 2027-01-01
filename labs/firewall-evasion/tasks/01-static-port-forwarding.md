The firewall stops outside machines from connecting to any TCP server on the internal network other than the SSH server. In this task you evade that restriction with static port forwarding (see [SSH port forwarding](#concepts-ssh-port-forwarding)).

`ssh` creates a static port-forwarding tunnel between host A, on the external network, and host B, on the internal network. Whatever data A receives on its port X goes to B, and B forwards it to port Y of the target T. This command creates such a tunnel; put your own values in place of each `<...>`:

```
ssh -4NT -L <A's IP>:<A's port X>:<T's IP>:<T's port Y>  <user id>@<B's IP>

// -4: use IPv4 only, or we will see some error message.
// -N: do not execute a remote command.
// -T: disable pseudo-terminal allocation (save resources).
```

For A's IP you usually give `0.0.0.0`: the tunnel then listens for connections on all of A's interfaces. To accept connections on one interface only, give that interface's IP address. For example, to limit the tunnel to the loopback interface, so that only programs on A itself can use it, give `127.0.0.1:<port>`, or leave the IP address out (the default is `127.0.0.1`).

### Lab task

Here A is `hosta` (`10.8.0.99`), B is `hostb` (`192.168.20.99`, user `root`, password `dees`), and T is the telnet server on `B1`, `hostb1` (`192.168.20.5`).

1. On `hosta`, create a static port-forwarding tunnel between the external network and the internal network, so that you can telnet into the server on `B1`. For port X, choose any port above 1023, such as `8000`. After the password, the command prints nothing and keeps running: the tunnel is up. Leave it, and press **+** and run `seedsh hosta` when you need another shell on `hosta`.
2. Start `tcpdump` on the machines whose traffic you want to see.
3. Telnet into `B1` through the tunnel from hosts `A`, `A1` and `A2`: `hosta`, `hosta1` and `hosta2` (`seedsh hosta1` opens a shell on `hosta1`). `telnet <address> <port>` connects to a port other than telnet's own.


> **Questions:**
>
> 1. How many TCP connections does this whole process involve? Point out each of them in the traffic you captured.
> 2. Why does this tunnel get past the firewall rule from the lab setup?

> **Differs from SEED:** SEED suggests Wireshark or `tcpdump`; here you use `tcpdump`.

> **Check:** the Check passes when `hosta1` gets `hostb1`'s telnet login prompt from a port on `hosta` that an `ssh` process there listens on, and `hostb1` sees the connection arrive from `hostb`. It also needs the router's ingress firewall to still stop `hosta1` from reaching `hostb1`'s telnet server directly. Keep the tunnel running when you press Check.
