In this lab you learn how packet sniffing and spoofing work, and how to use the tools for them. Sniffing is reading the packets that cross a network. Spoofing is sending packets whose headers you wrote, such as one with another machine's address as its source. In the first set of tasks you use Scapy, a Python library for making and capturing packets. In the second you write C programs that sniff with libpcap and spoof with raw sockets.

### Frames, packets and headers

Data crosses a LAN in Ethernet frames. A frame carries an IP packet, which carries an ICMP message, a UDP datagram or a TCP segment. Each layer puts its header in front. The Ethernet header holds MAC addresses. The IP header holds the source and destination IP addresses, the total length, a checksum, the protocol inside, and a time to live (TTL) that each router lowers by one. TCP and UDP headers hold port numbers. A field of more than one byte goes most significant byte first, in network byte order.

A sniffer gets whole frames and reads the headers layer by layer. Ping sends an ICMP echo request; the target answers with an echo reply.

### Sniffing and promiscuous mode

A network card normally keeps only the frames sent to its own MAC address, to the broadcast address, or to multicast groups it has joined. In promiscuous mode it passes up every frame that reaches it. The kernel gives a sniffer a copy of each frame and still handles the frame as usual. Sniffing sends nothing onto the network, so there is no traffic to notice.

A hub repeats every frame out of every port. A switch learns which port leads to each MAC address and sends each frame only out of that port, so a card on a switch sees little but its own traffic and broadcasts.

### Capture filters

A sniffer usually wants only a few of a network's packets. A capture filter picks them: `udp port 53`, for example, matches DNS over UDP. Its words name a host, a network or a port, with an optional direction and protocol, and `and`, `or` and `not` combine them.

The expression is compiled into a program for the Berkeley Packet Filter (BPF), a small virtual machine in the kernel. The kernel runs it on each packet and copies only the matches to the sniffer. tcpdump, Scapy and libpcap all use this filter language.

### Spoofing with raw sockets

Through an ordinary TCP or UDP socket, a program chooses the data and where it goes. The kernel writes the headers, with the machine's own address as the source. A raw socket lets the program write the headers itself, down to the IP header. It builds the packet in a buffer, field by field, and hands it to the kernel to send, with any address it likes as the source.

IP has no way to check that field. Routers normally forward by destination alone, and a receiver cannot tell a forged source from a real one. Replies go to the claimed source.

### Sniff, then spoof

Together, the two let a program answer requests meant for someone else. It sniffs a request, builds a reply that seems to come from the machine the request was for, and sends it.

![Your program sits above the kernel and the network card. A copy of each frame from the LAN passes a BPF filter up to the sniffer, and the spoofer's packet goes out through a raw socket.](figures/sniff-spoof.svg "A sniffer gets a copy of each frame that passes its filter; a raw socket sends packets whose headers the program wrote.")

The main defence is encryption. TLS and SSH hide data from sniffers and let each end detect data forged or changed on the way. Switches make sniffing harder, not impossible.

### Key terms

- **Promiscuous mode**: a network card's mode for passing up every frame that reaches it, not only those addressed to it.
- **Capture filter**: an expression that picks which packets a sniffer receives.
- **BPF (Berkeley Packet Filter)**: the kernel's virtual machine that runs a compiled capture filter on each packet.
- **Packet spoofing**: sending a packet whose header fields, such as the source address, are forged.
- **Raw socket**: a socket through which a program sends packets whose headers it wrote itself.
- **Network byte order**: the order of a field's bytes on the network, most significant byte first (big-endian).

### Check yourself

```question
Mei plugs her laptop into an office switch and runs a sniffer in promiscuous mode. Will she see a colleague's downloads from the office file server?
---
Mostly not. The switch sends the colleague's and the server's frames only out of their own ports. Mei sees her own traffic, broadcasts, and frames the switch floods to every port while it is still learning addresses.
```

```question
An attacker sends a web server a TCP connection request whose source address is a printer's. Where does the server send its answer, and what does the attacker see of it?
---
To the printer: replies go to the source address a packet shows. Unless the attacker can sniff the printer's traffic, they never see the answer. Spoofing from off the path is blind.
```

```question
An attacker sniffs a café's network. Raj logs in to one site over plain HTTP, then to his bank over HTTPS. What can the attacker learn each time?
---
Over plain HTTP, his password and the pages cross the network unencrypted, and the attacker can read them. Over HTTPS, TLS encrypts them: the attacker sees which server he talks to, when and how much, but not what they say.
```

Chapter 15 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers sniffing and spoofing in detail.
