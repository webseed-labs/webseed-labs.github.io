The operating systems of Mitnick's time were vulnerable to SYN flooding, which could mute the target or even shut it down. Modern systems cannot be harmed so badly, so we simulate the effect.

Stopping the trusted server is not enough by itself. When X-Terminal gets a SYN packet from the trusted server, it replies with a SYN+ACK packet. Before it sends that reply, it needs the trusted server's MAC address. X-Terminal checks its ARP cache first. If there is no entry for the trusted server, it sends an ARP request to ask for the MAC address. Because the trusted server is muted, nobody answers the request, X-Terminal cannot send the reply, and the TCP connection is not set up.

In the real attack, the trusted server's MAC address was already in X-Terminal's ARP cache. Even if it was not, before silencing the trusted server the attacker could spoof an ICMP echo request from it to X-Terminal. That would make X-Terminal reply to the trusted server and save its MAC address.

To simplify the task, before you stop the trusted server, ping it once from X-Terminal. Then use the `arp` command to make sure its MAC address is in the cache. The operating system can delete a cache entry if it fails to reach a destination with the cached MAC address. To simplify your attack, run this command on X-Terminal, as root, to add a permanent entry to the ARP cache:

```console
# arp -s [Server's IP] [Server's MAC]
```

> **Note:** to stop the trusted server, mute it from its own tab (`trusted`) with `ip link set eth0 down`. Its MAC address is on the `link/ether` line of `ip link show eth0`; read it before you mute the machine. `arp -n` on X-Terminal shows the ARP cache.

> **Differs from SEED:** SEED stops the trusted server's container. Here the trusted server is a network namespace, so you mute its network interface instead.
