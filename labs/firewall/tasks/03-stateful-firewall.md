In Task 2 you set up stateless firewalls, which inspect each packet independently. But packets are usually not independent: they may be part of a TCP connection, or ICMP packets triggered by other packets. Treating them independently ignores their context, and can lead to inaccurate, unsafe or complicated firewall rules. For example, a stateless packet filter cannot easily allow TCP packets into your network only if a connection was made first. Examining each TCP packet alone, the firewall has no idea whether it belongs to an existing connection, unless it keeps some state information for each connection. A firewall that does is a stateful firewall.

### Task 3.A: Experiment with the Connection Tracking

To support stateful firewalls, the kernel tracks connections, with its `conntrack` mechanism. Here you experiment with it, to understand what a connection is to this tracking mechanism. ICMP and UDP matter most, because unlike TCP, they do not have connections. This command, in the `router` tab, shows the router's connection tracking information:

```console
# conntrack -L
```

Each line it prints is one connection: the protocol's name and number, then how many seconds are left until the router forgets the connection, if no more packets come. For TCP, the connection's state comes next. Then come the addresses and ports, first as in the packets that started the connection, then as in the replies. `[UNREPLIED]` means that no reply has come yet.

In each experiment below, run the commands, then run `conntrack -L` on the router. Stop the traffic with Ctrl+C, and run it again a few times.

**ICMP experiment.** In the `hosta` tab (`10.9.0.5`):

```console
// On 10.9.0.5, send out ICMP packets
# ping 192.168.60.5
```

> **Questions:** What does the router record for the ping? How long is the ICMP connection state kept?

**UDP experiment.** Netcat (`nc`) sends what you type to another machine, and prints what comes back. Start a server in the `host1` tab (`192.168.60.5`):

```console
// On 192.168.60.5, start a netcat UDP server
# nc -lu 9090
```

Then send to it from the `hosta` tab (`10.9.0.5`): run this, type something and press Enter. Type a line in the `host1` tab too, and see what changes on the router.

```console
// On 10.9.0.5, send out UDP packets
# nc -u 192.168.60.5 9090
```

> **Questions:** What does the router record for the UDP packets, though UDP has no connections? How long is the UDP connection state kept?

**TCP experiment.** Stop both `nc` programs with Ctrl+C. Again, start the server in the `host1` tab:

```console
// On 192.168.60.5, start a netcat TCP server
# nc -l 9090
```

Then connect from the `hosta` tab, type something and press Enter:

```console
// On 10.9.0.5, send out TCP packets
# nc 192.168.60.5 9090
```

> **Questions:** What does the router record for the TCP connection? How long is the TCP connection state kept?

### Task 3.B: Setting Up a Stateful Firewall

Now set up firewall rules based on connections. In this example, the `-m conntrack` option uses the `conntrack` module, a very important module for `iptables`: it tracks connections, and `iptables` relies on its tracking information to build stateful firewalls. The `--ctstate ESTABLISHED,RELATED` option matches a packet that belongs to an `ESTABLISHED` or `RELATED` connection. So the rule lets TCP packets that belong to an existing connection pass through:

```
iptables -A FORWARD -p tcp -m conntrack          \
         --ctstate ESTABLISHED,RELATED -j ACCEPT
```

That rule does not cover SYN packets, which do not belong to any established connection. Without a rule for them, no connection can be created in the first place. So add a rule that accepts incoming SYN packets, here for servers on port `8080`:

```
iptables -A FORWARD -p tcp -i eth0 --dport 8080 --syn  \
         -m conntrack --ctstate NEW -j ACCEPT
```

Finally, set the default policy of `FORWARD` to drop everything, so that a packet that neither rule accepts is dropped:

```
iptables -P FORWARD DROP
```

That was an example. Now rewrite the firewall rules of Task 2.C
 with connection tracking, but this time **add a rule allowing internal hosts to visit any external server** (Task 2.C did not allow this). Test them as in Task 2.C.

> **Questions:** Think about how you would write the same rules without connection tracking (you need not implement them). Compare the two sets of rules: what are the advantages and disadvantages of each approach?

When you are done with this task, and have pressed Check, clear all the rules, and set the `FORWARD` chain's default policy back to `ACCEPT` (`iptables -P FORWARD ACCEPT`).

> **Check:** Check tests Task 3.B's policy: as in Task 2.C, except that `host1` can now telnet to `10.9.0.5`. Set your rules on `router` only, as in Task 2.C, and leave them in place when you press Check.
