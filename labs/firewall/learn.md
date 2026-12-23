In this lab you set up a firewall for a small network, with `iptables` on a Linux router. You first build a stateless packet filter, then a stateful one. Then you try two other things `iptables` can do: limit traffic, and share load between three servers.

### Firewalls and packet filters

A firewall sits between networks and lets through only the traffic its policy allows. A typical policy protects an inside network: outside machines may reach a few chosen services, and inside machines may reach the outside.

The simplest kind is a packet filter. It decides whether to pass or drop each packet by looking at its headers: the addresses, the protocol (TCP, UDP or ICMP), the ports, TCP flags such as SYN, the ICMP message type, and the interface the packet came in on or goes out of.

### Netfilter hooks

Inside the Linux kernel, Netfilter puts hooks on the path that packets take. Code at a hook sees each packet that passes, and can let it go on, drop it or change it. A Linux firewall is code at these hooks.

IPv4 has five hooks, and `iptables` names its chains after them. A packet coming in first meets PREROUTING. Then the routing decision looks at its destination address. A packet for this machine meets INPUT, and goes to a local process, such as a server. A packet for another machine meets FORWARD, if this machine forwards packets, as a router does. Packets that local processes send meet OUTPUT. Every packet going out meets POSTROUTING last.

![Incoming packets meet PREROUTING and the routing decision, then INPUT on the way to a local process, or FORWARD on the way to another machine. Packets from local processes meet OUTPUT. All outgoing packets meet POSTROUTING.](figures/netfilter-hooks.svg "The five Netfilter hooks, and the routing decision between them.")

### Tables, chains and rules

`iptables` groups rules into tables by purpose: `filter` to accept or drop packets, `nat` to change their addresses, and `mangle` for other changes. Each table has chains, and each built-in chain runs at one hook.

A chain is a list of rules, checked in order. A rule has a match, such as "TCP to port 22", and a target, which says what to do with a packet that matches: ACCEPT lets it go on, and DROP discards it without a reply. A packet that does not match a rule goes on to the next one. A packet that reaches the end of a built-in chain gets the chain's policy, ACCEPT or DROP.

A policy of DROP makes a chain default-deny: only what a rule accepts gets through. Firewalls are usually built this way, so that a forgotten case is blocked, not allowed.

### Stateless and stateful filtering

A stateless filter judges each packet on its own. But packets belong together: a TCP connection has packets in both directions, and an ICMP echo reply answers an echo request.

A stateful filter keeps track. In Linux, connection tracking (conntrack) keeps a table of the connections passing through, each identified by its protocol, its addresses and, where the protocol has them, its ports. It gives every packet a state:

- **NEW**: the packet starts a connection, or belongs to one that has not yet seen packets in both directions.
- **ESTABLISHED**: it belongs to a connection that has seen packets in both directions.
- **RELATED**: it starts a new connection linked to an existing one, or is an ICMP error about one.

### Changing packets with NAT

Destination NAT (DNAT) rewrites a packet's destination address, and can change its port. DNAT for incoming packets happens in the `nat` table's PREROUTING chain, so the routing decision sees the new address. The `nat` table sees only the first packet of each connection: connection tracking applies the same translation to the rest of it, and reverses it on the replies.

### Key terms

- **Packet filter**: a firewall that passes or drops each packet according to its headers.
- **Netfilter hook**: a point on the kernel's packet path where code sees each packet.
- **Chain**: an ordered list of rules that runs at one hook.
- **Target**: what a rule does with a matching packet, such as ACCEPT, DROP or DNAT.
- **Policy**: what a built-in chain does with a packet that no rule decided.
- **Connection tracking**: the kernel's table of connections, which lets rules match a packet's state.

### Check yourself

```question
A Linux laptop is a Wi-Fi hotspot for a phone, forwarding its packets, and runs a web server. Which hooks does the phone's request to a website meet, and its request to the laptop's server?
---
The request to the website passes through the laptop: PREROUTING, FORWARD, POSTROUTING. The request to the laptop's server is for the laptop itself: PREROUTING, then INPUT.
```

```question
A server's INPUT chain has policy ACCEPT and two rules, in this order: drop TCP to port 22; accept TCP from `203.0.113.9`. What happens when `203.0.113.9` connects to port 22? And if you swap the rules?
---
Its packets are dropped: the drop rule matches first. Swapped, the accept rule matches first, so `203.0.113.9` gets in; other hosts are still dropped at port 22.
```

```question
A laptop opens a TCP connection to a web server. Which state does its SYN packet have, and the server's SYN-ACK reply? If a router on the path sent back an ICMP error about the SYN instead, which state would the error have?
---
The SYN is NEW: its connection has not yet seen packets both ways. The SYN-ACK is ESTABLISHED. The ICMP error is RELATED: it is an error about an existing connection.
```

Chapter 17 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers firewalls in detail.
