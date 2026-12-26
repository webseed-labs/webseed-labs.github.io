TCP session hijacking injects malicious content into an existing connection between two victims. In a telnet session, the attacker can inject commands, such as one that deletes an important file. The server runs them as if the user had typed them ([Session hijacking and reverse shells](#concepts-session-hijacking-and-reverse-shells)). Again, you are on the same LAN as the victims.

### Launching the attack by hand

1. In the `seed@VM` tab, watch the telnet traffic: `sudo tcpdump -i seednet -n -S tcp port 23`.
2. In the `user1` tab, start a telnet session to the victim: `telnet 10.9.0.5`, and log in as `seed`, password `dees`.
3. Write the spoofed packet with Scapy, replacing each `@@@@` with the right value. `data` is the command you inject.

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

4. Run your program as root, with `sudo python3`, in a second attacker shell. The `+` tab opens one, `seed@VM (2)`, and leaves `tcpdump` running.
5. Find out whether the server ran your command. A command that creates a file is easy to check: the hosts share one file system, so you can look for the file in any tab.

> **Questions:** How did you choose the sequence and acknowledgement numbers? After the attack, what happens when you type in the telnet session in the `user1` tab, and why?

### Optional: launching the attack automatically

Take every value from sniffed packets, and set `iface` (`seednet`) in `sniff()`.
