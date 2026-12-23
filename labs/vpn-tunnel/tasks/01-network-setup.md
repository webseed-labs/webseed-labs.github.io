You will create a VPN tunnel between a computer (the client) and a gateway, so that the computer can reach a private network through the gateway. You need three machines: the VPN client (also Host U), the VPN server (the router and gateway), and a host in the private network (Host V). `client` is Host U, `router` is the VPN server, and `host1` is Host V.

In practice the VPN client and server are connected through the Internet. For simplicity, they are on the same network here, and that network, `10.9.0.0/24`, simulates the Internet. Host V is connected to the VPN server, which is also its gateway. Host V is not directly reachable from the Internet, or from Host U.

**Shared folder.** You write your code in `~/lab/volumes` in the `seed@VM` tab, and run it in the hosts at `/home/seed/lab/volumes`.

**Packet sniffing.** If things do not go as expected, looking at where packets go helps you find the problem. You can run `tcpdump` on a host. To sniff one interface, for example `eth0`:

```
root@router:~# tcpdump -i eth0 -n
```

Inside a host, you only see the packets going in and out of that host. In the `seed@VM` tab you can sniff the bridges that join the hosts (`seednet` for `10.9.0.0/24`, `lan60` for `192.168.60.0/24`, `lan50` for `192.168.50.0/24`), and see all the packets among the hosts. Use `ip address` to list a machine's interface names.

**Testing.** Run these tests to make sure the lab environment is set up correctly:

- Host U can communicate with the VPN server.
- The VPN server can communicate with Host V.
- Host U should not be able to communicate with Host V.
- Run `tcpdump` on the router, and sniff the traffic on each of the networks. Show that you can capture packets.

> **Note:** Inside the hosts, the interfaces are `eth0`, and `eth1` on the private side of `router` and `crouter`.

> **Differs from SEED:** SEED has you download the lab's files and start its containers; here the lab is already running. SEED's network figure is left out: the hosts and addresses are listed in the Lab environment step.
