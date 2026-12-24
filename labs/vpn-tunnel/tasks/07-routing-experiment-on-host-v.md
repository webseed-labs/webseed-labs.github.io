In a real VPN system, the traffic is encrypted (this part is not covered in this lab). That means the return traffic must come back from the same tunnel. How to get the return traffic from Host V to the VPN server is non-trivial. This setup simplifies the situation: Host V's routing table has a default setting, so packets going to any destination, except the `192.168.60.0/24` network, are automatically routed to the VPN server.

In the real world, Host V may be a few hops away from the VPN server, and the default routing entry may not guarantee to route the return packet back to the VPN server. Routing tables inside a private network have to be set up properly to ensure that packets going to the other end of the tunnel are routed to the VPN server. To simulate this scenario, remove the default entry from Host V, and add a more specific entry to the routing table, so the return packets can be routed back to the VPN server. You can use these commands to remove the default entry and add a new entry:

```console
// Delete the default entry
# ip route del default

// Add an entry
# ip route add <network prefix> via <router ip>
```

> **Note:** Run these commands in the `host1` tab. As in SEED, `<network prefix>` and `<router ip>` are for you to fill in.

> **Check:** The Check passes when `host1` has no default route and `client` can still `ping 192.168.60.5` through your tunnel: `host1` itself must receive the ping, and `client` must get the replies. As in Task 5, the route to `192.168.60.5` on `client` must leave through a TUN interface, and while the Check runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`. Run your client and server first.
