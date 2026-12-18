A TCP RST attack ends an established connection. If users A and B have a telnet session, an attacker can spoof a RST packet from A to B and break it. To succeed, the attacker must build the packet correctly. Here you are on the same LAN as the victims, so you can see their traffic.

Start a telnet session from `user1` to the victim, then break it from your attacker terminal.

**Launching the attack by hand.** Use Scapy. Replace each `@@@@` with the right value. You can read them from `tcpdump` (add `-S` for absolute sequence numbers):

```python
#!/usr/bin/env python3
from scapy.all import *

ip = IP(src="@@@@", dst="@@@@")
tcp = TCP(sport=@@@@, dport=@@@@, flags="R", seq=@@@@)
pkt = ip/tcp
ls(pkt)
send(pkt, verbose=0)
```

**Optional: launching the attack automatically.** Write a program that sniffs the session and builds the RST from what it sees, so every value comes from sniffed packets. Give Scapy's `sniff()` the `iface` argument (`seednet`).
