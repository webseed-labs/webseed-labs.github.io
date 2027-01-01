So far your tunnel joins one computer to a private network. In this task it joins two private networks, as a company joins its offices' networks.

- Host A and Host B (`192.168.50.0/24`) are behind the VPN client, `crouter`, which has `10.9.0.12` on the "Internet" and `192.168.50.12` on its private network.
- Host 1 and Host 2 (`192.168.60.0/24`) are behind the VPN server, `router`, as before.

The VPN tunnel joins the two gateways, so the two private networks can reach each other through it. The machines of the second network are already running: `hosta` is `192.168.50.5`, `hostb` is `192.168.50.6`, and their default route is `crouter`.

> **Note:** Task 7 left `host1` with no default route. Before you start, put it back, in the `host1` tab: `ip route add default via 192.168.60.11`.

1. Stop the VPN client on `client`. Run your VPN client on `crouter` and your server on `router`. You can reuse the code you wrote earlier.

2. Work out the routing that sends packets between the two private networks into the tunnel, and set it up.
3. In the `hosta` tab, run `ping 192.168.60.5`. Check with `tcpdump` that the packets between the two private networks go through the VPN tunnel.

> **Questions:** Which routes did you add, and on which machines? Why does each one matter?

> **Differs from SEED:** SEED has you start `docker-compose2.yml` here. Both Compose files are already running together, since they share the VPN server. `crouter` is SEED's `VPN_Client` of `docker-compose2.yml` and `router` is its `Router`. SEED's network figure is left out: the hosts and addresses are listed in the Lab environment step.

> **Check:** The Check passes when `hosta` can `ping 192.168.60.5`, the route to `192.168.60.5` on `crouter` leaves through a TUN interface, and `host1` itself receives the request. While it runs, `router` and `crouter` drop packets they would forward directly between `10.9.0.0/24` and their private networks, so a plain route does not pass. Run your client and server first.
