### Networks and hosts

The network `10.8.0.0/24` is the external network, and `192.168.20.0/24` is the internal network. A router with a firewall joins them. The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell.

- `hosta` (host A) at `10.8.0.99`, `hosta1` (A1) at `10.8.0.5` and `hosta2` (A2) at `10.8.0.6`: external machines. `hosta` runs `sshd`, and its IP forwarding is on.
- `hostb` (host B) at `192.168.20.99`, `hostb1` (B1) at `192.168.20.5` and `hostb2` (B2) at `192.168.20.6`: internal machines. Their default route is `router`. `hostb` runs `sshd`, and its IP forwarding is on.
- `router` at `10.8.0.11` (`eth0`, external) and `192.168.20.11` (`eth1`, internal): the NAT and the firewall. It has SEED's rules from Task 0.
- The VM itself, `10.8.0.1`, is the gateway to the Internet. Packets to the Internet from both networks are routed to it.

`router`, `hosta`, `hostb` and `hostb1` each have a tab. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them. For a machine with no tab, or a second shell on one that is busy, press **+** and run, for example, `seedsh hosta1`.

### Accounts and services

Every machine runs a telnet server (login `seed`, password `dees`). The password of `root` on every machine is `dees`, as the handout assumes.

### The router's rules

The lab is already running, with SEED's NAT and firewall rules on `router`. In the `router` tab, `iptables -L -n -v` lists the firewall rules and `iptables -t nat -L -n -v` the NAT rule. You type your Task 0 rules into `router`, and they last until you stop the lab.

### The blocked web sites

The guest has no Internet, so the blocked web sites are stand-ins served from the VM: `www.example.com` at `93.184.216.34` (inside SEED's blocked range), and `www.example.net` and `www.example.org`, which you can block in Task 0. All three names are in `/etc/hosts`. There is no browser: visit the sites with `curl`.

### Files and tools

SEED's file for Task 2.3, `socks_client.py`, is in `~/lab` in the `seed@VM` tab, and in `/home/seed/lab` on every host, because the hosts share one file system.

Capture packets with `tcpdump`, in a shell on the host. For example, `tcpdump -i eth0 -n tcp` prints the TCP packets on `eth0`, with addresses as numbers.


### The Checks

Tasks 1, 2 and 3 have a Check button. In Task 2 it tests Task 2.1, and in Task 3 it tests Task 3.1. The Checks do not ask for a particular rule set, because Task 0 changes the router's rules. They check that the router's firewall still blocks what SEED's rules block, and that your traffic really went through a tunnel. A tunnel that works only because a rule was removed does not pass.

Each Check first tries a plain connection that SEED's rules stop: from `hosta1` to `hostb1`'s telnet server, or from `hostb1` to `www.example.com`. If a route you added, such as one into a VPN, carries that connection, take the route or the VPN down while the Check runs. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** The hosts are network namespaces that share one file system, not Docker containers. The lab is already running, so there is no `docker-compose.yml` to edit and no containers to restart. The guest has no Internet, so the blocked web sites are stand-ins, served from the VM. The VM is not a machine on the internal network (SEED gives it `192.168.20.1` for Firefox), and there is no browser, so Task 2.2 is left out. Use `tcpdump` where SEED suggests Wireshark. SEED's submission section is left out. The Check buttons are an extra: SEED has none.
