#!/usr/bin/env python3
# From SEED's Task 1.1.
# WebSeed: the interface is seednet, the LAN's bridge, where SEED has br-<id>.
from scapy.all import *

def print_pkt(pkt):
  pkt.show()

pkt = sniff(iface='seednet', filter='icmp', prn=print_pkt)
