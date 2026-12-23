In Ubuntu, there is a countermeasure against the ICMP redirect attack. In this lab, the victim is already set to accept ICMP redirect messages:

```
// To turn the protection on, set its value to 0
root@victim:~# sysctl net.ipv4.conf.all.accept_redirects=0
```

For this task, you attack the victim from the attacker, the `seed@VM` tab. In the current setup, the victim uses the router (`10.9.0.11`) as its router to get to the `192.168.60.0/24` network. If you run `ip route` on the victim, you see:

```
root@victim:~# ip route
10.9.0.0/24 dev eth0 proto kernel scope link src 10.9.0.5
192.168.60.0/24 via 10.9.0.11 dev eth0
```

**Code skeleton.** A code skeleton is provided in the following, with some of the essential parameters left out. Fill in the proper values in the places marked by `@@@@`.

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

**Verification.** ICMP redirect messages do not affect the routing table; instead, they affect the routing cache. Entries in the routing cache overwrite those in the routing table, until the entries expire. To display and clean the cache contents, use the following commands on the victim:

```
// Display the routing cache
root@victim:~# ip route show cache
192.168.60.5 via 10.9.0.111 dev eth0
    cache <redirected> expires 296sec

// Clean the routing cache
root@victim:~# ip route flush cache
```

Do a traceroute on the victim machine, and see whether the packet is rerouted or not.

```
root@victim:~# mtr -n 192.168.60.5
```

**Note:** If you spoof redirect packets, but the victim machine has not sent out ICMP packets during the attack, the attack may never be successful. This is because the OS kernel conducts some kind of sanity check before accepting an ICMP redirect packet. It verifies whether the ICMP redirect is triggered by the packet it sent out, that is, it inspects the `ip2` inside the redirect packet. How strictly the checking is conducted depends on the OS. For Ubuntu 20.04, the OS simply verifies that the `ip2` inside the redirect packet matches with the type and the destination IP address of the original packet that triggers the ICMP redirect. However, if you are doing this lab from an Apple Silicon machine, your VM version is likely Ubuntu 22.04 or above, and the checking is more strict. The easiest way to ensure that the `ip2` in the spoofed packet passes the checking is to sniff a packet from the victim. However, this is not necessary. You are encouraged to use other methods in your attacks.

> **Note:** The attacker's interface for Scapy is `seednet`. On this kernel the first redirect can be ignored and a second one accepted, so send it again before you decide it failed. A redirect whose `ip2` is a packet you made up may be ignored too; this kernel accepts one that quotes a packet the victim really sent, as SEED's note says.

> **Differs from SEED:** The prompts and the `ip route` output show this lab's hosts.

> **Questions:** After you have succeeded in the attack, conduct the following experiments, and see whether your attack can still succeed. Explain your observations in your report:
>
> - Question 1: Can you use ICMP redirect attacks to redirect to a remote machine? Namely, the IP address assigned to `icmp.gw` is a computer not on the local LAN. Show your experiment result, and explain your observation.
>
> - Question 2: Can you use ICMP redirect attacks to redirect to a non-existing machine on the same network? Namely, the IP address assigned to `icmp.gw` is a local computer that is either offline or non-existing. Show your experiment result, and explain your observation.
>
> - Question 3: SEED's Compose file has the following entries for the malicious router. What are the purposes of these entries? Change their value to `1` (on `mal-router`, with `sysctl -w`), and launch the attack again. Describe and explain your observation.
>
> ```
> net.ipv4.conf.all.send_redirects=0
> net.ipv4.conf.default.send_redirects=0
> net.ipv4.conf.eth0.send_redirects=0
> ```

> **Check:** the Check passes while the victim's route to `192.168.60.5` is via `10.9.0.111` in the routing cache, with `cache <redirected>`, and the victim's routing table and routing rules are as the lab set them up. A route you add by hand (`ip route add`) does not pass, nor does a changed `192.168.60.0/24` route, because the Check wants a redirect the kernel accepted. Press Check before the entry expires, about five minutes after the redirect. Do not add routes or flush the routing cache while the Check runs.
