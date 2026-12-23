After `tun_server.py` gets a packet from the tunnel, it needs to feed the packet to the kernel, so the kernel can route the packet towards its final destination. This is done through a TUN interface, as in Task 2. Modify `tun_server.py` so it does the following:

- Create a TUN interface and configure it.
- Get the data from the socket interface; treat the received data as an IP packet.
- Write the packet to the TUN interface.

Before running the modified `./tun_server.py`, IP forwarding needs to be enabled. Unless specifically configured, a computer acts only as a host, not as a gateway. The VPN server needs to forward packets between the private network and the tunnel, so it needs to function as a gateway. IP forwarding is already enabled on `router`.

**Testing.** If everything is set up properly, you can `ping` Host V from Host U. The ICMP echo request packets should eventually arrive at Host V through the tunnel. Show your proof. Although Host V responds to the ICMP packets, the reply does not get back to Host U yet, because not everything is set up. So for this task it is enough to show (with `tcpdump`) that the ICMP packets have arrived at Host V.

> **Note:** Watch for the packets with `tcpdump` in the `host1` tab.

> **Differs from SEED:** SEED enables forwarding with a Compose `sysctls` entry; here the lab's setup does it. SEED suggests Wireshark or `tcpdump`; here you use `tcpdump`.

> **Check:** The Check passes when the route to `192.168.60.5` on `client` leaves through a TUN interface and `host1` itself receives a ping from `client`. As in SEED, the replies do not need to come back yet: that is Task 5. Run your client and server first. While the Check runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass.
