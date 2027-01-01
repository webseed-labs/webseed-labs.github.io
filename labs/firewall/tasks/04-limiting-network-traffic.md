Besides blocking packets, a firewall can limit how many packets pass through it, with the `limit` module of `iptables`. Here you use it to limit how many packets from `10.9.0.5` get into the internal network. `iptables -m limit -h` shows the module's manual:

```
$ iptables -m limit -h
limit match options:
--limit avg             max average match rate: default 3/hour
                        [Packets per second unless followed by
                        /sec /minute /hour /day postfixes]
--limit-burst number    number to match in a burst, default 5
```

1. Run these commands in the `router` tab:

   ```console
   # iptables -A FORWARD -s 10.9.0.5 -m limit \
            --limit 10/minute --limit-burst 5 -j ACCEPT

   # iptables -A FORWARD -s 10.9.0.5 -j DROP
   ```

2. Ping `192.168.60.5` from `10.9.0.5`, in the `hosta` tab, for about 30 seconds, and watch which pings get replies: a number missing from the `icmp_seq` numbers is a ping with no reply.
3. Do the experiment again without the second rule. `iptables -D FORWARD 2`, in the `router` tab, deletes it.
4. Add the second rule again, and press Check.
5. Clear the rules, as in Task 2.A's cleanup. Left in place, they would also drop the packets you send in Task 5.

> **Note:** `iptables` prints `Warning: Extension limit revision 0 not supported, missing kernel module?` when you add or list the first rule. Ignore it: the limit works.

> **Questions:** Which pings get replies, with and without the second rule? Is the second rule needed, and why?

> **Check:** Check sends 20 pings from `hosta` to `192.168.60.5`, 0.2 seconds apart, and passes when your rules limit how many of them get a reply. Leave both rules in place when you press Check.
 Set the rules on `router` only: the other machines must keep no firewall rules.
