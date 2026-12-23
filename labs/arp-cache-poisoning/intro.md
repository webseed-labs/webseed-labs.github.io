### Hosts

The LAN is `10.9.0.0/24`. It has three machines. Each is a host (a network namespace, WebSeed's stand-in for a container) with a root shell in its own tab:

- `hosta` (SEED's A), a victim: IP address `10.9.0.5`, MAC address `02:42:0a:09:00:05`.
- `hostb` (SEED's B), a victim: IP address `10.9.0.6`, MAC address `02:42:0a:09:00:06`.
- `hostm` (SEED's M), the attacker: IP address `10.9.0.105`, MAC address `02:42:0a:09:00:69`. Run the attacks from its tab.

A and B each run a telnet server (user `seed`, password `dees`). The MAC addresses are the ones SEED's containers have, so the addresses in Task 2's skeleton are right as they are. On any host, `ip link show eth0` shows its MAC address, in the `link/ether` field.

In a host's tab, `arp -n` shows its ARP cache, and so does `ip neigh`. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

### Watching the LAN

The fourth tab, `seed@VM`, is the switch the hosts are plugged into. It has no address on the LAN. To watch the frames, run `sudo tcpdump -i seednet -n` there.

### Files

Your files are in `/home/seed/lab` on every host: `arp_attack.py` (the skeleton from Task 1) and `mitm_sample.py` (the skeleton from Task 2). All the hosts see the same files, so there is nothing to copy between them. In the `seed@VM` tab the same folder is `~/lab`.

A Python program that uses Scapy takes about five seconds to start, because this machine is emulated.

### IP forwarding

IP forwarding on `hostm` is off when the lab starts: `sysctl net.ipv4.ip_forward` there prints `net.ipv4.ip_forward = 0`. Task 2 shows how to turn it on and off.

### The Checks

Tasks 1 and 2 have a Check button. Each Check reads the victims' ARP caches and changes nothing. It counts only an entry that ARP packets made: an entry you add by hand (`arp -s`, `ip neigh add`) does not pass. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's `HostA`, `HostB` and `HostM` are named `hosta`, `hostb` and `hostm`, because host names are lower case here. SEED lets you attack from the VM or from the attacker container, which shares a folder with the VM. Here you attack from `hostm`, the files are already on every host, and the `seed@VM` tab has no address on the LAN. SEED suggests Wireshark to watch the frames; here you use `tcpdump`. The Check buttons are an extra: SEED has none.
