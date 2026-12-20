In this task you set up a VPN between two private networks. The setup is as follows: Host A and Host B (`192.168.50.0/24`) are behind the VPN client `crouter`, which has `10.9.0.12` on the "Internet" and `192.168.50.12` on its private network. Host 1 and Host 2 (`192.168.60.0/24`) are behind the VPN server `router`, as before. The VPN tunnel joins the two gateways, so the two private networks can reach each other through it.

The machines of the second network are already running: `hosta` is `192.168.50.5`, `hostb` is `192.168.50.6`, and their default route is `crouter`.

You can reuse the code you developed earlier, but you need to think about how to set up the correct routing, so packets between these two private networks get routed into the VPN tunnel. In your report, describe and explain what you did. You need to provide proof to show that the packets between the two private networks do go through a VPN tunnel.

> **Differs from SEED:** SEED has you start `docker-compose2.yml` here. Both Compose files are already running together, since they share the VPN server. `crouter` is SEED's `VPN_Client` of `docker-compose2.yml` and `router` is its `Router`. SEED's network figure is left out: the hosts and addresses are listed in the lab introduction.
>
> **Check:** Task 8's Check passes when `hosta` can `ping 192.168.60.5`, the route to `192.168.60.5` on `crouter` leaves through a TUN interface, and `host1` itself receives the request. While it runs, `router` and `crouter` drop packets they would forward directly between `10.9.0.0/24` and their private networks, so a plain route does not pass. Run your client and server first.
