In this lab you attack the Address Resolution Protocol (ARP). You fool two victims into keeping a forged IP-to-MAC mapping, and then sit between them as a man in the middle. You use Scapy, a Python library for making and capturing packets, in every task.

### IP addresses and MAC addresses

A network interface has two addresses. Its IP address, such as `192.168.1.20`, is what IP uses to carry a packet across networks. Its MAC address, such as `3c:22:fb:10:9a:01`, is six bytes that name the interface on its local network, or LAN.

On a LAN, frames are delivered by MAC address. A switch learns which port leads to each MAC address and sends frames for it out of that port only, so a host does not normally see frames between two others. A frame for the broadcast address, `ff:ff:ff:ff:ff:ff`, goes to every host on the LAN.

So to send a packet, a host needs the receiver's MAC address if it is on the same LAN, and its router's if not.

### ARP

ARP finds the MAC address that goes with an IPv4 address on the same LAN. Say a laptop at `192.168.1.20` wants to send to `192.168.1.1`. It broadcasts an ARP request: "Who has 192.168.1.1? Tell 192.168.1.20." The request carries the laptop's own IP and MAC addresses. The host with that IP address answers with an ARP reply: "192.168.1.1 is at" its MAC address.

The laptop keeps the answer in its ARP cache, so it need not ask before every packet. Old entries are checked again or dropped.

### Why ARP trusts anyone

ARP has no authentication. Nothing in a message proves who sent it, so any host on the LAN can claim that any IP address is at any MAC address.

A host learns mappings from the ARP messages it receives. It may learn from a reply, from the sender's addresses in a request, or from a gratuitous ARP, which a host broadcasts, unasked, about its own address. Which messages a host accepts, and whether they can add an entry or only update one, depends on its operating system and settings. Task 1 has you find out for this lab's Linux hosts.

ARP cache poisoning is forging ARP messages so that a victim maps an IP address to the wrong MAC address, usually the attacker's. ARP messages stay on their own LAN, so the attacker must be on the victim's.

### Man in the middle

Poisoning one cache redirects one direction of a conversation. To see both, an attacker poisons both hosts' caches.

A man in the middle usually forwards each packet to its real destination, as a router does, so the two hosts keep talking. On the way, it can read the packets, and change or drop them.

Forged entries do not last: genuine ARP messages can put the true mappings back. So an attacker keeps sending forged ones.

![Hosts A and B and the attacker M share a switch. At first, A's cache maps B's IP to B's MAC. After M's forged ARP message, it maps B's IP to M's MAC, and A's packets for B go through M.](figures/arp-mitm.svg "A forged ARP message puts the attacker between A and B.")

### Defences

- **Static entries**: entries set by hand, which ARP messages do not change. They suit a few key hosts, such as a router, but are hard to maintain.
- **Switch checks**: some managed switches drop ARP messages that do not match a table of IP-to-MAC bindings, often learned from DHCP. Cisco calls this Dynamic ARP Inspection.
- **Detection**: tools such as `arpwatch` report when a mapping changes.
- **Encryption**: TLS and SSH encrypt data and detect changes to it, so a man in the middle cannot read or change it unnoticed, as long as the client checks the server's certificate or key.

### Key terms

- **ARP cache**: a host's table of IP-to-MAC mappings.
- **Gratuitous ARP**: an ARP message a host broadcasts, unasked, about its own address.
- **ARP cache poisoning**: forging ARP messages to put a wrong mapping in a victim's cache.
- **Man in the middle (MITM)**: an attacker on the path between two hosts, who can read, change or drop their packets.
- **IP forwarding**: passing on packets addressed to another host, as a router does.

### Check yourself

```question
A laptop wants to print on a printer on its LAN, at `192.168.5.50`, and has no ARP entry for it. What crosses the LAN first, and who receives it?
---
An ARP request asking who has `192.168.5.50`, sent to the broadcast address, so every host on the LAN receives it. Only the printer answers, and only to the laptop.
```

```question
A desktop in an office opens a website on the Internet. Which forged mapping would let an attacker on the office LAN receive the desktop's packets for that site?
---
The router's IP address mapped to the attacker's MAC address. The website is on another network, so the desktop sends those packets to its router.
```

```question
Priya reads email over TLS, and her mail app checks the server's certificate. An attacker on her LAN gets in the middle of her traffic. What can they still do?
---
See which servers she talks to, when and how much, and delay or drop her packets. They cannot read her email or change it unnoticed: TLS encrypts it and detects changes.
```
