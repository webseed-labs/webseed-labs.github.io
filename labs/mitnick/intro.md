Kevin Mitnick was one of the best-known hackers in the USA. In 1994 he attacked Tsutomu Shimomura's computers. He used weaknesses in TCP and a trusted relationship between two of Shimomura's machines. The attack is now called the Mitnick attack. It is a special type of TCP session hijacking.

In this lab you recreate the attack. You create a forged TCP connection between two machines, and run `rsh` (remote shell) commands on the target through it. The lab covers TCP session hijacking, the TCP three-way handshake, the Mitnick attack, `rsh`, and packet sniffing and spoofing.

### How the attack works

The Mitnick attack creates a TCP connection between A and B on their behalf, and then hijacks it. In the real attack, host A was X-Terminal, the target. Mitnick wanted to run commands on it. Host B was a trusted server, which could log in to X-Terminal without a password. Mitnick had to pretend to be the trusted server. There are four steps:

1. **Sequence number prediction.** Mitnick sent SYN requests to X-Terminal and got SYN+ACK replies, then sent RST packets to clear X-Terminal's queue of half-open connections. After twenty rounds he found a pattern in X-Terminal's initial sequence numbers (in those days they were not random), so he could predict them.
2. **SYN flooding the trusted server.** X-Terminal answers a connection request with a SYN+ACK sent to the trusted server. The trusted server did not start that connection, so it would send a RST, and that ruins the attack. Mitnick silenced the trusted server with a SYN flood first.
3. **Spoofing a TCP connection.** Mitnick wanted to run a command on X-Terminal with `rsh`. Shimomura often logged in to X-Terminal from the trusted server, so he had put the trusted server in X-Terminal's `.rhosts` file, and no password was asked. Mitnick sent a SYN to X-Terminal with the trusted server's address as the source. X-Terminal sent its SYN+ACK to the trusted server, which was silent. Mitnick completed the handshake with a spoofed ACK that carried the right sequence number, which he had predicted.
4. **Running a remote shell.** In the forged connection he sent an `rsh` request. The command added `+ +` to X-Terminal's `.rhosts` file, so X-Terminal would trust `rsh` and `rlogin` requests from anyone.

### The lab's machines

The LAN is `10.9.0.0/24`. Your first terminal, `seed@VM`, is the attacker, `10.9.0.1`. It sees all the LAN's traffic, as SEED's attacker container does in host mode. The other machines are hosts (network namespaces, WebSeed's stand-in for containers):

- X-Terminal, `x-terminal`, at `10.9.0.5`
- the trusted server, `trusted`, at `10.9.0.6`

The tabs `x-terminal` and `trusted` give you a root shell on each. `seedsh HOST` opens one in any terminal, and `seedhosts` lists the hosts. Both run an `rsh` server and have the `rsh` client. There is an account called `seed` (password `dees`) on every machine. Switch to it with `su seed`.

Your files are in `~/lab`. In the host terminals the same folder is `/home/seed/lab`.

To watch traffic, run `tcpdump` on the LAN's bridge, `seednet`, from your attacker terminal, for example `sudo tcpdump -i seednet -n tcp`. Scapy programs that sniff should set `iface="seednet"`. Programs that send packets need root, so run them with `sudo`.

### The rsh programs

The `rsh` command on a modern Linux is normally a link to `ssh`. To recreate the attack, the machines have the old, insecure `rsh-redone` client and server. They are not secure and nobody uses them now; `ssh` replaced them.

> **Differs from SEED:** the machines are network namespaces, not containers. They share one file system, so `/tmp` and the `seed` account's home folder, `/home/seed`, are the same on X-Terminal, the trusted server and the attacker. A file in `/tmp` or `/home/seed` is visible everywhere, and so is `.rhosts`. For that reason the Checks do not accept a file on its own. They also look for proof that X-Terminal's `rsh` server did the work for a spoofed connection: one that claimed to come from the trusted server while nothing in the lab had really opened it. X-Terminal's `rsh` server is started through a small program of WebSeed's that keeps this record where only root can read it. It does not change how `rsh` behaves. X-Terminal also gives up on a silent peer sooner than a normal Linux does (`tcp_orphan_retries` is 3), so one attack does not block the next. SEED asks you to stop the trusted server's container; here you mute it in its own tab (see Task 1). SEED uses Wireshark; use `tcpdump` here. The `rsh` client is already installed on the attacker, so SEED's `apt-get` step is not needed.
