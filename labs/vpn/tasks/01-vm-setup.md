In this lab you build a VPN tunnel between a computer (the VPN client) and a gateway (the VPN server), so that the computer can reach a private network through the gateway securely. In this task you meet the three machines it needs, and see why the client needs a VPN at all.

- `client` is the VPN client, also called Host U.
- `server` is the VPN server: the gateway of the private network.
- `host-v` is Host V, a host in the private network.

In practice the VPN client and server meet across the Internet. Here they share one network, `10.9.0.0/24`, which plays the Internet. Host V is connected to the VPN server, which is also its gateway. Neither the Internet nor Host U can reach Host V directly.

The machines, their addresses and the two networks are ready, so there is nothing to set up. Test them:

1. In the `client` tab, run `ping -c 3 10.9.0.11`. Host U should reach the VPN server.
2. Run `ping -c 3 192.168.60.5`. Host U should not reach Host V.
3. Run `ip address` on a machine to list its interfaces: `eth0`, and `eth1` on `server`.

> **Note:** In the `seed@VM` tab you can sniff the networks as bridges: `seednet` for `10.9.0.0/24` and `lan60` for `192.168.60.0/24` (for example, `sudo tcpdump -i lan60 -n`).

> **Differs from SEED:** SEED asks you to set up three virtual machines: a "NAT Network" adapter for the Internet, an "Internal Network" adapter for the private network, and manual IP settings for each.
