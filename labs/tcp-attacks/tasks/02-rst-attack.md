A TCP RST attack ends an established connection. If users A and B have a telnet session, an attacker can spoof a RST packet from A to B and break it. To succeed, the attacker must build the packet correctly: the receiver checks its addresses, ports and sequence number ([Resets](#concepts-resets)). Here you are on the same LAN as the victims, so you can read those values from their traffic.

### Launching the attack by hand

1. In the `seed@VM` tab, watch the telnet traffic. `-S` prints absolute sequence numbers: `sudo tcpdump -i seednet -n -S tcp port 23`.
2. In the `user1` tab, start a telnet session to the victim: `telnet 10.9.0.5`, and log in as `seed`, password `dees`.
3. Write the spoofed RST with Scapy. Replace each `@@@@` in this program with the right value, read from the packets `tcpdump` printed:

   ```python
   #!/usr/bin/env python3
   from scapy.all import *

   ip = IP(src="@@@@", dst="@@@@")
   tcp = TCP(sport=@@@@, dport=@@@@, flags="R", seq=@@@@)
   pkt = ip/tcp
   ls(pkt)
   send(pkt, verbose=0)
   ```

4. Run your program as root, with `sudo python3`, in a second attacker shell. The `+` tab opens one, `seed@VM (2)`, and leaves `tcpdump` running.
5. Look at the telnet session in the `user1` tab.

> **Questions:** What happens to the telnet session? Which packet did you take the RST's sequence number from, and why that one?

### Optional: launching the attack automatically

Write a program that sniffs the session and builds the RST from what it sees, so every value comes from sniffed packets. Give Scapy's `sniff()` the `iface` argument (`seednet`).
