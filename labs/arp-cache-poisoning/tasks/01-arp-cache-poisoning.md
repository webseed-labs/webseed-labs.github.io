In this task you forge ARP packets on M so that A maps B's IP address to M's MAC address. A then sends M the packets it means for B. This is the first half of a man-in-the-middle (MITM) attack; Tasks 2 and 3 add the rest.

Scapy builds the packets. This skeleton, in `/home/seed/lab/arp_attack.py`, sends one ARP packet:

```python
#!/usr/bin/env python3
from scapy.all import *

E = Ether()
A = ARP()
A.op = 1     # 1 for ARP request; 2 for ARP reply

pkt = E/A
sendp(pkt)
```

Set the fields your packet needs. `ls(ARP)` and `ls(Ether)` list the fields of each class. A field you leave unset takes the default in the third column:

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

To see whether an attack worked, look at A's ARP cache: run `arp -n` in the `hosta` tab. (`-i` and an interface name show one interface's entries.)

```console
# arp -n
Address     HWtype  HWaddress           Flags Mask  Iface
10.9.0.6    ether   02:42:0a:09:00:06   C           eth0
```

> **Note:** M's MAC address is in the `link/ether` field of `ip link show eth0` on `hostm`.

> **Differs from SEED:** The prompts and the `arp -n` output show this lab's hosts. Your Scapy prints the field types a little differently from the output shown.

Try the three methods below, and note whether each one poisons A's cache.

### Task 1.A (using ARP request)

On M, build an ARP request that maps B's IP address to M's MAC address. Send it to A, then check A's cache.

### Task 1.B (using ARP reply)

On M, build an ARP reply that maps B's IP address to M's MAC address, and send it to A. Try it in two scenarios:

- Scenario 1: B's IP address is already in A's cache.
- Scenario 2: B's IP address is not in A's cache. To remove it, run `arp -d 10.9.0.6` in the `hosta` tab.

### Task 1.C (using ARP gratuitous message)

On M, build a gratuitous ARP packet that maps B's IP address to M's MAC address. Try it in the same two scenarios as Task 1.B.

A gratuitous ARP packet is a special ARP request. A host broadcasts one, unasked, to update every other host's cache with its own address. It has three marks:

- The source and destination IP addresses are the same: the address of the host that sends it.
- The destination MAC address, in both the ARP header and the Ethernet header, is the broadcast address (`ff:ff:ff:ff:ff:ff`).
- No reply is expected.

> **Questions:** Which methods poisoned A's cache, and in which scenarios? What does that tell you about the ARP messages these Linux hosts accept? Compare your answer with [Why ARP trusts anyone](#concepts-why-arp-trusts-anyone).

> **Check:** the Check passes while `hosta`'s ARP cache maps B's IP address, `10.9.0.6`, to M's MAC address, in an entry that ARP packets made. An entry you add by hand does not pass. Press Check while the entry is in the cache.
