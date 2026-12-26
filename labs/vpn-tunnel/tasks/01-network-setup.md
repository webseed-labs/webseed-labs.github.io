In this lab you build a VPN tunnel between a computer (the client) and a gateway, so that the computer can reach a private network through the gateway. In this task you meet the machines, and test that the network behaves as the lab expects before you build anything.

The tunnel needs three machines:

- `client` is the VPN client, also called Host U.
- `router` is the VPN server: the router and gateway of the private network.
- `host1` is Host V, a host in the private network.

In practice the VPN client and server meet across the Internet. Here they share one network, `10.9.0.0/24`, which plays the Internet. Host V is connected to the VPN server, which is also its gateway. Neither the Internet nor Host U can reach Host V directly.

You write your code in `~/lab/volumes` in the `seed@VM` tab, and run it in the hosts, in `/home/seed/lab/volumes`.

### Packet sniffing

When things do not go as expected, watching where packets go helps you find the problem. Run `tcpdump` on a host to sniff one of its interfaces, for example `eth0`:

```
root@router:~# tcpdump -i eth0 -n
```

Inside a host, you see only the packets going in and out of that host. In the `seed@VM` tab you can sniff the bridges that join the hosts, and see all the packets among them: `seednet` for `10.9.0.0/24`, `lan60` for `192.168.60.0/24` and `lan50` for `192.168.50.0/24`. `ip address` lists a machine's interface names.

> **Note:** Inside the hosts, the interfaces are `eth0`, and `eth1` on the private side of `router` and `crouter`.

### Testing

Make sure the lab environment is set up correctly:

1. In the `client` tab, run `ping -c 3 10.9.0.11`: Host U should reach the VPN server.
2. In the `router` tab, run `ping -c 3 192.168.60.5`: the VPN server should reach Host V.
3. In the `client` tab, run `ping -c 3 192.168.60.5`: Host U should not reach Host V.
4. Run `tcpdump` on `router`, on `eth0` and then on `eth1`, while you ping, to sniff the traffic on each network. Check that you capture packets.

> **Differs from SEED:** SEED has you download the lab's files and start its containers; here the lab is already running. SEED's network figure is left out: the hosts and addresses are listed in the Lab environment step.
