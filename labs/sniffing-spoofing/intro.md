In this lab you learn how packet sniffing and spoofing work, and how to use the tools for them. In the first set of tasks you use Scapy. In the second you write C programs that sniff with libpcap and spoof with raw sockets.

The lab's LAN is `10.9.0.0/24`. Your first terminal is the attacker, `10.9.0.1`: it sees all the LAN's traffic, as SEED's attacker container does in host mode. Do all the attacks from it. The other machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab:

- `hosta` at `10.9.0.5` and `hostb` at `10.9.0.6`, each running a telnet server (user `seed`, password `dees`)

Two more hosts stand in for the Internet beyond the LAN: `router` (`10.9.0.11` on the LAN and `192.168.60.11` on a second network) and `remote` (`192.168.60.5`, behind it). `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

Your files are in `~/lab`: `sniffer.py` (Task 1.1), `sniff.c` (Task 2.1) and `rawsocket.c` (Task 2.2). To watch traffic, run `tcpdump` on the LAN's bridge, `seednet`, for example `sudo tcpdump -i seednet -n icmp`. The interface to give Scapy and libpcap is `seednet`. Programs that sniff or spoof need root, so run them with `sudo`.

> **Differs from SEED:** Python programs that use Scapy take about five seconds to start, because this machine is emulated. `seed0` is the interface that holds `8.8.8.8`. The hosts are network namespaces, not containers, and they share one file system. SEED's `hostA` and `hostB` are named `hosta` and `hostb`. Use `tcpdump` where SEED suggests Wireshark. SEED's `br-<id>` interface is `seednet`. SEED's lab reaches the real Internet, which this lab cannot do. So `8.8.8.8` is an address of the attacker (it answers pings, as an existing Internet host does), and Task 1.3 and Task 2.2B use the machines `router` and `remote` instead. The attacker does not forward packets, so a packet sent to `1.2.3.4` or to `10.9.0.99` gets no real answer. Because the attacker is the machine you write the programs on, there is no need to copy programs into a container, as SEED's Task Set 2 says.
