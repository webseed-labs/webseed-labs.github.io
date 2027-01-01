In this task you try a TAP interface, to get an idea of how it differs from the TUN interfaces you have used.

A TAP interface works much like a TUN interface. The main difference is where the kernel end is hooked: to the IP layer for a TUN interface, to the MAC layer for a TAP interface. So a packet through a TAP interface includes the MAC header, while a packet through a TUN interface includes only the IP header. Besides frames that carry IP packets, a program behind a TAP interface also gets other types of frames, such as ARP frames.

Use only the VPN client, `client`, for this experiment. The code that creates a TAP interface is the same as for a TUN interface, except for the interface type: `IFF_TAP` for TAP, `IFF_TUN` for TUN. The program below leaves out the code that is the same: start from a copy of `tun_client.py` (`cp tun_client.py tap.py`). You configure a TAP interface exactly as you configure a TUN interface.

```python
...

tap = os.open("/dev/net/tun", os.O_RDWR)
ifr = struct.pack('16sH', b'tap%d', IFF_TAP | IFF_NO_PI)
ifname_bytes  = fcntl.ioctl(tap, TUNSETIFF, ifr)
ifname = ifname_bytes.decode('UTF-8')[:16].strip("\x00")
...

while True:
   packet = os.read(tap, 2048)
   if packet:
      ether = Ether(packet)
      print(ether.summary())
```

The program reads from the TAP interface, casts the data to a Scapy `Ether` object, and prints out its fields.

1. Stop `tun_client.py` if it still runs on `client`. Run the program there, and configure the TAP interface.
2. `ping` an IP address in the `192.168.53.0/24` network, and watch what the program prints.

> **Questions:** What does the program print, and why?

To make this more interesting, check each Ethernet frame you get from the TAP interface: if it is an ARP request, build the matching ARP reply and write it to the TAP interface. This sample code does that:

```python
while True:
   packet = os.read(tap, 2048)
   if packet:
      print("--------------------------------")
      ether = Ether(packet)
      print(ether.summary())

      # Send a spoofed ARP response
      FAKE_MAC   = "aa:bb:cc:dd:ee:ff"
      if ARP in ether and ether[ARP].op == 1 :
         arp       = ether[ARP]
         newether  = Ether(dst=ether.src, src=FAKE_MAC)
         newarp    = ARP(psrc=arp.pdst, hwsrc=FAKE_MAC,
                         pdst=arp.psrc, hwdst=ether.src, op=2)
         newpkt     = newether/newarp

         print("***** Fake response: {}".format(newpkt.summary()))
         os.write(tap, bytes(newpkt))
```

Test your TAP program with the `arping` command, on any IP address. It sends an ARP request for that address through the interface you name. If your spoof-arp-reply TAP program works, you get a response. Ctrl+C stops `arping`. For example:


```
arping -I tap0 192.168.53.33
arping -I tap0 1.2.3.4
```

> **Differs from SEED:** SEED's handout reads and writes `tun` in the second snippet; here both snippets use `tap`, the name the first snippet gives the file descriptor.
