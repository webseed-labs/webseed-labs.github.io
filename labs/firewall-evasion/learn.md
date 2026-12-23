Many companies and schools use egress filtering: their firewalls stop users inside from reaching certain websites or services. Tunnelling, which hides the real purpose of network traffic, is a common way around such firewalls. Its two most common forms are virtual private networks (VPNs) and port forwarding.

In this lab you get past a router's firewall with both. You use SSH's static and dynamic port forwarding, write a SOCKS client, and build VPNs over SSH, into the internal network and out of it. Last, you compare a SOCKS proxy with a VPN.

### Firewalls: ingress and egress filtering

A firewall sits where networks meet and decides which packets may pass. Ingress filtering controls what comes in; egress filtering, what goes out.

A packet filter, such as Linux's `iptables`, decides from each packet's headers: the interface it arrived on, its addresses, protocol and ports. Rules are checked in order, and the first that accepts or drops the packet decides. A rule can block a website by its addresses, or let in only one service by its port.

A stateful firewall also tracks connections, so it can accept packets of a connection it has already allowed, such as the replies to one made from inside.

### Tunnels: one connection inside another

A tunnel carries traffic as the data of another connection. A program at one end wraps each packet, or stream of bytes, in the outer connection; one at the other end unwraps it and sends it on. This is encapsulation.

A firewall decides from the headers of the packets it sees. For a tunnel, those are the headers of the outer connection: its two ends, protocol and port. The packets inside travel as that connection's data.

If the tunnel is encrypted, as SSH is, the firewall cannot read what is inside. It still sees who talks to whom, when and how much. SSH announces itself in clear text as a connection starts, so a firewall that inspects data can recognise and block it.

![Your host sends a request straight to a blocked site, and the firewall drops it. The same request goes inside an encrypted tunnel to a relay outside, which sends it on.](figures/tunnel-evasion.svg "The direct request is dropped at the firewall. The same request, sent inside an encrypted tunnel to a relay outside, gets across and is passed on.")

### SSH port forwarding

SSH gives you an encrypted, authenticated login on another machine, over one TCP connection. That connection can carry other TCP connections too, as channels inside it.

With static (local) port forwarding, `ssh -L`, the SSH client listens on a port. Whatever arrives there goes through the SSH connection, and the server's side passes it on to one target host and port, fixed when you start the tunnel.

### Dynamic forwarding and SOCKS

A static tunnel serves one destination, so reaching many needs many tunnels. SOCKS version 5 is a common proxy protocol: it sets out how an application talks to a proxy.

With dynamic port forwarding, `ssh -D`, the SSH client listens as a SOCKS proxy and carries each connection through the tunnel, so one tunnel reaches any destination.

An application must speak SOCKS to use such a proxy: `curl` and browsers can, `telnet` cannot.

### VPNs over SSH

A VPN carries whole IP packets, not single connections. Many VPNs, SSH's among them, use a TUN interface: a virtual network interface with a program behind it instead of a cable. The kernel routes packets to it like any interface; the program encrypts them and sends them through the tunnel. At the other end, a program writes them into another TUN interface, and that machine routes them on.

OpenSSH makes such tunnels with `ssh -w`; SSH used this way is often called the poor man's VPN.

### Key terms

- **Ingress filtering**: firewall rules for traffic coming into a network.
- **Egress filtering**: firewall rules for traffic leaving a network.
- **Stateful firewall**: a firewall that tracks connections, and accepts packets of connections it has allowed.
- **Encapsulation**: carrying one protocol's traffic as the data of another.
- **SOCKS**: a common proxy protocol, spoken between an application and a proxy.
- **TUN interface**: a virtual network interface whose packets go to and from a program.

### Check yourself

```question
A firewall checks packets from outside in order: accept packets of established connections; accept TCP to port 443; drop other TCP. Can a user inside load a page from an outside web server? Can an outside machine reach an inside web server on port 80?
---
Yes: the replies come in as part of an established connection. No: the outside machine's request belongs to no established connection and is not for port 443, so the last rule drops it.
```

```question
From home, you can log in to your company's SSH server. You want one internal database, port 5432, and several internal websites. Which kind of SSH forwarding suits each?
---
Static forwarding (`ssh -L`) suits the database: one fixed host and port, given when the tunnel starts. Dynamic forwarding (`ssh -D`) suits the websites: one tunnel, acting as a SOCKS proxy, serves many destinations.
```

```question
In a hotel, a traveller sends all her laptop's traffic through a VPN to her company's network. What can the hotel's network still learn about it?
---
That her laptop talks to her company's VPN server, and when and how much. Not the sites she visits or what she sends: those are encrypted. The hotel can still block the connection.
```

Chapter 9 of the SEED book, *Internet Security: A Hands-on Approach* (3rd edition) by Wenliang Du, covers tunnelling and firewall evasion.
