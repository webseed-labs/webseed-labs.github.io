In this lab you attack the Address Resolution Protocol (ARP). You fool two victims into keeping a forged IP-to-MAC mapping, and then sit between them as a man in the middle. You use Scapy for every task.

The LAN is `10.9.0.0/24`. It has three machines. Each is a host (a network namespace, WebSeed's stand-in for a container) with a root shell in its own tab:

- `hosta` at `10.9.0.5` (SEED's A) and `hostb` at `10.9.0.6` (SEED's B), the two victims. Each runs a telnet server (user `seed`, password `dees`).
- `hostm` at `10.9.0.105` (SEED's M), the attacker. Run the attacks from its tab.

The fourth tab, `seed@VM`, is the switch the hosts are plugged into. It has no address on the LAN. To watch the frames, run `sudo tcpdump -i seednet -n` there (SEED suggests Wireshark). `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

Your files are in `/home/seed/lab` on every host: `arp_attack.py` (the skeleton from Task 1) and `mitm_sample.py` (the skeleton from Task 2). All the hosts see the same files. In the `seed@VM` tab the same folder is `~/lab`.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's `HostA`, `HostB` and `HostM` are named `hosta`, `hostb` and `hostm`, because host names are lower case here. The hosts have the same MAC addresses as SEED's containers (`02:42:0a:09:00:05` for A, `...:06` for B, `...:69` for M), so the skeleton in Task 2 works as it is. The ARP cache is shown by `arp -n` and by `ip neigh`. A cache entry you add by hand (`arp -s`, `ip neigh add`) does not pass Check, which wants an entry that ARP packets made. Python programs that use Scapy take about five seconds to start, because this machine is emulated. The attacker (M) is a host, not the VM, so there is no need to copy programs into a container: the files are at `/home/seed/lab` on every host.
