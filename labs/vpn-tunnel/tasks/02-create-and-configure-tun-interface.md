Your VPN tunnel is built on TUN/TAP. In this task you get to know a TUN interface by experiment: you create one, configure it, and then read packets from it and write packets to it.

TUN and TAP are virtual network interfaces, made by kernel drivers entirely in software. A TAP interface (as in network tap) acts like an Ethernet device and carries layer-2 packets, such as Ethernet frames. A TUN interface (as in network tunnel) acts at the network layer and carries layer-3 packets, such as IP packets.

A user-space program is usually attached to the interface. IP packets that the kernel sends to the interface go to the program. IP packets that the program writes to the interface go into the kernel's network stack, as if they had come in from outside through the interface. The program uses the standard `read()` and `write()` system calls to receive and send them. See [Virtual interfaces: TUN and TAP](#concepts-virtual-interfaces-tun-and-tap).

This Python program is the basis of the experiments, and you change it throughout the lab. It is already in `volumes/tun.py`.

```python
#!/usr/bin/env python3

import fcntl
import struct
import os
import time
from scapy.all import *

TUNSETIFF = 0x400454ca
IFF_TUN   = 0x0001
IFF_TAP   = 0x0002
IFF_NO_PI = 0x1000

# Create the tun interface
tun = os.open("/dev/net/tun", os.O_RDWR)
ifr = struct.pack('16sH', b'tun%d', IFF_TUN | IFF_NO_PI)
ifname_bytes  = fcntl.ioctl(tun, TUNSETIFF, ifr)

# Get the interface name
ifname = ifname_bytes.decode('UTF-8')[:16].strip("\x00")
print("Interface Name: {}".format(ifname))

while True:
   time.sleep(10)
```

### Task 2.a: Name of the Interface

1. On Host U, `client`, make the program executable, and run it with root privilege (the `client` tab is a root shell):

   ```console
   // Go to the folder of the programs
   # cd /home/seed/lab/volumes

   // Make the Python program executable
   # chmod a+x tun.py

   // Run the program using the root privilege
   # ./tun.py
   ```

2. After a few seconds the program prints the interface's name, and blocks. Open another shell on `client` (press **+**, then run `seedsh client`), and list all the interfaces:

   ```console
   # ip address
   ```

   You should find an interface called `tun0`.
3. Change `tun.py` so that the interface's name starts with your last name instead of `tun`. If your last name is smith, the prefix is `smith`; if your last name is long, use its first five characters. Run it again, and list the interfaces.

> **Questions:** How does the TUN interface's entry in the `ip address` output differ from `eth0`'s?

### Task 2.b: Set up the TUN Interface

The TUN interface is not usable yet, because it is not configured. It needs two things: an IP address, and to be brought up, because it is still down. These two commands do both (use your interface's name in place of `tun0`):

```
// Assign IP address to the interface
ip addr add 192.168.53.99/24 dev tun0

// Bring up the interface
ip link set dev tun0 up
```


To make life easier, add these two lines to `tun.py`, so that the program configures the interface itself:

```python
os.system("ip addr add 192.168.53.99/24 dev {}".format(ifname))
os.system("ip link set dev {} up".format(ifname))
```

Then run `ip address` again.

> **Questions:** How is the output different from before you configured the interface?

### Task 2.c: Read from the TUN Interface

Whatever comes out of the TUN interface is an IP packet. Cast the data you read from the interface into a Scapy `IP` object, and you can print each field of the packet. Replace the `while` loop in `tun.py` with this one:

```python
while True:
   # Get a packet from the tun interface
   packet = os.read(tun, 2048)
   if packet:
      ip = IP(packet)
      print(ip.summary())
```

> **Note:** Keep `./tun.py` running in the `client` tab, and run `ip address`, `ping` and other commands in a second `client` shell (`seedsh client` in another tab).

1. Run the new `./tun.py` on Host U, and configure the TUN interface.
2. On Host U, `ping` a host in the `192.168.53.0/24` network, and watch what `tun.py` prints.
3. On Host U, `ping` a host in the internal network `192.168.60.0/24`, such as Host V, `192.168.60.5`, and watch `tun.py` again.

> **Questions:** What does `tun.py` print for the first ping? What has happened, and why? Does it print anything for the second ping? Why?

### Task 2.d: Write to the TUN Interface

The TUN interface is a virtual network interface, so whatever a program writes to it reaches the kernel as an IP packet.

Change `tun.py` so that, after it gets a packet from the TUN interface, it builds a new packet from the one it received, and writes the new packet to the TUN interface. How you build the new packet is up to you. This code shows how to write an IP packet to the TUN interface:

```python
# Send out a spoof packet using the tun interface
newip  = IP(src='1.2.3.4', dst=ip.src)
newpkt = newip/ip.payload
os.write(tun, bytes(newpkt))
```

In Scapy, `ICMP in ip` tells whether the packet has an ICMP header. `ip[ICMP].type` is `8` in an echo request and `0` in an echo reply. A reply repeats the request's `id`, its `seq` and its data, which is `ip[ICMP].payload`. `ip.show()` prints all the fields of a packet. Build new headers, and Scapy fills in their checksums; in a header that you copy and change, the old checksum stays, and is wrong.

1. If the packet you get from the TUN interface is an ICMP echo request,
 build the matching echo reply, and write it to the TUN interface. Test it with `ping` from Host U, and check that the code works as expected.
2. Instead of an IP packet, write some arbitrary data to the interface.

> **Questions:** What does `ping` show when your reply comes back? What happens when you write data that is not an IP packet?
