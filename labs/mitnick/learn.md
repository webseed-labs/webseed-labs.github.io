Kevin Mitnick was one of the best-known hackers in the USA. In 1994 he broke into Tsutomu Shimomura's computers through weaknesses in TCP and a trusted relationship between two of Shimomura's machines. The Mitnick attack is a special type of TCP session hijacking: instead of taking over a connection that two hosts already have, the attacker creates one on their behalf.

In this lab you recreate it. You forge a TCP connection between X-Terminal and a server it trusts, and run `rsh` (remote shell) commands on X-Terminal through it.

### TCP connections and sequence numbers

TCP numbers every byte it sends. Each side counts from its own initial sequence number (ISN). A segment carries a sequence number, that of its first byte, and an acknowledgment number, the next byte the sender expects from the other side.

A connection opens with a three-way handshake. Say a laptop connects to a mail server:

1. The laptop sends a SYN with its ISN, say 1000.
2. The server answers with a SYN+ACK: its own ISN, say 6000, and acknowledgment 1001. A SYN uses up one sequence number.
3. The laptop sends an ACK that acknowledges 6001.

The server opens the connection only when that ACK acknowledges its ISN plus one. After that, each side accepts data only if its sequence numbers fit what it expects.

### Spoofing a connection blind

The sender of an IP packet writes its source address, and most routers do not check it. So anyone can send packets that claim to come from another host: IP spoofing.

Replies, though, go to the address's real owner. Say an attacker sends a server a SYN with a trusted host's address. The server's SYN+ACK goes to the trusted host, and two things stop the attacker:

- The trusted host never asked for this connection, so it answers with a reset (RST), and the server drops it.
- The attacker never sees the SYN+ACK, so does not know the server's ISN, which their ACK must acknowledge.

An attacker on the same LAN may sniff the reply; one elsewhere must predict the ISN.

![An attacker sends a target a SYN, sequence number x, with a silenced trusted host's address. The target's SYN+ACK, sequence number y, goes to the trusted host, so the attacker never sees y, yet its ACK must acknowledge y+1.](figures/blind-handshake.svg "The reply goes to the forged address, so a blind spoofer must predict y.")

### Predictable sequence numbers

Many systems of the 1980s took each new ISN from a counter that rose by fixed steps, over time and with each new connection. An attacker could open a few connections, note the ISNs, and work out the next one. Robert T. Morris described this attack in 1985.

Modern systems make ISNs unpredictable. RFC 6528's method adds a clock to a secret-keyed hash of the connection's addresses and ports, so the ISNs of your own connections tell you nothing about anyone else's. That is why Task 2 lets you sniff them instead.

### Trust by address: rsh and .rhosts

The Berkeley r-commands, `rsh` and `rlogin`, let a user on one host use an account on another without a password, if the second host trusts the first. The `rsh` server checks `/etc/hosts.equiv`, then `.rhosts` in the account's home folder. Each line names a trusted host, and may name a user.

The client says which user is asking. The server cannot check that; it believes the client because the connection comes from a trusted address. So the proof rests on a TCP connection's source address.

`ssh`, which replaced the r-commands, checks keys or passwords over an encrypted connection, so an address alone proves nothing.

### The attack in 1994

X-Terminal trusted one of Shimomura's servers, which could run `rsh` commands on it without a password. Mitnick silenced the trusted server, opened a forged connection from it to X-Terminal, and ran a command through it. He never saw X-Terminal's replies.

### Key terms

- **Initial sequence number (ISN)**: the number one side of a TCP connection starts counting from, sent in its SYN.
- **Three-way handshake**: the SYN, SYN+ACK and ACK that open a TCP connection.
- **IP spoofing**: sending packets with a forged source address.
- **Blind spoofing**: spoofing when the replies go to the address's real owner, out of the attacker's sight.
- **`.rhosts`**: a file in a user's home folder listing the hosts, and users, that may use the account through `rsh` without a password.

### Check yourself

```question
A browser's ISN was 2000. After the handshake it sends 300 bytes in one segment. What sequence number does the segment carry, and what does the server acknowledge?
---
2001, because the SYN used up 2000. The server acknowledges 2301, the next byte it expects.
```

```question
An old server adds 64,000 to its ISN for each new connection, and nothing else changes it. You connect and see ISN 128,000. One other client connects, then you send a spoofed SYN. What ISN does the server's reply carry?
---
256,000: one step for the other client and one for your SYN. With RFC 6528's keyed hash, each connection's ISN depends on its own addresses and ports, so yours would tell you nothing.
```

```question
Kim's `.rhosts` on a backup server names her desktop. An attacker can forge the desktop's address and complete a handshake as it. What can they do, and why would `ssh` with keys stop them?
---
Run commands as Kim on the backup server, with no password: the server trusts the address and the user name the client sends. `ssh` would also want Kim's private key, which no address provides.
```

Chapter 16 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers TCP session hijacking in detail.
