In this task you do a simple experiment with the TAP interface, so you can get some idea of this type of interface. A TAP interface works in a way that is quite similar to the TUN interface. The main difference is that the kernel end of the TUN interface is hooked to the IP layer, while the kernel end of the TAP interface is hooked to the MAC layer. Therefore, the packet going through the TAP interface includes the MAC header, while the packet going through the TUN interface only includes the IP header. Other than getting the frames containing IP packets, applications that use the TAP interface can also get other types of frames, such as ARP frames.

You use the following program for the experiment, and only use the VPN client (`client`; either lab setup is fine). The code for creating the TUN interface and TAP interface is quite similar; the only difference is the interface type. For TAP interfaces, use `IFF_TAP`, while for TUN, use `IFF_TUN`. The rest of the code is the same, so it is not included in the following. The way to configure a TAP interface is exactly the same as the way to configure a TUN interface.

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

The code above simply reads from the TAP interface. It then casts the data to a Scapy `Ether` object, and prints out all its fields. Try to `ping` an IP address in the `192.168.53.0/24` network; report and explain your observations.

To make this more interesting, once you get an Ethernet frame from the TAP interface, you can check whether it is an ARP request; if it is, generate a corresponding ARP reply and write it to the TAP interface. Sample code is provided in the following:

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

To test your TAP program, you can run the `arping` command on any IP address. This command sends out an ARP request for the specified IP address via the specified interface. If your spoof-arp-reply TAP program works, you should get a response. See these examples:

```
arping -I tap0 192.168.53.33
arping -I tap0 1.2.3.4
```

> **Differs from SEED:** SEED's handout reads and writes `tun` in the second snippet; here both snippets use `tap`, the name the first snippet gives the file descriptor. Run the program in the `client` tab. This task has no Check.
