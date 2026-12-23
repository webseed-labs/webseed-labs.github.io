The enabling technology for TLS/SSL VPNs is TUN/TAP, which is widely implemented in modern operating systems. TUN and TAP are virtual network kernel drivers; they implement network devices that are supported entirely in software. TAP (as in network tap) simulates an Ethernet device and operates with layer-2 packets such as Ethernet frames. TUN (as in network tunnel) simulates a network-layer device and operates with layer-3 packets such as IP packets. With TUN/TAP, you can create virtual network interfaces.

A user-space program is usually attached to the TUN/TAP virtual network interface. Packets that the operating system sends via the interface are delivered to the program. Packets that the program sends via the interface are injected into the operating system's network stack. To the operating system, it appears that the packets come from an external source through the virtual interface. The program can use the standard `read()` and `write()` system calls to receive packets from, or send packets to, the virtual interface.

The `vpnclient` and `vpnserver` programs are the two ends of a VPN tunnel. They communicate with each other using TCP or UDP, through sockets. In SEED's sample code the choice is UDP, for simplicity. Both programs connect to the hosting system through a TUN interface, through which they do two things: (1) get IP packets from the hosting system, so the packets can be sent through the tunnel, and (2) get IP packets from the tunnel, and forward them to the hosting system, which forwards the packets to their final destination. The following procedure creates a VPN tunnel with such a client and server.

**Step 1: Run the VPN server.** Run your VPN server program on `server`. After it runs, a virtual TUN interface appears in the system (see it with `ifconfig -a`; the name is `tun0` in most cases, but it can be `tunX`, where `X` is a number). The new interface is not yet configured, so give it an IP address. Use `192.168.53.1` for this interface. The first command starts the server and blocks, so run the second command in another window.

```
root@server:# ./vpnserver
Run the following command in another window:
root@server:# ifconfig tun0 192.168.53.1/24 up
```

Unless it is specifically configured, a computer acts only as a host, not as a gateway. The VPN server needs to forward packets between the private network and the tunnel, so it needs to function as a gateway, with IP forwarding enabled:

```
root@server:# sysctl net.ipv4.ip_forward=1
```

**Step 2: Run the VPN client.** Run your VPN client program on `client`. The client connects to the VPN server, whose address your program needs (you type it on the command line, or it is in the program: change it as needed). This command blocks as well, so configure the `tun0` interface that the client creates from another window. Assign `192.168.53.5` to it.

```
root@client:# ./vpnclient
Run the following command in a different window:
root@client:# ifconfig tun0 192.168.53.5/24 up
```

**Step 3: Set up routing on the client and the server.** After the two steps above, the tunnel is established. Before you can use it, you need to set up routing paths on both machines to direct the intended traffic through the tunnel. On the client, direct all packets for the private network (`192.168.60.0/24`) to the `tun0` interface, from where they are forwarded through the VPN tunnel. Without this, you cannot reach the private network at all. Use the `route` command to add a routing entry. The following example routes the `10.20.30.0/24`-bound packets to the interface `eth0`:

```
$ sudo route add -net 10.20.30.0/24 eth0
```

On both the client and the server, you also need a routing entry that directs all traffic for the `192.168.53.0/24` network to the `tun0` interface. This entry is usually added automatically when you assign `192.168.53.X` to `tun0`. If for some reason it is not, add it with `route`.

**Step 4: Set up routing on Host V.** When Host V replies to a packet sent from Host U, it needs to route the packets to the VPN server, from where they can be fed into the tunnel towards the other end. You need to find out what entry to add, and then use the `route` command to add it. Hint (SEED's): when Host V receives a packet from Host U (through the tunnel), you need to know the source IP of the packet. In the reply, that source becomes the destination IP, which the routing table uses. So you need to work out the source IP of the packets from U to V, and set the routing correctly.

**Step 5: Test the VPN tunnel.** After everything is set up, access Host V from Host U through the tunnel. Run these tests with `ping` and `telnet`, and report your results. Use `tcpdump` to capture the network traffic on all the interfaces on the client, and point out which packets are part of the tunnel traffic and which are not.

```
root@client:# ping 192.168.60.5
root@client:# telnet 192.168.60.5
```

**Step 6: Tunnel-breaking test.** On Host U, `telnet` to Host V. While keeping the `telnet` connection alive, break the VPN tunnel. Then type something in the `telnet` window, and report what you observe. Then reconnect the VPN tunnel. What happens to the `telnet` connection? Is it broken, or resumed? Describe and explain your observations.

> **Note:** Write your own `vpnclient` and `vpnserver`, as `vpnclient.c` and `vpnserver.c` or in any form you like, and run them as root in the `client` and `server` tabs. `ifconfig` and `route` are installed. IP forwarding is already enabled on `server`. Host V is `host-v`, at `192.168.60.5`, and the login for `telnet` is `seed`, password `dees`. Capture the traffic with `tcpdump`.

> **Differs from SEED:** SEED's `vpnclient` and `vpnserver` samples are not in its repository (see the Lab environment step), so they are not here. SEED's commands use `192.168.60.101` for Host V; here it is `192.168.60.5`. SEED suggests Wireshark; here you use `tcpdump`.

> **Check:** Check 02 passes when `client` can `ping 192.168.60.5`, the route to `192.168.60.5` on `client` leaves through a TUN interface, and `host-v` itself receives the request. Start your client and server first. While the Check runs, `server` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass. The tunnel may be UDP or TCP, encrypted or not: Task 3 is where the encryption is tested. Leave your client and server running, and do not run your own `ping` until the Check finishes.
