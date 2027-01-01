In this lab you forge an ICMP redirect: an error message that a router sends to the sender of a packet, to say that the packet should have gone to a different router. Your redirect makes the victim send its packets for `192.168.60.5` to a router you control. Then you use that router to change the victim's traffic, as a man in the middle. You write both programs with Scapy, a Python packet library.

### Routing tables and gateways

Every IP host has a routing table. Each entry names a network and how to reach it: directly, on a LAN the host is on, or via a gateway, a router one step closer. The host uses the most specific entry that matches a packet's destination.

Say a laptop at `172.16.4.20` has these routes:

```
172.16.4.0/24 dev eth0
10.20.0.0/16 via 172.16.4.2 dev eth0
default via 172.16.4.1 dev eth0
```

A packet for `172.16.4.9` goes straight to that host. One for `10.20.3.7` goes to the router at `172.16.4.2`, and anything else to `172.16.4.1`. The packet keeps the far host's address; the host just hands it to the router, the packet's first hop.

### ICMP

The Internet Control Message Protocol (ICMP) carries IP's error and control messages, inside IP packets. Each message has a type and a code that say what it means: `ping`, for example, uses echo requests and replies. A router that drops a packet because its time to live (TTL) has run out sends back "time exceeded". `traceroute` and `mtr` use these messages to list the routers on a path.

An ICMP error message quotes the packet that caused it: at least its IP header and the next eight bytes. The quote tells the receiver which of its packets the message is about.

### ICMP redirects

Say an office LAN has two routers: R1, the default gateway of every PC, and R2, a router to a test network. A PC sends a packet for a test server to R1. R1 sees that R2 is a better next hop for that destination. It forwards the packet to R2, and sends the PC a redirect that quotes the packet and names R2 as the new gateway for that destination.

The PC then sends its later packets for that server straight to R2. On Linux, the routing table does not change: the kernel keeps the new first hop in its routing cache, which wins over the table until the entry expires, after about five minutes. `ip route show cache` lists these entries.

A redirect is an ICMP message of type 5. Its code says which kind it is: code 1, a host redirect, names a better router for a single destination, which is the kind this lab uses.

### Forged redirects

ICMP has no authentication. Nothing in a redirect proves who sent it, and its source address is just a field the sender fills in. So any machine on the LAN can send a host a redirect. If the host believes it, it sends its packets for that destination to the first hop the redirect names, such as a machine the attacker controls.

That machine is now a man in the middle. If it passes the packets on to the real router, the victim's connections keep working, and it can read, change or drop them on the way.

Hosts check a redirect before they act on it, for example that it quotes a packet they really sent. How strictly depends on the operating system. None of these checks can prove who really sent the message.

![The victim V, the attacker M and the router R share a LAN, and R also links to D's network. At first V's route to D is via R. After M's forged redirect it is via M, and V's packets for D go through M to R.](figures/forged-redirect.svg "A forged redirect sends the victim's packets for D through the attacker.")

### Defences

- **Ignore redirects**: a host with only one router has little use for them. On Linux, the `accept_redirects` settings control this (Task 1 shows SEED's).
- **Filter them**: a firewall on the host can drop them.
- **Encryption**: with TLS or SSH, a man in the middle cannot read or change the data unnoticed, as long as the client checks the server's certificate or key.

### Key terms

- **Routing table**: a host's list of networks and how to reach each, directly or via a gateway.
- **Gateway**: the router a host sends packets to first for another network.
- **ICMP redirect**: a message from a router that tells a host to use another first hop for a destination.
- **Routing cache**: short-lived routes to single destinations, such as those from redirects, which win over the routing table.
- **Man in the middle (MITM)**: an attacker on the path between two hosts, who can read, change or drop their packets.

### Check yourself

```question
A server's routes are `10.1.1.0/24` on its LAN, `10.8.0.0/16 via 10.1.1.254` and `default via 10.1.1.1`. Which router gets its packets for `10.8.4.2`, and for `203.0.113.7`?
---
`10.1.1.254` gets those for `10.8.4.2`, because `10.8.0.0/16` is the most specific match. Those for `203.0.113.7` match only the default route, so they go to `10.1.1.1`.
```

```question
You run `traceroute`, and the third router on the path sends back "time exceeded". How does your machine know which probe it is about?
---
The message quotes the probe: its IP header and at least eight bytes after it. Those bytes hold the probe's ports, or its ICMP identifier and sequence number, which `traceroute` matches against the probes it sent.
```

```question
Sam's laptop accepts a forged redirect, so its packets for his bank's website pass through an attacker's machine. The site uses HTTPS, and the browser checks the certificate. What can the attacker still do?
---
See which server Sam talks to, when and how much, and delay or drop his packets. It cannot read the pages or change them unnoticed: TLS encrypts them and detects changes.
```
