A virtual private network (VPN) is a private network built on top of a public one, usually the Internet. In this lab you build the tunnelling half of a VPN from scratch: a TUN interface, a client and a server that carry IP packets inside UDP, and the routes that steer traffic into the tunnel. You then join two private networks with it, and try a TAP interface. The tunnel is not encrypted.

### What a VPN does

Computers in a VPN talk as if they were on one private network, even when their traffic crosses the Internet. Staff who travel use one to reach their company's network, and companies use them to join their offices' networks.

A VPN has two parts. The tunnel carries the private network's packets across the public one. The protection encrypts what the tunnel carries and makes each end prove who it is. This lab builds only the tunnel; SEED's VPN Lab adds the protection.

The kind you build runs over the transport layer: it sends each packet inside a UDP datagram, as OpenVPN usually does. Others, such as IPsec, work inside the IP layer.

### Virtual interfaces: TUN and TAP

A network interface usually has hardware behind it. A virtual interface has a program behind it instead.

On Linux, a program opens `/dev/net/tun` and asks the kernel, with an `ioctl()` call, to make an interface. To the kernel it is an interface like any other: it can have an address, be up or down, and appear in routes. Each packet the kernel sends out of it, the program gets with `read()`. Each packet the program passes to `write()`, the kernel receives as if it had arrived on that interface.

A TUN interface carries IP packets, at layer 3. A TAP interface carries Ethernet frames, at layer 2, each with its MAC header.

### Encapsulation: a packet inside a packet

A packet for a private network cannot cross the Internet as it is: routers on the Internet do not route private addresses such as `192.168.1.20`. So the tunnel program wraps it. It reads the whole packet from its TUN interface and sends it, as the data of a UDP datagram, to the program at the other end of the tunnel. This is IP tunnelling, a kind of encapsulation.

The outer IP header names the two ends of the tunnel, which the Internet can reach, and routers on the way read only that. The program at the far end takes the UDP data and has the original packet again.

Wrapping costs 28 bytes: 20 for the outer IPv4 header and 8 for the UDP header. Nothing here is encrypted, so anyone who captures the outer packet can read the inner one.

![On the client, a packet goes from an app to the TUN interface, the tunnel program and a UDP socket. On the VPN server, it goes from a UDP socket to the tunnel program, the TUN interface and a private host. Below: outer IP header, UDP header, inner IP packet.](figures/tun-tunnel.svg "The tunnel carries an IP packet inside a UDP packet, from one TUN interface to the other.")

### Routing into the tunnel

The kernel sends each packet where its routing table says. Each entry names a destination network, such as `172.16.8.0/24`, and an interface, and sometimes a gateway: the router to hand the packets to. The default route matches every destination. When several entries match, the most specific wins: the one with the longest prefix.

A route can name a TUN interface like any other.

At the far end, the program writes each packet into its own TUN interface. The kernel there now holds a packet for another host. It passes it on only if IP forwarding is on, which makes the machine a router.

### Key terms

- **VPN (virtual private network)**: a private network built on top of a public one, with tunnels joining its parts.
- **TUN interface**: a virtual interface that passes IP packets between the kernel and a program.
- **TAP interface**: a virtual interface that passes Ethernet frames between the kernel and a program.
- **Encapsulation**: carrying a packet as the data of another packet.
- **Routing table**: the kernel's list of destination networks, with the interface, and perhaps the gateway, for each.
- **IP forwarding**: passing on packets addressed to another host, as a router does.

### Check yourself

```question
Two offices join their networks with an unencrypted tunnel like this lab's. Someone on the Internet captures the tunnel's UDP datagrams. What can they learn?
---
Everything inside. Each inner packet, with its addresses, ports and contents, travels as plain UDP data. A real VPN encrypts its tunnel for this reason.
```

```question
You want to join two offices' LANs into one Ethernet network, with one subnet across both. Should the tunnel programs use TUN or TAP interfaces?
---
TAP. A TUN interface passes only IP packets, so each side stays its own IP network. A TAP interface passes whole Ethernet frames, so the tunnel can act like a cable between the two LANs, joined to each with a bridge.
```

```question
A Linux server is on two networks. A host on one sends it a packet for a host on the other. IP forwarding is off. What happens to the packet?
---
The server drops it. With forwarding off, a machine accepts only packets addressed to itself: it is a host, not a router.
```

Chapter 19 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the TUN/TAP interface and how VPNs work.
