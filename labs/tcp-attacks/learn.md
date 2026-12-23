In this lab you attack TCP. You flood a server with SYN packets, break and hijack telnet connections, and turn a hijacked session into a reverse shell. These attacks work because TCP trusts the packets it receives: nothing in a packet proves who sent it. They show why security must be designed in from the start, not added later.

### TCP connections

TCP gives two programs a reliable stream of bytes over IP, which can lose or reorder packets. A connection is named by the two IP addresses and the two port numbers. A server listens on a known port, such as 443 for HTTPS; the client picks any free one.

TCP numbers every byte it sends, each side from its own initial sequence number (ISN), chosen to be hard to guess. A segment carries a sequence number, that of its first byte, and an acknowledgement number, the next byte its sender expects.

A connection opens with a three-way handshake. The client sends a SYN with its ISN. The server answers with a SYN-ACK: its own ISN, and an acknowledgement of the client's ISN plus one, since a SYN uses up one number. The client's ACK acknowledges the server's ISN plus one.

### SYN flooding and SYN cookies

Until the final ACK, a connection is half-open: on the server it is in state SYN-RECEIVED (`SYN_RECV` in `netstat`). The server keeps each one in a queue of limited size, to check the ACK when it comes. An entry leaves when the ACK arrives, or when the server gives up after resending its SYN-ACK several times.

A SYN flood sends SYNs and never completes the handshake. The attacker forges a different source address in each, so the SYN-ACKs go elsewhere and no ACK comes back. When the queue is full, the server drops new SYNs, and real clients cannot connect.

SYN cookies let the server store nothing. It builds its ISN from a secret-keyed hash of the connection's addresses, ports and the time. A real client's ACK brings that number back, plus one, so the server can check it and only then create the connection. By default, Linux uses them only when a queue is full; this lab's kernel is built without them.

![An attacker's forged SYNs fill every slot of a server's half-open queue. Its SYN-ACKs go to the forged sources, which never reply, and a real client's SYN is dropped.](figures/syn-queue.svg "Forged SYNs fill the server's queue of half-open connections, and a real client finds no room.")

### Resets

A segment with the RST (reset) flag ends a connection at once, without the usual closing exchange. Hosts send one when something is wrong, such as a segment for no known connection.

TCP checks only that a segment fits the connection: the addresses, the ports, and a sequence number the receiver will accept. So anyone who knows these values can forge a reset. An attacker who sees the traffic, on the same LAN or on the path, reads them from the packets; one who cannot must guess them. TLS and SSH do not stop this: they protect the bytes inside the connection, but a reset acts on TCP itself.

### Session hijacking and reverse shells

Forged data works the same way. A segment with the right addresses, ports, and sequence and acknowledgement numbers is taken as the next bytes from the other side, and the receiving program cannot tell them from the real sender's. Telnet sends plain text, and after login the server takes every byte of the connection as the user's. TLS and SSH do stop this: they check every record with a secret key the attacker lacks, and reject injected bytes.

One injected command is rarely enough. A reverse shell gives an attacker many: a shell on the victim whose input and output go over a connection it opens to the attacker, where a program such as netcat listens. It is "reverse" because the victim connects out, which firewalls often allow when they block connections coming in.

### Key terms

- **Three-way handshake**: the SYN, SYN-ACK and ACK that open a TCP connection.
- **Half-open connection**: a connection that has had a SYN and a SYN-ACK, but no final ACK yet.
- **SYN cookie**: a server's ISN that encodes a half-open connection, so the server need not store it.
- **RST**: a TCP segment that ends a connection at once.
- **Session hijacking**: injecting forged data into a connection between two other hosts.
- **Reverse shell**: a shell whose input and output go over a connection from the victim to the attacker.

### Check yourself

```question
A mail server's SYN-ACK carries sequence number 9000. It then sends segments of 100 and 400 bytes. What sequence number does the second carry, and what does the client acknowledge after it?
---
9101: the SYN used up 9000, and the first segment held bytes 9001 to 9100. The client acknowledges 9501, the next byte it expects.
```

```question
A server under a SYN flood uses SYN cookies, so it stored nothing for any SYN. When a real client's ACK arrives, how does the server know it is genuine?
---
It recomputes the keyed hash for the ACK's addresses and ports and a recent time, and compares it with the acknowledgement number minus one. Only a host that received the SYN-ACK knows that number.
```

```question
Ana's banking app talks to its server over TLS. An attacker on her café's Wi-Fi can see her packets. Can they end her connection? Can they add a payment to it?
---
Yes: a forged reset with the right addresses, ports and sequence number acts on TCP, below TLS. No: TLS checks every record with a key the attacker lacks, so the app rejects injected bytes.
```

Chapter 16 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers these attacks in detail.
