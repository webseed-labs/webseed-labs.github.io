With the trusted server "brought down", you can impersonate it and try to start an `rsh` session with X-Terminal. `rsh` runs on top of TCP, so first you need a TCP connection between the trusted server and X-Terminal; then you run `rsh` inside it.

One difficulty in the Mitnick attack is predicting TCP sequence numbers. It was possible then because they were not randomised. Modern systems randomise them, as a countermeasure against TCP session hijacking, so prediction is not feasible ([Predictable sequence numbers](#concepts-predictable-sequence-numbers)). To simulate the original situation, you may sniff packets and read the sequence numbers instead of guessing them.

**Restriction.** To simulate the original attack as closely as possible, you cannot use every field in the sniffed packets, because Mitnick could not sniff at all. Your attack programs may use only these fields from captured packets:

- **The TCP sequence number field.** This does not include the acknowledgment field.
- **The TCP flag field.** It tells you the type of each captured TCP packet. Mitnick knew what types of packet X-Terminal sent, because they are part of the three-way handshake, so this field is allowed, to simplify the task.
- **All the length fields:** IP header length, IP total length and TCP header length. Mitnick knew exactly what their values were, so they are allowed, to simplify the task.

**The behaviour of rsh.** To spoof an `rsh` session, you need to understand how `rsh` behaves. Capture a real session and study it before you launch the attack:

1. If you muted the trusted server in Task 1, bring it back with `ip link set eth0 up` in the `trusted` tab.
2. In the `seed@VM` tab, capture the packets on `seednet`: `sudo tcpdump -i seednet -n tcp`.
3. Start an `rsh` session from the trusted server to X-Terminal, as `seed` in the `trusted` tab (`su seed` first):

   ```
   // On the trusted server
   $ rsh 10.9.0.5 date
   ```

4. Mute the trusted server again (`ip link set eth0 down`) before you attack.

This is the packet trace of such a session. `10.9.0.6` is the trusted server and `10.9.0.5` is X-Terminal. A packet with no TCP data does not show `Len`.

```
# The first connection
   SRC IP    DEST IP   TCP Header
1  10.9.0.6  10.9.0.5  1023 -> 514 [SYN] Seq=778933536
2  10.9.0.5  10.9.0.6  514 -> 1023 [SYN,ACK] Seq=10879102 Ack=778933537
3  10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933537 Ack=10879103
4  10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933537 Ack=10879103 Len=20
                       RSH Session Establishment
                       Data: 1022\x00seed\x00seed\x00date\x00
5  10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879103 Ack=778933557

# The second connection
6  10.9.0.5  10.9.0.6  1023 -> 1022 [SYN] Seq=3920611526
7  10.9.0.6  10.9.0.5  1022 -> 1023 [SYN,ACK] Seq=3958269143 Ack=3920611527
8  10.9.0.5  10.9.0.6  1023 -> 1022 [ACK] Seq=3920611527 Ack=3958269144

# Going back to the first connection
9  10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879103 Ack=778933557 Len=1
                       Data: \x00
10 10.9.0.6  10.9.0.5  1023 -> 514 [ACK] Seq=778933557 Ack=10879104
11 10.9.0.5  10.9.0.6  514 -> 1023 [ACK] Seq=10879104 Ack=778933557 Len=29
                       Data: Sun Feb 16 13:41:17 EST 2020
```

An `rsh` session has two TCP connections. Host A (the client) starts the first. An `rshd` process on host B listens for connection requests on port 514. Packets 1 to 3 are the three-way handshake. Once the connection is up, the client sends `rsh` data (user IDs and the command) to host B (packet 4). `rshd` checks the user, and if the user is allowed, starts a separate TCP connection to the client.

The second connection carries error messages. In the trace there was no error, so it was never used, but it must be set up or `rshd` will not continue. Packets 6 to 8 are its three-way handshake.

Once the second connection is up, host B sends a zero byte to the client on the first connection, and host A acknowledges it. Then `rshd` on host B runs the command from the client, and sends the output back on the first connection. SEED divides the attack into two sub-tasks, one for each connection.

> **Questions:** Which packets of the trace must the attacker send as the trusted server? Which values in them depend on packets that Mitnick could not see?

### Task 2.1: Spoof the first TCP connection

The attacker starts the first TCP connection with a spoofed SYN packet. X-Terminal answers the SYN with a SYN+ACK to the trusted server. The server has been brought down, so it does not reset the connection. The attacker is on the same network, so it can sniff the packet and get the sequence number.

Run your programs in the `seed@VM` tab, with `sudo`. To watch X-Terminal's packets meanwhile, run `tcpdump -i eth0 -n tcp` in the `x-terminal` tab.

**Step 1: Spoof a SYN packet.** Write a program that spoofs a SYN packet from the trusted server to X-Terminal (packet 1 in the trace). The flag field of the TCP header holds six standard TCP code bits. In Scapy you set and test them like this:

```python
# 'U': URG bit
# 'A': ACK bit
# 'P': PSH bit
# 'R': RST bit
# 'S': SYN bit
# 'F': FIN bit

tcp = TCP()

# Set the SYN and ACK bits
tcp.flags = "SA"

# Check whether the SYN and ACK are the only bits set
if tcp.flags == "SA":

# Check whether the SYN and ACK bits are set
if 'S' in tcp.flags and 'A' in tcp.flags:
```

The source port of the SYN packet must be `1023`. With a different port, `rsh` resets the connection after it is established. If this step works, `tcpdump` shows a SYN+ACK packet leave X-Terminal (packet 2 in the trace).

**Step 2: Respond to the SYN+ACK packet.** After X-Terminal sends the SYN+ACK, the trusted server must send an ACK packet to complete the three-way handshake (packet 3 in the trace). Its acknowledgment number must be `S+1`, where `S` is the sequence number in the SYN+ACK.

In the real attack, Mitnick could not see the SYN+ACK because it went to the trusted server, not to him. That is why he had to guess the sequence number. In this lab you may get it by sniffing.

Write a sniff-and-spoof program with Scapy and run it on the attacker's machine. Here is a skeleton. Keep to the restriction above.

```python
#!/usr/bin/python3
from scapy.all import *

x_ip      = "10.9.0.5"  # X-Terminal
x_port    = 514         # Port number used by X-Terminal

srv_ip    = "10.9.0.6"  # The trusted server
srv_port  = 1023        # Port number used by the trusted server

# Add 1 to the sequence number used in the spoofed SYN
seq_num     = 0x1000 + 1


def spoof(pkt):
  global seq_num   # We will update this global variable in the function

  old_ip  = pkt[IP]
  old_tcp = pkt[TCP]

  # Print out debugging information
  tcp_len = old_ip.len - old_ip.ihl*4 - old_tcp.dataofs*4  # TCP data length
  print("{}:{} -> {}:{}  Flags={} Len={}".format(old_ip.src, old_tcp.sport,
                         old_ip.dst, old_tcp.dport, old_tcp.flags, tcp_len))

  # Construct the IP header of the response
  ip = IP(src=srv_ip, dst=x_ip)

  # Check whether it is a SYN+ACK packet or not;
  #   if it is, spoof an ACK packet

  # ... Add code here ...

myFilter = 'tcp'   # You need to make the filter more specific
sniff(iface='seednet', filter=myFilter, prn=spoof)
```

**Step 3: Spoof the rsh data packet.** Once the connection is up, the attacker sends `rsh` data to X-Terminal. Its structure is:

```
[port number]\x00[uid_client]\x00[uid_server]\x00[your command]\x00
```

The data has four parts: a port number, the client's user ID, the server's user ID and a command. X-Terminal uses the port number for the second connection (Task 2.2). Both user IDs are `seed` here. A zero byte separates the four fields, and another ends the data. This example tells X-Terminal that you will listen on port 9090 for the second connection, and that the command to run is `touch /tmp/xyz`:

```python
data = '9090\x00seed\x00seed\x00touch /tmp/xyz\x00'
send(IP()/TCP()/data, verbose=0)
```

Change the sniff-and-spoof program from Step 2 so that it sends an `rsh` data packet to X-Terminal (packet 4 in the trace). If this step works, `tcpdump` shows X-Terminal starting a TCP connection to port `9090` of the trusted server, the port in your `rsh` data.

> **Questions:** Did the `touch` command run on X-Terminal? Why, or why not?

### Task 2.2: Spoof the second TCP connection

After the first connection is up, X-Terminal starts the second. `rshd` uses it to send error messages. Your attack does not use it, but if it is not set up, `rshd` stops without running your command. So use spoofing to help X-Terminal and the trusted server finish setting it up.

1. Write another sniff-and-spoof program. It sniffs the TCP traffic going to port 9090 of the trusted server (assuming you used `9090` in Task 2.1). When it sees a SYN packet, it answers with a SYN+ACK packet. Packet 7 in the trace is an example.
2. Remove an old `/tmp/xyz` before you try again, so you can see the new one appear: `rm -f /tmp/xyz`.
3. Run this program while you repeat the attack of Task 2.1.
4. If both connections are set up, `rshd` runs the command in the `rsh` data. Look in the `/tmp` folder, with `ls -l /tmp/xyz`: is `/tmp/xyz` there, and does its timestamp match the present time?

> **Differs from SEED:** `tcpdump` replaces Wireshark, and the sniffing interface is `seednet`. X-Terminal gives up on a silent peer sooner than a normal Linux does (`tcp_orphan_retries` is 3), so a finished attack does not block the next one on the same ports.

> **Check:** the Check passes when `/tmp/xyz` exists, belongs to `seed`, is newer than this lab session, and X-Terminal's `rsh` server made it for a spoofed connection from the trusted server, `10.9.0.6`. Because the machines share one file system, a file that anyone could create is not enough: the Check also needs X-Terminal's `rsh` server to have run the command that made it. An `rsh` session that a real machine opens, from the trusted server or from the attacker, does not count.
