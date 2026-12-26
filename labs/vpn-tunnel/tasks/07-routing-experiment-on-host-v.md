In a real VPN system the traffic is encrypted (this lab does not cover that part), so the return traffic must come back through the same tunnel. Getting it from Host V to the VPN server is not trivial. This lab makes it simple: Host V's default route sends packets for any destination outside `192.168.60.0/24` to the VPN server.

In the real world, Host V may be a few hops away from the VPN server, and its default route may not take the return packets back to the VPN server. The routing tables inside the private network must be set up so that packets for the other end of the tunnel go to the VPN server (see [Routing into the tunnel](#concepts-routing-into-the-tunnel)).

To simulate this, remove the default entry from Host V, and add a more specific entry, so that the return packets still reach the VPN server. These commands remove the default entry and add a new one:

```console
// Delete the default entry
# ip route del default

// Add an entry
# ip route add <network prefix> via <router ip>
```

> **Note:** Run these commands in the `host1` tab. As in SEED, `<network prefix>` and `<router ip>` are for you to fill in.

Then run your client and server, and check that `ping 192.168.60.5` from Host U, through your tunnel, still gets its replies.

> **Questions:** Which network prefix did you choose, and why does it cover the replies to Host U?

> **Check:** The Check passes when `host1` has no default route and `client` can still `ping 192.168.60.5` through your tunnel: `host1` itself must receive the ping, and `client` must get the replies. As in Task 5, the route to `192.168.60.5` on `client` must leave through a TUN interface, and while the Check runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`. Run your client and server first.
