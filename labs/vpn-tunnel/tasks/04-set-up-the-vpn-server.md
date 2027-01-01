Packets now reach `tun_server.py` through the tunnel, but they stop there. In this task the server hands each one to its kernel, which routes it on towards its final destination. As in Task 2, a TUN interface does that. Change `tun_server.py` so that it does the following:

- Create a TUN interface and configure it. Give it an address of its own in the same network, such as `192.168.53.1/24`. With the client's address, the server's kernel would drop the client's packets.

- Get the data from the socket interface, and treat the received data as an IP packet.
- Write the packet to the TUN interface.

The kernel passes such a packet on only if IP forwarding is on. A computer acts only as a host, not as a gateway, unless you configure it to be one. The VPN server forwards packets between the private network and the tunnel, so it must be a gateway. IP forwarding is already on in `router`.

Test your server:

1. Watch for packets in the `host1` tab, with `tcpdump -i eth0 -n`.
2. Run your client and the new `./tun_server.py`.
3. `ping` Host V, `192.168.60.5`, from Host U. The ICMP echo requests should arrive at Host V through the tunnel.

Host V answers the pings, but the replies do not get back to Host U yet, because not everything is set up. For this task it is enough that the ICMP packets arrive at Host V.

> **Questions:** Follow one of Host V's replies. Where does it go, and where is it lost?

> **Differs from SEED:** SEED enables forwarding with a Compose `sysctls` entry; here the lab's setup does it. SEED suggests Wireshark or `tcpdump`; here you use `tcpdump`.

> **Check:** The Check passes when the route to `192.168.60.5` on `client` leaves through a TUN interface and `host1` itself receives a ping from `client`. As in SEED, the replies do not need to come back yet: that is Task 5. Run your client and server first. While the Check runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass.
