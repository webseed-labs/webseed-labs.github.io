In the previous task, you set up stateless firewalls, which inspect each packet independently. However, packets are usually not independent. They may be part of a TCP connection, or they may be ICMP packets triggered by other packets. Treating them independently does not take into consideration the context of the packets, and can lead to inaccurate, unsafe or complicated firewall rules. For example, if you want to allow TCP packets into your network only if a connection was made first, you cannot easily do that with a stateless packet filter. When the firewall examines each individual TCP packet, it has no idea whether the packet belongs to an existing connection, unless the firewall keeps some state information for each connection. If it does that, it becomes a stateful firewall.

### Task 3.A: Experiment with the Connection Tracking

To support stateful firewalls, the kernel needs to track connections. This is done by the `conntrack` mechanism inside the kernel. In this task, you experiment with it and get familiar with connection tracking. You check the connection tracking information on the router. This can be done using the following command:

```
root@router:~# conntrack -L
```

The goal of the task is to use a series of experiments to help you understand the connection concept in this tracking mechanism, especially for ICMP and UDP, because unlike TCP, they do not have connections. Conduct the following experiments. For each experiment, describe your observation, along with your explanation.

**ICMP experiment.** Run the following command, and check the connection tracking information on the router. Describe your observation. How long is the ICMP connection state kept?

```console
// On 10.9.0.5, send out ICMP packets
# ping 192.168.60.5
```

**UDP experiment.** Run the following commands, and check the connection tracking information on the router. Describe your observation. How long is the UDP connection state kept?

```console
// On 192.168.60.5, start a netcat UDP server
# nc -lu 9090

// On 10.9.0.5, send out UDP packets
# nc -u 192.168.60.5 9090
<type something, then hit return>
```

**TCP experiment.** Run the following commands, and check the connection tracking information on the router. Describe your observation. How long is the TCP connection state kept?

```console
// On 192.168.60.5, start a netcat TCP server
# nc -l 9090

// On 10.9.0.5, send out TCP packets
# nc 192.168.60.5 9090
<type something, then hit return>
```

### Task 3.B: Setting Up a Stateful Firewall

Now you set up firewall rules based on connections. In the following example, the `-m conntrack` option indicates that you are using the `conntrack` module, which is a very important module for `iptables`. It tracks connections, and `iptables` relies on the tracking information to build stateful firewalls. The `--ctstate ESTABLISHED,RELATED` option indicates whether a packet belongs to an `ESTABLISHED` or `RELATED` connection. The rule allows TCP packets that belong to an existing connection to pass through.

```
iptables -A FORWARD -p tcp -m conntrack          \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
```

The rule above does not cover the SYN packets, which do not belong to any established connection. Without a rule for them, you will not be able to create a connection in the first place. Therefore, you need to add a rule to accept incoming SYN packets:

```
iptables -A FORWARD -p tcp -i eth0 --dport 8080 --syn  \
         -m conntrack --ctstate NEW -j ACCEPT
```

Finally, set the default policy on `FORWARD` to drop everything. This way, if a packet is not accepted by the two rules above, it is dropped.

```
iptables -P FORWARD DROP
```

Rewrite the firewall rules of Task 2.C, but this time, **add a rule allowing internal hosts to visit any external server** (this was not allowed in Task 2.C).

> **Questions:** After you write the rules using the connection tracking mechanism, think about how to do it without using connection tracking (you do not need to implement it). Based on these two sets of rules, compare the two approaches, and explain the advantage and disadvantage of each.

When you are done with this task, remember to clear all the rules.

> **Check:** Check tests Task 3.B's policy: as in Task 2.C, except that `host1` can now telnet to `10.9.0.5`. Set your rules on `router` only, as in Task 2.C, and leave them in place when you press Check.
