In this lab you set up firewall rules for a small network, and you try some other things `iptables` can do. You first build a stateless packet filter, then a stateful one, then you limit traffic, and finally you share load between three servers.

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab:

- `router` at `10.9.0.11` (`eth0`) and `192.168.60.11` (`eth1`): the firewall. It forwards packets. Set your rules here.
- `hosta` at `10.9.0.5`: an outside machine, on the network `10.9.0.0/24`. Its route to `192.168.60.0/24` is via `10.9.0.11`.
- `host1` at `192.168.60.5`, `host2` at `192.168.60.6` and `host3` at `192.168.60.7`: the inside machines, on the network `192.168.60.0/24`. Their way out is `router`.

Every machine runs a telnet server. Each has an account `seed` with the password `dees`. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them. The first tab is `router`, because that is where most of your work is.

> **Differs from SEED:** The hosts are network namespaces, not containers. SEED's `HostA`, `Host1`, `Host2`, `Host3` and `Router` are named `hosta`, `host1`, `host2`, `host3` and `router`, because host names are lower case here. There is no Task 1 (SEED's kernel-module task: it writes a kernel module, and this machine cannot load modules), so the tasks start at Task 2 and keep SEED's numbers. The rules you set in `router` affect only `router`, so SEED's warnings about Docker's rules do not apply, and a container restart is replaced by clearing the rules. `router` has one rule in its `raw` table that matches no traffic. It keeps connection tracking switched on (Task 3.A needs it), so leave it where it is. Use `tcpdump` where SEED suggests Wireshark. Rules are lost when you stop the lab, so keep your commands in your lab report.
