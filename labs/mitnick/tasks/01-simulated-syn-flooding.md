The operating systems of Mitnick's time were vulnerable to SYN flooding, which could mute the target or even shut it down. Modern systems cannot be harmed so badly, so here you simulate the effect: you stop the trusted server.

Stopping the trusted server is not enough by itself. When X-Terminal gets a SYN packet from the trusted server, it replies with a SYN+ACK packet, and before it sends that reply, it needs the trusted server's MAC address. X-Terminal checks its ARP cache first. If there is no entry for the trusted server, it sends an ARP request to ask for the MAC address. With the trusted server muted, nobody answers the request, X-Terminal cannot send the reply, and the TCP connection is not set up.

In the real attack, the trusted server's MAC address was already in X-Terminal's ARP cache. Even if it had not been, the attacker could have spoofed an ICMP echo request from the trusted server to X-Terminal, before silencing it. X-Terminal would then reply to the trusted server, and save its MAC address.

To simplify the task:

> **Note:** these steps need the root shell. Task 0 left the `x-terminal` and `trusted` tabs in the `seed` account; type `exit` in each tab to return to root.

1. Read the trusted server's MAC address, in the `trusted` tab: it is on the `link/ether` line of `ip link show eth0`. Do this before you mute the machine.
2. Ping the trusted server once from X-Terminal, in the `x-terminal` tab: `ping -c 1 10.9.0.6`. Then make sure its MAC address is in the cache: `arp -n` shows the ARP cache.
3. The operating system can delete a cache entry if it fails to reach a destination with the cached MAC address. So add a permanent entry to X-Terminal's ARP cache. Run this as root in the `x-terminal` tab, with the trusted server's MAC address, the one you read in step 1, in place of `<Server's MAC>`:

   ```
   arp -s 10.9.0.6 <Server's MAC>
   ```

4. Stop the trusted server: mute it from its own tab (`trusted`) with `ip link set eth0 down`.

> **Differs from SEED:** SEED stops the trusted server's container. Here the trusted server is a network namespace, so you mute its network interface instead.
