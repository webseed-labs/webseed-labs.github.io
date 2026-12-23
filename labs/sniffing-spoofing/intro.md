### Hosts

The lab's LAN is `10.9.0.0/24`. Your first terminal, `seed@VM`, is the attacker, `10.9.0.1`: it is on the LAN, like SEED's attacker container, which shares the VM's network in host mode. Do all the attacks from it. The other machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab:

- `hosta` at `10.9.0.5` and `hostb` at `10.9.0.6`, each running a telnet server (user `seed`, password `dees`)

Two more hosts stand in for the Internet beyond the LAN: `router` (`10.9.0.11` on the LAN and `192.168.60.11` on a second network) and `remote` (`192.168.60.5`, behind it). `8.8.8.8` is an address of the attacker, on its interface `seed0`: it answers pings, as an existing Internet host does. The attacker does not forward packets, so a packet sent to `1.2.3.4` or to `10.9.0.99` gets no real answer. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

### Files and tools

Your files are in `~/lab`: `sniffer.py` (Task 1.1), `sniff.c` (Task 2.1) and `rawsocket.c` (Task 2.2). Programs that sniff or spoof need root, so run them with `sudo`. A Python program that uses Scapy takes about five seconds to start, because this machine is emulated.

The interface to give Scapy and libpcap is the LAN's bridge, `seednet`. To watch traffic, run `tcpdump` on it, for example `sudo tcpdump -i seednet -n icmp`.

### The Checks

Tasks 1 and 2 each have a Check, for the sniff-and-then-spoof program at their end (Task 1.4 and Task 2.3). Each Check pings from `hosta` while your program runs on the attacker. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's `hostA` and `hostB` are named `hosta` and `hostb`. SEED's `br-<id>` interface is `seednet`. SEED suggests Wireshark to watch traffic; here you use `tcpdump`. SEED's lab reaches the real Internet, which this lab cannot do. So `8.8.8.8` is an address of the attacker, and Task 1.3 and Task 2.2B use the machines `router` and `remote` instead. Because the attacker is the machine you write the programs on, there is no need to copy programs into a container, as SEED's Task Set 2 says. The Check buttons are an extra: SEED has none.
