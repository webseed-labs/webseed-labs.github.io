`iptables` is very powerful. In addition to firewalls, it has many other applications. In this task, you experiment with one of them, load balancing: you use it to balance the load of three UDP servers that run in the internal network. First, start a server on each of the hosts `192.168.60.5`, `192.168.60.6` and `192.168.60.7` (the `-k` option means that the server can receive UDP datagrams from multiple hosts):

```
nc -luk 8080
```

You can use the `statistic` module to achieve load balancing. Type the following command to get its manual. There are two modes, `random` and `nth`. You experiment with both of them.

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

On the router, set the following rule, which applies to all the UDP packets going to port `8080`. It uses the `nth` mode of the `statistic` module, which implements a round-robin load balancing policy: for every three packets, pick packet 0 (the first one), and change its destination IP address and port number to `192.168.60.5` and `8080`. The modified packet continues on its journey.

```
iptables -t nat -A PREROUTING -p udp --dport 8080      \
         -m statistic --mode nth --every 3 --packet 0  \
         -j DNAT --to-destination 192.168.60.5:8080
```

Packets that do not match the rule continue on their journeys. They are not modified or blocked. With this rule in place, if you send a UDP packet to the router's port `8080`, you see that one out of three packets gets to `192.168.60.5`.

```
// On 10.9.0.5
echo hello | nc -u 10.9.0.11 8080
<hit Ctrl-C>
```

Add more rules to the router, so that all three internal hosts get an equal number of packets. Explain the rules.

### Using the random mode

Now use a different mode to achieve the load balancing. The following rule selects a matching packet with the probability `P`. You need to replace `P` with a probability.

```
iptables -t nat -A PREROUTING -p udp --dport 8080   \
         -m statistic --mode random --probability P \
         -j DNAT --to-destination 192.168.60.5:8080
```

Use this mode to implement your load balancing rules, so that each internal server gets roughly the same amount of traffic (it may not be exactly the same, but should be close when the total number of packets is large). Explain the rules.

> **Check:** Check sends 60 UDP datagrams from `hosta` to `10.9.0.11` port `8080`, each from a new source port, and counts what arrives at `host1`, `host2` and `host3`. It passes when each of them receives a share. Leave your rules in place when you press Check; your `nc -luk 8080` servers can keep running. Set the rules on `router` only: the other machines must keep no firewall rules.
