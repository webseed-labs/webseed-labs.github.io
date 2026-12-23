Many tools can do sniffing and spoofing, but most of them only provide fixed functions. Scapy is different: you can use it as a tool, and as a building block to construct other sniffing and spoofing tools, that is, you can integrate Scapy into your own program. In this set of tasks, you use Scapy for each task.

To use Scapy, write a Python program and run it with Python. You run it as root, because spoofing packets needs root. At the beginning of the program, import all Scapy's modules:

```python
#!/usr/bin/env python3

from scapy.all import *

a = IP()
a.show()
```

```
$ sudo python3 mycode.py
###[ IP ]###
  version   = 4
  ihl       = None
  ...

$ chmod a+x mycode.py
$ sudo ./mycode.py
```

You can also use Python's interactive mode and run your program one line at a time. This is more convenient when you change your code often in an experiment:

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

Wireshark is the most popular sniffing tool, and it is easy to use, but it is difficult to use as a building block for other tools. Use Scapy for that. The objective of this task is to learn how to sniff packets in Python programs with Scapy. A sample program is in `~/lab/sniffer.py`:

```python
#!/usr/bin/env python3
from scapy.all import *

def print_pkt(pkt):
  pkt.show()

pkt = sniff(iface='seednet', filter='icmp', prn=print_pkt)
```

The program sniffs packets on the `seednet` interface. To sniff on several interfaces, put them in a list and assign it to `iface`:

```python
iface=['seednet', 'seed0']
```

#### Task 1.1A

For each captured packet, the callback function `print_pkt()` is invoked. This function prints some information about the packet. Run the program with root privilege and show that you can capture packets. After that, run the program again, but without root privilege. Describe and explain your observations.

```
$ chmod a+x sniffer.py

// Run the program with root privilege
$ sudo ./sniffer.py

// Run the program without root privilege
$ ./sniffer.py
```

#### Task 1.1B

Usually, when we sniff packets, we are only interested in certain types of packets. We can do that by setting filters in sniffing. Scapy's filters use the BPF (Berkeley Packet Filter) syntax; you can find the BPF manual on the Internet. Set the following filters and show your sniffer program again (each filter is set separately):

- Capture only the ICMP packets.
- Capture any TCP packet that comes from a particular IP and with a destination port number 23.
- Capture packets that come from or go to a particular subnet. You can pick any subnet, such as `128.230.0.0/16`; you should not pick the subnet that your VM is attached to.

### Task 1.2: Spoofing ICMP packets

As a packet spoofing tool, Scapy allows you to set the fields of IP packets to arbitrary values. The objective of this task is to spoof IP packets with an arbitrary source IP address. You spoof ICMP echo request packets, and send them to another machine on the same network. Use `tcpdump` to observe whether your request is accepted by the receiver. If it is accepted, an echo reply packet is sent to the spoofed IP address. The following code is an example of how to spoof an ICMP packet:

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

In the code above, the line `a = IP()` creates an IP object from the IP class; a class attribute is defined for each IP header field. You can use `ls(a)` or `ls(IP)` to see all the attribute names and values. You can also use `a.show()` and `IP.show()` to do the same. The line `a.dst = '10.9.0.5'` shows how to set the destination IP address field. If a field is not set, a default value is used.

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

The line `b = ICMP()` creates an ICMP object. The default type is echo request. In the line `p = a/b`, you stack `a` and `b` together to form a new object. The `/` operator is overloaded by the IP class, so it no longer represents division; instead, it means adding `b` as the payload field of `a` and modifying the fields of `a` accordingly. As a result, you get a new object that represents an ICMP packet. You can now send this packet using `send()`. Make any necessary change to the sample code, and then show that you can spoof an ICMP echo request packet with an arbitrary source IP address.

### Task 1.3: Traceroute

The objective of this task is to use Scapy to estimate the distance, in terms of the number of routers, between your VM and a selected destination. This is basically what the `traceroute` tool does. In this task, you write your own tool. The idea is straightforward: send a packet (any type) to the destination, with its Time-To-Live (TTL) field set to 1 first. This packet is dropped by the first router, which sends you an ICMP error message that tells you the time-to-live has been exceeded. That is how you get the IP address of the first router. You then increase your TTL field to 2, send another packet, and get the IP address of the second router. You repeat this procedure until your packet finally reaches the destination. This experiment only gets an estimated result, because in theory, not all these packets take the same route (but in practice, they may within a short period of time). The following code shows one round in the procedure:

```python
a = IP()
a.dst = '192.168.60.5'
a.ttl = 3
b = ICMP()
send(a/b)
```

If you are an experienced Python programmer, you can write your tool to perform the entire procedure automatically. If you are new to Python programming, you can do it by manually changing the TTL field in each round, and record the IP address based on your observation from `tcpdump`. Either way is acceptable, as long as you get the result.

> **Note:** `192.168.60.5` is the host `remote`, behind the host `router`.

> **Differs from SEED:** SEED's sample sends to `1.2.3.4`, on the real Internet. This machine has no Internet, so the sample sends to `remote` instead.

### Task 1.4: Sniffing and-then spoofing

In this task, you combine the sniffing and spoofing techniques to implement the following sniff-and-then-spoof program. You need two machines on the same LAN: the VM and the user machine `hosta`. From `hosta`, you `ping` an IP X. This generates an ICMP echo request packet. If X is alive, the `ping` program receives an echo reply, and prints out the response. Your sniff-and-then-spoof program runs on the VM, which monitors the LAN through packet sniffing. Whenever it sees an ICMP echo request, regardless of what the target IP address is, your program should immediately send out an echo reply using the packet spoofing technique. Therefore, regardless of whether machine X is alive or not, the `ping` program always receives a reply, indicating that X is alive. You need to use Scapy to do this task. In your report, you need to provide evidence to demonstrate that your technique works.

In your experiment, you should `ping` the following three IP addresses from `hosta`. Report your observation and explain the results.

```
root@hosta:~# ping 1.2.3.4     # a non-existing host on the Internet
root@hosta:~# ping 10.9.0.99   # a non-existing host on the LAN
root@hosta:~# ping 8.8.8.8     # an existing host on the Internet
```

**Hint:** You need to understand how the ARP protocol works in order to correctly explain your observation. You also need to know a little bit about routing. The following command helps you find the router for a specified destination:

```
root@hosta:~# ip route get 1.2.3.4
```

> **Differs from SEED:** SEED's `8.8.8.8` is a host on the real Internet. Here it is an address of the attacker, which answers pings as that host does.

> **Check:** the Check tests Task 1.4. It runs `ping -c 2` from `hosta` to `1.2.3.4` while your program is running, and passes when the pings get replies. First it confirms that only a forged reply can pass: it fails if `1.2.3.4` is an address of any machine, if the attacker forwards packets, if any machine has firewall or NAT rules, or if `hosta` has fixed neighbour entries or a changed route to `1.2.3.4`. It cannot tell whether your program is Scapy or C, and it only tests `1.2.3.4`: do all three pings for your report. Start your program before you press Check, and leave it running.
