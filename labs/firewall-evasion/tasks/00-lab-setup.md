The lab runs on two networks joined by a router with a firewall. In this task you read the router's rules, which the rest of the lab gets around, and add rules of your own.

The network `10.8.0.0/24` is the external network, and `192.168.20.0/24` the internal network. The host `10.8.0.1` is the VM. It is the gateway to the Internet: hosts in both networks reach the Internet by routing packets to `10.8.0.1`. The routing is already set up.

### Router configuration: setting up NAT

This `iptables` command is already set on the router. It sets up NAT for the traffic that goes out of its `eth0` interface, except for packets to `10.8.0.0/24`. With this rule, packets that go out to the Internet get the router's address, `10.8.0.11`, as their source address. Packets to `10.8.0.0/24` do not go through NAT.

```
iptables -t nat -A POSTROUTING ! -d 10.8.0.0/24 -j MASQUERADE -o eth0
```

> **Note:** On `router`, `eth0` is always the interface on `10.8.0.0/24`, and `eth1` the one on `192.168.20.0/24`. `ip -br address` on `router` shows them.

> **Differs from SEED:** SEED warns that the router's interface names are not guaranteed, and that you may need to change them in `docker-compose.yml` and restart the containers. Here they are fixed.

### Router configuration: firewall rules

These firewall rules are also already set on the router (see [Firewalls: ingress and egress filtering](#concepts-firewalls-ingress-and-egress-filtering)):

```
// Ingress filtering: only allows SSH traffic
iptables -A FORWARD -i eth0 -p tcp -m conntrack \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp --dport 22 -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp -j DROP

// Egress filtering: block www.example.com
iptables -A FORWARD -i eth1 -d 93.184.216.0/24 -j DROP
```

- The first rule lets TCP packets in if they belong to an established or related connection. This is a stateful firewall rule.
- The second rule lets SSH in.
- The third rule drops every other TCP packet that comes in: those that satisfy neither the first rule nor the second.
- The fourth rule is an egress rule. It stops the internal hosts from sending packets to `93.184.216.0/24`, the network of `www.example.com`.

In each command, `-A FORWARD` adds a rule at the end of the `FORWARD` chain, the list for packets that pass through the router. Then come the conditions: `-i` is the interface a packet comes in from, `-p` its protocol, `--dport` its destination port, and `-d` its destination address. `-j` says what to do with a packet that meets them all.

### Lab task

1. Block two more websites: add firewall rules for them on `router` itself, in the `router` tab. The two sites are the stand-ins `www.example.net` and `www.example.org`; their addresses are in `/etc/hosts`. Later tasks use them. (Most popular real websites have several IP addresses, which can change from time to time; each stand-in has one.) If you get a rule wrong, `iptables -L FORWARD -n --line-numbers` numbers the rules, and `iptables -D FORWARD 5` deletes number 5.
2. Check that each site is blocked: `curl` it from `hostb1`. A blocked connection waits and prints nothing more: stop it with Ctrl+C.
3. Check that all the ingress and egress rules work as expected. For example, from `hosta1` (run `seedsh hosta1` in the `seed@VM` tab), run `telnet 192.168.20.5`, `hostb1`'s telnet server. From `hosta`, run `ssh root@192.168.20.99` (password `dees`). From `hostb1`, run `curl www.example.com`. To leave a `telnet` that connects, press Ctrl+], then type `quit`; `exit` leaves `ssh`.


> **Questions:** Which of these connections get through, and which rule decides each? Can `hostb1` telnet out to `hosta`, `10.8.0.99`? Why?

> **Note:** If you stop and start the lab, setup puts back only SEED's rules, so add yours again. Later Checks need the firewall's ingress rules and the `www.example.com` rule to still work.

> **Differs from SEED:** SEED asks you to add the rules to the setup files and restart the containers, and lets you choose any two real websites. Here the guest has no Internet, so the two sites are stand-ins.
