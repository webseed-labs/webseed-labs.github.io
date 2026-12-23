You will create a VPN tunnel between a computer (the VPN client) and a gateway (the VPN server), so that the computer can securely reach a private network through the gateway. You need three machines: the VPN client (also Host U), the VPN server (the gateway), and a host in the private network (Host V). Here `client` is Host U, `server` is the VPN server, and `host-v` is Host V.

In practice the VPN client and server are connected through the Internet. For simplicity they are on the same network here, and that network, `10.9.0.0/24`, simulates the Internet. Host V is connected to the VPN server, which is also its gateway. Host V is not directly reachable from the Internet, or from Host U.

> **Note:** The three machines, their addresses and the two networks are ready, so there is nothing to set up. Use `ip address` to list a machine's interfaces (`eth0`, and `eth1` on `server`). In the `seed@VM` tab you can sniff the networks as bridges: `seednet` for `10.9.0.0/24` and `lan60` for `192.168.60.0/24` (for example, `sudo tcpdump -i lan60 -n`).

> **Differs from SEED:** SEED asks you to set up three virtual machines: a "NAT Network" adapter for the Internet, an "Internal Network" adapter for the private network, and manual IP settings for each.
