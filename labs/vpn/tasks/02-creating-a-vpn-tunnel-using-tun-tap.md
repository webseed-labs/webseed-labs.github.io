In this task you build the tunnel half of your VPN, with no protection yet: Task 3 adds TLS. Your client and server carry IP packets between their TUN interfaces, and routes send the private network's traffic through them.

TLS/SSL VPNs are built on TUN/TAP, which most modern operating systems have. TUN and TAP are virtual network interfaces, made by kernel drivers entirely in software. A TAP interface (as in network tap) acts like an Ethernet device and carries layer-2 frames. A TUN interface (as in network tunnel) acts at the network layer and carries layer-3 packets, such as IP packets.

A user-space program sits behind the interface. Packets the operating system sends out of the interface go to the program. Packets the program writes to the interface enter the operating system's network stack, as if they had come in from outside through it. The program uses the standard `read()` and `write()` system calls for both.

`vpnclient` and `vpnserver` are the two ends of the tunnel. They talk to each other through sockets, over TCP or UDP; SEED's sample code uses UDP, for simplicity. Each also sits behind a TUN interface, through which it does two things:

- It gets IP packets from its system, and sends them through the tunnel.
- It gets IP packets from the tunnel, and gives them to its system, which forwards them to their destination.

> **Note:** Write your own `vpnclient` and `vpnserver`, as `vpnclient.c` and `vpnserver.c` or in any form you like, and run them as root in the `client` and `server` tabs. `ifconfig` and `route` are installed. Host V is `host-v`, at `192.168.60.5`.

Start from `tun.c`, in your folder. It makes a TUN interface, and prints the packets that come out of it. Read it, and compile it in the `seed@VM` tab:

```
$ cd ~/lab/volumes
$ gcc -o tun tun.c
```

Your two programs need two things more: a socket to the other end of the tunnel, and a loop that waits for the socket and the TUN interface at the same time. [The Guidelines](#task-06-guidelines) in Task 6 show such a loop, with `select()`. The client knows the server's address. The server does not know the client's until the first packet comes: `recvfrom()` tells it who sent the packet.

In the host tabs, go to the folder first: `cd /home/seed/lab/volumes`.

### Step 1: Run the VPN server

Run your VPN server on `server`. A TUN interface appears: `ifconfig -a` shows it. It is `tun0` in most cases, but it can be `tunX`, where `X` is a number. The interface is not configured yet, so give it the address `192.168.53.1`. The server blocks, so run the second command in another shell on `server` (`seedsh server` in another tab):

```
root@server:# ./vpnserver
Run the following command in another window:
root@server:# ifconfig tun0 192.168.53.1/24 up
```

A computer acts only as a host, not as a gateway, unless you configure it to be one. The VPN server forwards packets between the private network and the tunnel, so it must be a gateway, with IP forwarding on. On `server` it is already on; this is the command that turns it on:

```
root@server:# sysctl net.ipv4.ip_forward=1
```

### Step 2: Run the VPN client

Run your VPN client on `client`. It connects to the VPN server, so it needs the server's address, `10.9.0.11`: take it from the command line, or write it into the program. The client blocks too, so configure the `tun0` interface it creates from another shell on `client` (`seedsh client`). Give it the address `192.168.53.5`:

```
root@client:# ./vpnclient
Run the following command in a different window:
root@client:# ifconfig tun0 192.168.53.5/24 up
```

### Step 3: Set up routing on the client and the server

The tunnel is now up, but no traffic uses it until routes on both machines send the intended traffic into it.

1. On `client`, route all packets for the private network, `192.168.60.0/24`, to `tun0`, which passes them through the tunnel. Without this route the private network cannot be reached at all. The `route` command adds the route. This example routes packets for `10.20.30.0/24` to the interface `eth0`:

   ```
   route add -net 10.20.30.0/24 eth0
   ```


   So in the `client` tab, run `route add -net 192.168.60.0/24 tun0` (with your interface's name, if it is not `tun0`).
2. On both `client` and `server`, packets for the `192.168.53.0/24` network must also go to `tun0`. Assigning the `192.168.53.X` address to `tun0` usually adds this route. If it does not, add it with `route`.

When a program stops, its interface goes, and the address and routes with it. To save typing, let your programs run these commands themselves, with `system()`.

### Step 4: Set up routing on Host V

When Host V replies to a packet from Host U, the reply must go to the VPN server, which feeds it into the tunnel towards the other end. Work out which routing entry Host V needs for that. Then look at Host V's routing table, and if no entry there does the job, add one with `route`.

SEED's hint: when Host V receives a packet from Host U through the tunnel, find its source IP address. In the reply, that address becomes the destination, which is what the routing table looks at. So work out the source address of U's packets at V, and set the routing to match.

### Step 5: Test the VPN tunnel

1. Capture the traffic on the client's interfaces: run `tcpdump -i eth0 -n` and `tcpdump -i tun0 -n` in two more shells on `client`.
2. Reach Host V from Host U through the tunnel, with `ping` and `telnet` (login `seed`, password `dees`):

   ```
   root@client:# ping 192.168.60.5
   root@client:# telnet 192.168.60.5
   ```

> **Questions:** Do `ping` and `telnet` both work? Which of the packets you captured are tunnel traffic, and which are not? How does a packet on `tun0` relate to the one that carries it on `eth0`?

### Step 6: Tunnel-breaking test

1. On Host U, `telnet` to Host V, and log in.
2. Keep the `telnet` connection open, and break the VPN tunnel: for example, stop your `vpnclient`.
3. Type something in the `telnet` window.
4. Reconnect the VPN tunnel: start the program again, and redo its configuration from Steps 2 and 3 if it is gone. Then give the `telnet` window up to a minute.

> **Questions:** What happens when you type while the tunnel is down? Once the tunnel is back, is the `telnet` connection broken, or does it resume? Explain why.

> **Differs from SEED:** SEED's `vpnclient` and `vpnserver` samples are not in its repository (see the Lab environment step), so they are not here; `tun.c` is WebSeed's.
 SEED's commands use `192.168.60.101` for Host V; here it is `192.168.60.5`. SEED suggests Wireshark; here you use `tcpdump`.

> **Check:** Check 02 passes when `client` can `ping 192.168.60.5`, the route to `192.168.60.5` on `client` leaves through a TUN interface, and `host-v` itself receives the request. Start your client and server first. While the Check runs, `server` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass. The tunnel may be UDP or TCP, encrypted or not: Task 3 is where the encryption is tested. Leave your client and server running, and do not run your own `ping` until the Check finishes.
