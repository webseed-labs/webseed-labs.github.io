### Hosts

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell:

- `router` at `10.9.0.11` (`eth0`) and `192.168.60.11` (`eth1`): the firewall. It forwards packets. Set your rules here.
- `hosta` at `10.9.0.5`: an outside machine, on the network `10.9.0.0/24`. Its route to `192.168.60.0/24` is via `10.9.0.11`.
- `host1` at `192.168.60.5`, `host2` at `192.168.60.6` and `host3` at `192.168.60.7`: the inside machines, on the network `192.168.60.0/24`. Their way out is `router`.

`router`, `hosta` and `host1` each have a tab. The first tab is `router`, because that is where most of your work is. `seedsh HOST` opens a shell in any host from any terminal (for example `seedsh host2`), and `seedhosts` lists them. The last tab, `seed@VM`, is the VM itself.

### Services and accounts

Every machine runs a telnet server. Each has an account `seed` with the password `dees`. To watch packets, use `tcpdump`, for example `tcpdump -i eth0 -n` in a host's tab.

### The router's rules

`router` starts with no rules in its `filter` and `nat` tables. Its `raw` table has one rule. The rule matches no traffic, but it keeps connection tracking switched on, which Task 3.A needs, so leave it where it is: do not flush the `raw` table. To start again from no rules, clear the tables, as Task 2.A's cleanup shows.

The rules you set are lost when you stop the lab, so keep your commands in your lab report.

### The Checks

Tasks 2 to 5 have a Check button. Each Check first makes sure that the other machines are as the lab set them up: no firewall rules on `hosta`, `host1`, `host2`, `host3` or the VM, and their interfaces, addresses and routes unchanged. Then it sends traffic from them through `router`, so it tests your rules there. Leave your rules in place when you press Check. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** The hosts are network namespaces, not containers. SEED's `HostA`, `Host1`, `Host2`, `Host3` and `Router` are named `hosta`, `host1`, `host2`, `host3` and `router`, because host names are lower case here. There is no Task 1 (SEED's kernel-module task: it writes a kernel module, and this machine cannot load modules), so the tasks start at Task 2 and keep SEED's numbers. The rules you set in `router` affect only `router`, so SEED's warnings about Docker's rules do not apply, and there is no container to restart. The rule in `router`'s `raw` table is WebSeed's, not SEED's. SEED's VM has Wireshark; here you use `tcpdump`. The Check buttons are an extra: SEED has none.
