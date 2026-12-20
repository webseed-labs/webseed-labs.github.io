The VPN tunnel that you build is based on the TUN/TAP technologies. TUN and TAP are virtual network kernel drivers; they implement network devices that are supported entirely in software. TAP (as in network tap) simulates an Ethernet device and operates with layer-2 packets such as Ethernet frames. TUN (as in network tunnel) simulates a network layer device and operates with layer-3 packets such as IP packets. With TUN/TAP, you can create virtual network interfaces.

A user-space program is usually attached to the TUN/TAP virtual network interface. Packets that the operating system sends via the interface are delivered to the program. Packets that the program sends via the interface are injected into the operating system's network stack. To the operating system, it appears that the packets come from an external source through the virtual interface.

When a program is attached to a TUN/TAP interface, IP packets sent by the kernel to this interface are piped into the program. IP packets that the program writes to the interface are piped into the kernel, as if they came from the outside through this interface. The program can use the standard `read()` and `write()` system calls to receive packets from, or send packets to, the virtual interface.

The objective of this task is to get familiar with the TUN/TAP technology. You will do several experiments to learn its technical details. You will use the following Python program as the basis for the experiments, and modify it throughout this lab. The code is already in `volumes/tun.py`.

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

You run the `./tun.py` program on Host U, which is `client`. Make the program executable, and run it with root privilege (the `client` tab is a root shell):

```
// Make the Python program executable
root@client:/home/seed/lab/volumes# chmod a+x tun.py

// Run the program using the root privilege
root@client:/home/seed/lab/volumes# ./tun.py
```

Once the program is running, it blocks. Open another shell on `client` (`seedsh client` in another tab), and print all the interfaces. Report your observation after running:

```
# ip address
```

You should find an interface called `tun0`. Your job is to change `tun.py` so that, instead of `tun` as the prefix of the interface name, it uses your last name as the prefix. For example, if your last name is smith, use `smith` as the prefix. If your last name is long, you can use the first five characters. Show your results.

### Task 2.b: Set up the TUN Interface

At this point the TUN interface is not usable, because it has not been configured. There are two things to do before it can be used. First, assign an IP address to it. Second, bring it up, because it is still in the down state. These two commands do that:

```
// Assign IP address to the interface
# ip addr add 192.168.53.99/24 dev tun0

// Bring up the interface
# ip link set dev tun0 up
```

To make life easier, you can add these two lines to `tun.py`, so the program configures the interface automatically:

```python
os.system("ip addr add 192.168.53.99/24 dev {}".format(ifname))
os.system("ip link set dev {} up".format(ifname))
```

After running the two commands above, run `ip address` again, and report your observation. How is it different from before running the configuration commands?

### Task 2.c: Read from the TUN Interface

In this task you read from the TUN interface. Whatever comes out of the TUN interface is an IP packet. You can cast the data you receive from the interface into a Scapy `IP` object, and print out each field of the packet. Use the following `while` loop to replace the one in `tun.py`:

```python
while True:
   # Get a packet from the tun interface
   packet = os.read(tun, 2048)
   if packet:
      ip = IP(packet)
      print(ip.summary())
```

Run the revised `./tun.py` on Host U, configure the TUN interface, and then do the following experiments. Describe your observations:

- On Host U, `ping` a host in the `192.168.53.0/24` network. What does the `tun.py` program print out? What has happened? Why?
- On Host U, `ping` a host in the internal network `192.168.60.0/24`. Does `tun.py` print out anything? Why?

### Task 2.d: Write to the TUN Interface

In this task you write to the TUN interface. Since this is a virtual network interface, whatever the application writes to the interface appears in the kernel as an IP packet.

Modify `tun.py`, so that after getting a packet from the TUN interface, it constructs a new packet based on the received packet, and writes the new packet to the TUN interface. How the new packet is constructed is up to you. This code shows an example of how to write an IP packet to the TUN interface:

```python
# Send out a spoof packet using the tun interface
newip  = IP(src='1.2.3.4', dst=ip.src)
newpkt = newip/ip.payload
os.write(tun, bytes(newpkt))
```

Modify the `tun.py` code according to the following requirements:

- After getting a packet from the TUN interface, if this packet is an ICMP echo request packet, construct a corresponding echo reply packet and write it to the TUN interface. Provide evidence to show that the code works as expected.
- Instead of writing an IP packet to the interface, write some arbitrary data to the interface, and report your observation.

> **Differs from SEED:** Run the program in the `client` tab, where you are already root, and use another `client` shell (`seedsh client`) for the `ip address` and `ping` commands. This task has no Check.
