In this task you put the IP packet received from the TUN interface into the UDP payload of a new IP packet, and send it to another computer. Namely, you place the original packet inside a new packet. This is called IP tunnelling. The tunnel implementation is standard client/server programming. It can be built on top of TCP or UDP. In this task you use UDP: you put an IP packet inside the payload of a UDP packet.

**The server program `tun_server.py`.** You run `./tun_server.py` on the VPN server (`router`). This is a standard UDP server program. It listens on port `9090` and prints out whatever it receives. The program assumes that the data in the UDP payload is an IP packet, so it casts the payload to a Scapy `IP` object, and prints the source and destination addresses of the enclosed IP packet.

```python
#!/usr/bin/env python3

from scapy.all import *

IP_A = "0.0.0.0"
PORT = 9090

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind((IP_A, PORT))

while True:
   data, (ip, port) = sock.recvfrom(2048)
   print("{}:{} --> {}:{}".format(ip, port, IP_A, PORT))
   pkt = IP(data)
   print("   Inside: {} --> {}".format(pkt.src, pkt.dst))
```

**Implement the client program `tun_client.py`.** First, modify the TUN program `tun.py`: rename it, and call it `tun_client.py`. Sending data to another computer over UDP is standard socket programming. Replace the `while` loop in the program with the following. Replace `SERVER_IP` and `SERVER_PORT` with the actual IP address and port number of the server program running on the VPN server.

```python
# Create UDP socket
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

while True:
   # Get a packet from the tun interface
   packet = os.read(tun, 2048)
   if packet:
      # Send the packet via the tunnel
      sock.sendto(packet, (SERVER_IP, SERVER_PORT))
```

**Testing.** Run `./tun_server.py` on the VPN server, and then run `./tun_client.py` on Host U. To test whether the tunnel works, `ping` any IP address in the `192.168.53.0/24` network. What is printed out on the VPN server? Why?

Your ultimate goal is to access the hosts inside the private network `192.168.60.0/24` using the tunnel. `ping` Host V, and see whether the ICMP packet is sent to the VPN server through the tunnel. If not, what are the problems? You need to solve this problem, so the `ping` packet is sent through the tunnel. This is done through routing: packets going to the `192.168.60.0/24` network should be routed to the TUN interface and be given to the `tun_client.py` program. This command shows how to add an entry to the routing table:

```console
# ip route add <network> dev <interface> via <router ip>
```

Provide proof to demonstrate that when you `ping` an IP address in the `192.168.60.0/24` network, the ICMP packets are received by `tun_server.py` through the tunnel.

> **Note:** `client` and `router` are the VPN client and server. Run `./tun_server.py` in the `router` tab and `./tun_client.py` in the `client` tab; both are root shells. Run `ping` in a second `client` shell (`seedsh client`).
