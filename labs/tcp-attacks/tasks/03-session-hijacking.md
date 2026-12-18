TCP session hijacking injects malicious content into an existing connection between two victims. If the connection is a telnet session, the attacker can inject commands, such as one that deletes an important file, and the server runs them. Your goal is to make the telnet server run a command of yours, injected into a session between `user1` and the victim. Again, you are on the same LAN.

**Launching the attack by hand.** Use Scapy, replacing each `@@@@` with the right value:

```python
#!/usr/bin/env python3
from scapy.all import *

ip = IP(src="@@@@", dst="@@@@")
tcp = TCP(sport=@@@@, dport=@@@@, flags="A", seq=@@@@, ack=@@@@)
data = "@@@@"
pkt = ip/tcp/data
ls(pkt)
send(pkt, verbose=0)
```

**Optional: launching the attack automatically.** Take every value from sniffed packets, and set `iface` (`seednet`) in `sniff()`.
