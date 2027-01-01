`iptables` has many uses besides firewalls. Here you try one of them, load balancing: you use it to balance the load of three UDP servers in the internal network. First, start a server on each of the hosts `192.168.60.5`, `192.168.60.6` and `192.168.60.7`. `host1` has a tab. For the other two, open two more terminals with **+**, and run `seedsh host2` in one and `seedsh host3` in the other. The `-k` option lets the server receive UDP datagrams from multiple hosts:

```console
# nc -luk 8080
```

The `statistic` module does load balancing. This command shows its manual. It has two modes, `random` and `nth`, and you try both:

```
$ iptables -m statistic -h
statistic match options:
 --mode mode         Match mode (random, nth)
 random mode:
[!] --probability p  Probability
 nth mode:
[!] --every n        Match every nth packet
 --packet p          Initial counter value (0 <= p <= n-1, default 0)
```

### Using the nth mode (round-robin)

In the `router` tab, set this rule, for all the UDP packets going to port `8080`. It uses the `nth` mode of the `statistic` module, which implements a round-robin load balancing policy. Of every three packets, it picks packet 0 (the first one), and changes its destination IP address and port number to `192.168.60.5` and `8080`. The changed packet continues on its journey.

```console
# iptables -t nat -A PREROUTING -p udp --dport 8080      \
         -m statistic --mode nth --every 3 --packet 0  \
         -j DNAT --to-destination 192.168.60.5:8080
```

Packets that do not match the rule continue on their journeys, neither changed nor blocked. With this rule in place, one out of three UDP packets that you send to the router's port `8080` gets to `192.168.60.5`. Send some from `10.9.0.5`, in the `hosta` tab. Each run of this command sends one packet; press Ctrl+C if it does not end by itself. The server that gets the packet prints `hello`:

```console
// On 10.9.0.5
# echo hello | nc -u 10.9.0.11 8080
```


Add more rules to the router, so that all three internal hosts get an equal number of packets.

> **Questions:** What does each of your rules do, and why do they share the packets equally?

### Using the random mode

Now do the load balancing with the other mode. First clear the `nth` rules: `iptables -t nat -F`, in the `router` tab. This rule selects a matching packet with the probability `P`; replace `P` with a probability:

```
iptables -t nat -A PREROUTING -p udp --dport 8080   \
         -m statistic --mode random --probability P \
         -j DNAT --to-destination 192.168.60.5:8080
```

Use this mode for your load balancing rules, so that each internal server gets roughly the same amount of traffic: not exactly the same, but close when the total number of packets is large.

> **Questions:** What probability does each of your rules use, and why?

> **Check:** Check sends 60 UDP datagrams from `hosta` to `10.9.0.11` port `8080`, each from a new source port, and counts what arrives at `host1`, `host2` and `host3`. It passes when each of them receives a share. Leave your rules in place when you press Check; your `nc -luk 8080` servers can keep running. Set the rules on `router` only: the other machines must keep no firewall rules.
