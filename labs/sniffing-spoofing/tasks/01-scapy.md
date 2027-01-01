In these tasks you sniff and spoof packets with Scapy, on the attacker, in the `seed@VM` tab. Most sniffing and spoofing tools do one fixed job. Scapy is a Python library: a tool on its own, and a building block for tools you write.

A Scapy program is a Python program that imports all of Scapy's modules at its start. Run it as root, because spoofing packets needs root. Scapy takes about five seconds to start here. Go to your files with `cd ~/lab`, and save this program there as `mycode.py`, with `nano mycode.py`:

```python
#!/usr/bin/env python3

from scapy.all import *

a = IP()
a.show()
```

Then run it, in either of these ways:

```
$ sudo python3 mycode.py
###[ IP ]###
  version   = 4
  ihl       = None
  ...

$ chmod a+x mycode.py
$ sudo ./mycode.py
```

Python's interactive mode runs your code one line at a time, which is handier when you change it often in an experiment:

```
$ sudo python3
>>> from scapy.all import *
>>> a = IP()
>>> a.show()
###[ IP ]###
  version   = 4
  ihl       = None
  ...
```

### Task 1.1: Sniffing packets

Wireshark is the most popular sniffer, and easy to use, but hard to build other tools on. Here you sniff from a Python program instead. The sample `~/lab/sniffer.py` sniffs ICMP packets on the `seednet` interface:

```python
#!/usr/bin/env python3
from scapy.all import *

def print_pkt(pkt):
  pkt.show()

pkt = sniff(iface='seednet', filter='icmp', prn=print_pkt)
```

To sniff on several interfaces, give `iface` a list:

```python
iface=['seednet', 'seed0']
```

#### Task 1.1A

Scapy calls the callback function `print_pkt()` for each packet it captures, and `print_pkt()` prints the packet. Run the sniffer with root privilege, then without, in the `seed@VM` tab, from `~/lab`:

1. Start the sniffer with root privilege:

   ```
   $ chmod a+x sniffer.py
   $ sudo ./sniffer.py
   ```

2. In the `hosta` tab, run `ping 10.9.0.6` to make some ICMP traffic, and watch what the sniffer prints. Stop both with Ctrl+C.
3. Start the sniffer again without root: `./sniffer.py`.

> **Questions:** What happens when you run the sniffer without root? Why?

#### Task 1.1B

A sniffer usually wants only some kinds of packet, and a filter picks them. Scapy's filters use the BPF (Berkeley Packet Filter) syntax: [Capture filters](#concepts-capture-filters) sums it up, and [its manual](https://www.tcpdump.org/manpages/pcap-filter.7.html) lists every word. Set each of these filters in turn, in `sniffer.py`'s `filter`, and run the sniffer with it:

- Only ICMP packets.
- Any TCP packet from a particular IP address with destination port 23. `telnet 10.9.0.6`, in the `hosta` tab, makes such traffic.
- Packets from or to a particular subnet. Pick any subnet, such as `128.230.0.0/16`, but not the one the VM is on, `10.9.0.0/24`. `ping 128.230.0.1`, in the `hosta` tab, makes such traffic: no machine answers, but the requests cross the LAN.

### Task 1.2: Spoofing ICMP packets

Scapy can set any field of an IP packet to any value. Here you use it to send ICMP echo requests with a source IP address of your choosing to another machine on the LAN. If the receiver accepts a request, it sends an echo reply to that spoofed address. This code spoofs an ICMP packet:

```
>>> from scapy.all import *
>>> a = IP()
>>> a.dst = '10.9.0.5'
>>> b = ICMP()
>>> p = a/b
>>> send(p)
.
Sent 1 packets.
```

> **Differs from SEED:** SEED's sample sends to `10.0.2.3`, an address on its own VM network. Here it sends to `10.9.0.5`, which is `hosta`.

`a = IP()` creates an object of the IP class, which has an attribute for each field of the IP header. `ls(a)` or `ls(IP)` lists the attributes and their values, as do `a.show()` and `IP.show()`. `a.dst = '10.9.0.5'` sets the destination IP address. A field you do not set takes a default value:

```
>>> ls(a)
version    : BitField (4 bits)       = 4               (4)
ihl        : BitField (4 bits)       = None            (None)
tos        : XByteField              = 0               (0)
len        : ShortField              = None            (None)
id         : ShortField              = 1               (1)
flags      : FlagsField (3 bits)     = <Flag 0 ()>     (<Flag 0 ()>)
frag       : BitField (13 bits)      = 0               (0)
ttl        : ByteField               = 64              (64)
proto      : ByteEnumField           = 0               (0)
chksum     : XShortField             = None            (None)
src        : SourceIPField           = '127.0.0.1'     (None)
dst        : DestIPField             = '127.0.0.1'     (None)
options    : PacketListField         = []              ([])
```

`b = ICMP()` creates an ICMP object, whose type is echo request by default. `p = a/b` stacks `a` and `b` into a new object. The IP class overloads `/`, so here it does not divide: it adds `b` as the payload of `a` and changes `a`'s fields to match. The result is an ICMP packet, which `send()` sends.

1. In the `hosta` tab, run `tcpdump -i eth0 -n icmp` to watch the ICMP packets that reach `hosta`.
2. In the `seed@VM` tab, change the sample code so that the packet's source IP address is one you choose, and send it.
3. Look at `hosta`'s `tcpdump` output.

> **Questions:** Did `hosta` accept your spoofed request? Which lines of the `tcpdump` output tell you, and where did the reply go?

### Task 1.3: Traceroute

Here you write your own `traceroute`: a Scapy tool that estimates the distance from the VM to a destination, in routers. It uses the IP header's Time-To-Live (TTL) field:

1. Send a packet (of any type) to the destination with its TTL set to 1. The first router drops it and sends you an ICMP error message: the time to live has been exceeded. That message gives you the first router's IP address.
2. Send another packet with TTL 2, to get the second router's address.
3. Raise the TTL by one each round, until your packet reaches the destination.

The result is only an estimate: in theory the packets need not all take the same route, though over a short time they may. This code is one round of the procedure:

```python
a = IP()
a.dst = '192.168.60.5'
a.ttl = 3
b = ICMP()
send(a/b)
```

There are two ways to do the rounds, and either is fine:

- By hand: open another terminal with **+** and run `sudo tcpdump -i seednet -n icmp` in it. Change the TTL each round, and note each IP address from what `tcpdump` shows.
- In a loop, if you know Python well. `r = sr1(a/b, timeout=2)` sends a packet as `send()` does and returns the first answer, or `None` if none comes. `r.src` is the address the answer came from.

> **Note:** `192.168.60.5` is the host `remote`, behind the host `router`.

> **Differs from SEED:** SEED's sample sends to `1.2.3.4`, on the real Internet. This machine has no Internet, so the sample sends to `remote` instead.

> **Questions:** How many routers are there between the VM and `192.168.60.5`? Which packet told you each one's address?

### Task 1.4: Sniffing and-then spoofing

Now combine sniffing and spoofing in one sniff-and-then-spoof program, written with Scapy. It needs two machines on the same LAN: the VM and the user machine `hosta`.

From `hosta`, you `ping` an IP address X, which sends an ICMP echo request. If X is alive, `ping` gets an echo reply and prints it. Your program runs on the VM and watches the LAN by sniffing. Whenever it sees an ICMP echo request, whatever the target IP address, it sends an echo reply at once, by spoofing. So `ping` always gets a reply, and X seems alive whether it is or not.

An echo reply carries the same identifier (`id`), sequence number (`seq`) and data as its request: that is how `ping` matches them. Your callback function can read any field that `pkt.show()` prints: `pkt[IP].src`, `pkt[ICMP].type`, and `pkt[Raw].load` for the data.

1. Write the program, start it in the `seed@VM` tab, and leave it running.
2. In the `hosta` tab, `ping` each of these three IP addresses in turn:

   ```
   root@hosta:~# ping 1.2.3.4     # a non-existing host on the Internet
   root@hosta:~# ping 10.9.0.99   # a non-existing host on the LAN
   root@hosta:~# ping 8.8.8.8     # an existing host on the Internet
   ```

To explain what you see, you need a little about routing and ARP. `hosta` sends a packet straight to a machine on its own LAN, and gives any other packet to a router. Either way, it first needs the MAC address of the machine it hands the packet to. It asks for it with a broadcast ARP request, which only that machine answers. This command shows the router `hosta` uses for a destination, after `via`:

```
root@hosta:~# ip route get 1.2.3.4
```

> **Questions:** Which of the three pings get replies, and which replies come from your program? Explain each result, with what `ip route get` shows and what you know of ARP.

> **Differs from SEED:** SEED's `8.8.8.8` is a host on the real Internet. Here it is an address of the attacker, which answers pings as that host does.

> **Check:** the Check tests Task 1.4. It runs `ping -c 2` from `hosta` to `1.2.3.4` while your program is running, and passes when the pings get replies. First it confirms that only a forged reply can pass: it fails if `1.2.3.4` is an address of any machine, if the attacker forwards packets, if any machine has firewall or NAT rules, or if `hosta` has fixed neighbour entries or a changed route to `1.2.3.4`. It cannot tell whether your program is Scapy or C, and it only tests `1.2.3.4`: do all three pings yourself. Start your program before you press Check, and leave it running.
