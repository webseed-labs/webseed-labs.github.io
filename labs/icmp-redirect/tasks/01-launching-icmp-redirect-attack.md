An ICMP redirect tells a host to use another router for a destination. In this task you forge one, from the attacker in the `seed@VM` tab, so that the victim sends its packets for `192.168.60.5` to the malicious router. ([ICMP redirects](#concepts-icmp-redirects))

Linux has a countermeasure against the ICMP redirect attack: it can refuse redirects. In this lab, the victim is already set to accept ICMP redirect messages:

```
// To turn the protection on, set its value to 0
root@victim:~# sysctl net.ipv4.conf.all.accept_redirects=0
```

In the current setup, the victim uses the router (`10.9.0.11`) to get to the `192.168.60.0/24` network. Run `ip route` in the `victim` tab, and you see:

```
root@victim:~# ip route
10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5
192.168.60.0/24 via 10.9.0.11 dev eth0
```

### Launching the attack

Before it accepts a redirect, the victim's kernel runs a sanity check: it verifies that the redirect was triggered by a packet the victim sent, by inspecting the `ip2` inside the redirect packet. How strictly it checks depends on the OS. Ubuntu 20.04 only verifies that `ip2` matches the type and the destination IP address of the original packet that triggered the redirect; Ubuntu 22.04 and later check more strictly. So if the victim sends no ICMP packets during the attack, the attack may never succeed. The easiest way to make `ip2` pass the check is to sniff a packet from the victim. That is not necessary, though, and you are encouraged to try other methods.

> **Note:** The attacker's interface for Scapy is `seednet`. On this kernel the first redirect can be ignored and a second one accepted, so send it again before you decide it failed. A redirect whose `ip2` is a packet you made up may be ignored too; this kernel accepts one that quotes a packet the victim really sent, as SEED's note says.

1. Fill in the values in this code skeleton, in the places marked by `@@@@`:

   ```python
   #!/usr/bin/python3

   from scapy.all import *

   ip = IP(src = @@@@,  dst = @@@@)
   icmp = ICMP(type=@@@@, code=@@@@)
   icmp.gw = @@@@

   # The enclosed IP packet should be the one that
   # triggers the redirect message.
   ip2 = IP(src = @@@@, dst = @@@@)
   send(ip/icmp/ip2/ICMP());
   ```

2. Keep the victim sending ICMP packets to `192.168.60.5` while you attack, for example with `ping 192.168.60.5` in the `victim` tab.
3. Run your program as root in the `seed@VM` tab, with `sudo python3`.
4. Look at the victim's routing cache. ICMP redirects do not change the routing table: they change the routing cache, whose entries override the routing table's until they expire. To display and clean the cache, run these in the `victim` tab:

   ```
   // Display the routing cache
   root@victim:~# ip route show cache
   192.168.60.5 via 10.9.0.111 dev eth0
       cache <redirected> expires 296sec

   // Clean the routing cache
   root@victim:~# ip route flush cache
   ```

5. Run a traceroute on the victim, and see whether its packets are rerouted:

   ```
   root@victim:~# mtr -n 192.168.60.5
   ```

> **Differs from SEED:** The prompts and the `ip route` output show this lab's hosts.

### When does the attack still work?

After your attack succeeds, press Check while its redirect is still in the cache. Then change the attack in these ways, and see whether it still succeeds each time:

1. Redirect to a remote machine: set `icmp.gw` to the address of a computer that is not on the local LAN.
2. Redirect to a machine on the same network that does not exist: set `icmp.gw` to the address of a local computer that is either offline or non-existing.
3. SEED's Compose file has these entries for the malicious router, and this lab sets them too. Change their value to `1` in the `mal-router` tab, with `sysctl -w`, and launch the attack again.

   ```
   net.ipv4.conf.all.send_redirects=0
   net.ipv4.conf.default.send_redirects=0
   net.ipv4.conf.eth0.send_redirects=0
   ```

> **Questions:**
>
> - Question 1: Can you use ICMP redirect attacks to redirect to a remote machine? What did your experiment show, and why?
>
> - Question 2: Can you use ICMP redirect attacks to redirect to a non-existing machine on the same network? What did your experiment show, and why?
>
> - Question 3: What are the purposes of the three `send_redirects` entries? What did you see after you changed them to `1`, and why?

> **Check:** the Check passes while the victim's route to `192.168.60.5` is via `10.9.0.111` in the routing cache, with `cache <redirected>`, and the victim's routing table and routing rules are as the lab set them up. A route you add by hand (`ip route add`) does not pass, nor does a changed `192.168.60.0/24` route, because the Check wants a redirect the kernel accepted. Press Check before the entry expires, about five minutes after the redirect. Do not add routes or flush the routing cache while the Check runs.
