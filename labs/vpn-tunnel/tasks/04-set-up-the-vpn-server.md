After `tun_server.py` gets a packet from the tunnel, it needs to feed the packet to the kernel, so the kernel can route the packet towards its final destination. This is done through a TUN interface, as in Task 2. Modify `tun_server.py` so it does the following:

- Create a TUN interface and configure it.
- Get the data from the socket interface; treat the received data as an IP packet.
- Write the packet to the TUN interface.

Before running the modified `tun_server.py`, IP forwarding needs to be enabled. Unless specifically configured, a computer acts only as a host, not as a gateway. The VPN server needs to forward packets between the private network and the tunnel, so it needs to function as a gateway. IP forwarding is already enabled on `router`.

**Testing.** If everything is set up properly, you can `ping` Host V from Host U. The ICMP echo request packets should eventually arrive at Host V through the tunnel. Show your proof. Although Host V responds to the ICMP packets, the reply does not get back to Host U yet, because not everything is set up. So for this task it is enough to show (with `tcpdump`) that the ICMP packets have arrived at Host V.

> **Differs from SEED:** SEED enables forwarding with a Compose `sysctls` entry; here the lab's setup does it. Use `tcpdump` on `host1` where SEED suggests Wireshark.
>
> **Check:** The Check follows Task 5, when the replies come back. It passes when `client` can `ping 192.168.60.5`, the route to `192.168.60.5` on `client` leaves through a TUN interface, and `host1` itself receives the request. Run your client and server first. While the Check runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass. It needs the whole tunnel, so it is the same test as Task 5's ping.
