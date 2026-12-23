You conduct a series of experiments on several computers in two separate networks. In this lab, the network `10.8.0.0/24` serves as the external network, and `192.168.20.0/24` as the internal network. The host `10.8.0.1` is the VM. It is the gateway to the Internet: to reach the Internet from the hosts in both networks, packets must be routed to `10.8.0.1`. The routing has already been set up.

### Router configuration: setting up NAT

This `iptables` command is already set on the router. It sets up a NAT for the traffic going out from its `eth0` interface, except for the packets to `10.8.0.0/24`. With this rule, packets going out to the Internet get the router's address `10.8.0.11` as their source address. Packets going to `10.8.0.0/24` do not go through NAT.

```
iptables -t nat -A POSTROUTING ! -d 10.8.0.0/24 -j MASQUERADE -o eth0
```

> **Note:** On `router`, `eth0` is always the interface on `10.8.0.0/24`, and `eth1` the one on `192.168.20.0/24`. `ip -br address` on `router` shows them.

> **Differs from SEED:** SEED warns that the router's interface names are not guaranteed, and that you may need to change them in `docker-compose.yml` and restart the containers. Here they are fixed.

### Router configuration: firewall rules

These firewall rules are also already set on the router.

```
// Ingress filtering: only allows SSH traffic
iptables -A FORWARD -i eth0 -p tcp -m conntrack \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp --dport 22 -j ACCEPT
iptables -A FORWARD -i eth0 -p tcp -j DROP

// Egress filtering: block www.example.com
iptables -A FORWARD -i eth1 -d 93.184.216.0/24 -j DROP
```

The first rule allows TCP packets to come in if they belong to an established or related connection. This is a stateful firewall rule. The second rule allows SSH, and the third rule drops all other TCP packets if they do not satisfy the first or the second rule. The fourth rule is an egress firewall rule, and it prevents the internal hosts from sending packets to `93.184.216.0/24`, which is the network for `www.example.com`.

### Lab task

Please block two more websites and add the firewall rules to the router. The choice of websites is up to you. We will use them in one of the tasks. Keep in mind that most popular websites have multiple IP addresses that can change from time to time. After adding the rules, verify that all the ingress and egress firewall rules are working as expected.

> **Note:** Add the rules on `router` itself. If you stop and start the lab, setup puts back only SEED's rules, so add yours again. The two sites are the stand-ins `www.example.net` and `www.example.org` (their addresses are in `/etc/hosts`); `curl` from `hostb1` shows whether a site is blocked. Later Checks need the firewall's ingress rules and the `www.example.com` rule to still work.

> **Differs from SEED:** SEED asks you to add the rules to the setup files and restart the containers, and lets you choose any two real websites. Here the guest has no Internet, so the two sites are stand-ins.
