The objective of this task is to use packet spoofing to launch an ARP cache poisoning attack on a target, such that when two victim machines A and B try to communicate with each other, their packets will be intercepted by the attacker, who can make changes to the packets, and can thus become the man in the middle between A and B. This is called a Man-In-The-Middle (MITM) attack. In this task, we focus on the ARP cache poisoning part. The following code skeleton shows how to construct an ARP packet using Scapy. It is in `/home/seed/lab/arp_attack.py`.

```python
#!/usr/bin/env python3
from scapy.all import *

E = Ether()
A = ARP()
A.op = 1     # 1 for ARP request; 2 for ARP reply

pkt = E/A
sendp(pkt)
```

The program constructs and sends an ARP packet. Please set necessary attribute names/values to define your own ARP packet. We can use `ls(ARP)` and `ls(Ether)` to see the attribute names of the `ARP` and `Ether` classes. If a field is not set, a default value will be used (see the third column of the output):

```
root@hostm:~# python3
>>> from scapy.all import *

>>> ls(Ether)
dst        : DestMACField                        = (None)
src        : SourceMACField                      = (None)
type       : XShortEnumField                     = (36864)

>>> ls(ARP)
hwtype     : XShortField                         = (1)
ptype      : XShortEnumField                     = (2048)
hwlen      : ByteField                           = (6)
plen       : ByteField                           = (4)
op         : ShortEnumField                      = (1)
hwsrc      : ARPSourceMACField                   = (None)
psrc       : SourceIPField                       = (None)
hwdst      : MACField                            = ('00:00:00:00:00:00')
pdst       : IPField                             = ('0.0.0.0')
```

In this task, we have three machines, A, B, and M. We use M as the attacker machine. We would like to cause A to add a fake entry to its ARP cache, such that B's IP address is mapped to M's MAC address. We can check a computer's ARP cache using the following command (here in the `hosta` tab). If you want to look at the ARP cache associated with a specific interface, you can use the `-i` option.

```console
# arp -n
Address     HWtype  HWaddress           Flags Mask  Iface
10.9.0.6    ether   02:42:0a:09:00:06   C           eth0
```

> **Note:** M's MAC address is in the `link/ether` field of `ip link show eth0` on `hostm`.

> **Differs from SEED:** The prompts and the `arp -n` output show this lab's hosts. Your Scapy prints the field types a little differently from the output shown.

There are many ways to conduct an ARP cache poisoning attack. You need to try the following three methods, and report whether each method works or not.

### Task 1.A (using ARP request)

On host M, construct an ARP request packet to map B's IP address to M's MAC address. Send the packet to A and check whether the attack is successful or not.

### Task 1.B (using ARP reply)

On host M, construct an ARP reply packet to map B's IP address to M's MAC address. Send the packet to A and check whether the attack is successful or not. Try the attack under the following two scenarios, and report the results of your attack:

- Scenario 1: B's IP is already in A's cache.
- Scenario 2: B's IP is not in A's cache. You can use the command `arp -d a.b.c.d` to remove the ARP cache entry for the IP address `a.b.c.d`.

### Task 1.C (using ARP gratuitous message)

On host M, construct an ARP gratuitous packet, and use it to map B's IP address to M's MAC address. Please launch the attack under the same two scenarios as those described in Task 1.B.

An ARP gratuitous packet is a special ARP request packet. It is used when a host machine needs to update outdated information on all the other machines' ARP caches. The gratuitous ARP packet has the following characteristics:

- The source and destination IP addresses are the same, and they are the IP address of the host issuing the gratuitous ARP.
- The destination MAC addresses in both the ARP header and the Ethernet header are the broadcast MAC address (`ff:ff:ff:ff:ff:ff`).
- No reply is expected.

> **Check:** the Check passes while `hosta`'s ARP cache maps B's IP address, `10.9.0.6`, to M's MAC address, in an entry that ARP packets made. An entry you add by hand does not pass. Press Check while the entry is in the cache.
