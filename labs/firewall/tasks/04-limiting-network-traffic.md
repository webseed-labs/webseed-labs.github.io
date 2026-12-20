In addition to blocking packets, you can limit the number of packets that can pass through the firewall. This can be done using the `limit` module of `iptables`. In this task, you use it to limit how many packets from `10.9.0.5` are allowed to get into the internal network. You can use `iptables -m limit -h` to see the manual.

```
$ iptables -m limit -h
limit match options:
--limit avg             max average match rate: default 3/hour
                        [Packets per second unless followed by
                        /sec /minute /hour /day postfixes]
--limit-burst number    number to match in a burst, default 5
```

Run the following commands on the router, and then ping `192.168.60.5` from `10.9.0.5`. Describe your observation. Do the experiment with and without the second rule, and then explain whether the second rule is needed or not, and why.

```
iptables -A FORWARD -s 10.9.0.5 -m limit \
         --limit 10/minute --limit-burst 5 -j ACCEPT

iptables -A FORWARD -s 10.9.0.5 -j DROP
```

> **Check:** Check sends 20 pings from `hosta` to `192.168.60.5`, 0.2 seconds apart, and passes when some but not all of them get a reply. Leave the rules in place (with the second rule) when you press Check. Set the rules on `router` only: the other machines must keep no firewall rules.
