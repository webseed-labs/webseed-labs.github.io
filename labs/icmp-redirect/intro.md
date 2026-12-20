An ICMP redirect is an error message that a router sends to the sender of a packet, to say that the packet should have gone to a different router. In this lab you forge such a message, so that the victim sends its packets for `192.168.60.5` to a router you control, and then you use that router to change the victim's traffic (a man-in-the-middle attack).

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab:

- `victim` at `10.9.0.5`, with the route `192.168.60.0/24` via `10.9.0.11`. It accepts ICMP redirects.
- `mal-router` at `10.9.0.111`, the malicious router. It forwards packets and does not send redirects of its own.
- `router` at `10.9.0.11` and `192.168.60.11`, the real router between the two networks.
- `host-b1` at `192.168.60.5` and `host-b2` at `192.168.60.6`, on the second network, `192.168.60.0/24`.

The first tab, `seed@VM`, is the attacker, at `10.9.0.1` on the LAN `10.9.0.0/24`, as SEED's host-mode attacker is. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

Your file is `mitm_sample.py` (Task 2). It is in `~/lab` in the `seed@VM` tab and in `/home/seed/lab` on every host, because the hosts share one file system. To watch traffic, run `tcpdump` in the `seed@VM` tab on the LAN's bridge, `seednet`, for example `sudo tcpdump -i seednet -n icmp`. The interface to give Scapy there is `seednet`. Programs that send spoofed packets need root.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's `malicious-router`, `HostB1` and `HostB2` are named `mal-router`, `host-b1` and `host-b2`, because host names are lower case here and at most 12 characters. The attacker is the VM itself, as in SEED's Apple Silicon setup, so there is no need to copy programs into a container. Python programs that use Scapy take about five seconds to start, because this machine is emulated. The attacker's routing table has `192.168.60.0/24` via `10.9.0.11`. Use `tcpdump` where SEED suggests Wireshark.
