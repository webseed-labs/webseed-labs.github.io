In this task you send each IP packet from the TUN interface to another computer, inside the UDP payload of a new IP packet. Putting the original packet inside a new one like this is IP tunnelling (see [Encapsulation: a packet inside a packet](#concepts-encapsulation-a-packet-inside-a-packet)). A tunnel is standard client/server programming, and can be built on TCP or UDP; here you use UDP.

### The server program `tun_server.py`

`tun_server.py` runs on the VPN server, `router`. It is a standard UDP server program: it listens on port `9090` and prints whatever it receives. It assumes that the UDP payload is an IP packet, so it casts the payload to a Scapy `IP` object, and prints the source and destination addresses of the enclosed packet.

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

Save it as `tun_server.py` in `~/lab/volumes`, and make it executable with `chmod a+x tun_server.py`, as you did `tun.py` in Task 2.a.

### The client program `tun_client.py`

Rename your TUN program, `tun.py`, to `tun_client.py` (`mv tun.py tun_client.py`). Sending data to another computer over UDP is standard socket programming. Replace the `while` loop in the program with the following. Replace `SERVER_IP` and `SERVER_PORT` with the IP address and port of the server program on the VPN server: `10.9.0.11` and `9090`.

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

### Testing

> **Note:** `client` and `router` are the VPN client and server, and both tabs are root shells. In each, go to the programs' folder first: `cd /home/seed/lab/volumes`.

1. Run `./tun_server.py` in the `router` tab.
2. Run `./tun_client.py` in the `client` tab.
3. In a second `client` shell (`seedsh client`), `ping` any IP address in the `192.168.53.0/24` network, and watch what the server prints.
4. `ping` Host V, `192.168.60.5`, and see whether the ICMP packets reach the VPN server through the tunnel.

> **Questions:** What does the VPN server print for the first ping, and why? Do Host V's pings go through the tunnel? If not, what is the problem?

Your goal is to reach the hosts in the private network `192.168.60.0/24` through the tunnel, so the pings to Host V must go through it. That is a job for routing: packets for the `192.168.60.0/24` network must be routed to the TUN interface, and so to `tun_client.py`. This command shows how to add an entry to the routing table:

```
ip route add <network> dev <interface> via <router ip>
```


A TUN interface has your program behind it, not a router, so leave out `via <router ip>`.

Add the route on `client`. Like the interface, it goes away when `tun_client.py` stops, so once the command works, add it to the program too, as in Task 2.b. Then
 `ping` an IP address in `192.168.60.0/24` again, and check that `tun_server.py` receives the ICMP packets through the tunnel.
