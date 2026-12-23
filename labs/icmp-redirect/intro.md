### Hosts

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab:

- `victim` at `10.9.0.5`, with the route `192.168.60.0/24` via `10.9.0.11`. It accepts ICMP redirects.
- `mal-router` at `10.9.0.111`, the malicious router. It forwards packets.
- `router` at `10.9.0.11` and `192.168.60.11`, the real router between the two networks.
- `host-b1` at `192.168.60.5` and `host-b2` at `192.168.60.6`, on the second network, `192.168.60.0/24`.

The first tab, `seed@VM`, is the attacker, at `10.9.0.1` on the LAN `10.9.0.0/24`, as SEED's host-mode attacker is. Its route to `192.168.60.0/24` is via `10.9.0.11` too. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

### Files

Your file is `mitm_sample.py` (Task 2). It is in `~/lab` in the `seed@VM` tab and in `/home/seed/lab` on every host, because the hosts share one file system.

### Tools

To watch traffic, run `tcpdump` in the `seed@VM` tab on the LAN's bridge, `seednet`, for example `sudo tcpdump -i seednet -n icmp`. The interface to give Scapy there is `seednet`. Programs that send spoofed packets need root. A Python program that uses Scapy takes about five seconds to start, because this machine is emulated.

### The Checks

Task 1 has a Check button. It reads the victim's routes and changes nothing. It counts only a route that the victim's kernel learned from an ICMP redirect: a route you add by hand does not pass. The Check box at the end of Task 1 says what it looks for. Task 2 has no Check, because its result depends on your own first name.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's `malicious-router`, `HostB1` and `HostB2` are named `mal-router`, `host-b1` and `host-b2`, because host names are lower case here and at most 12 characters. The attacker is the VM itself, as in SEED's Apple Silicon setup, so there is no need to copy programs into a container. SEED suggests Wireshark to watch the traffic; here you use `tcpdump`. The Check button is an extra: SEED has none.
