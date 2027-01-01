VPNs are often used to bypass firewalls. In this task you use VPNs to bypass the ingress firewall, then the egress firewall. OpenVPN is a powerful tool for this, but here you use SSH, often called the poor man's VPN (see [VPNs over SSH](#concepts-vpns-over-ssh)). Some of SSH's default settings must change on the server before it allows VPNs. These are the changes in `/etc/ssh/sshd_config`, and they are already made in `hosta` and `hostb`:

```
PermitRootLogin yes
PermitTunnel    yes
```

### Task 3.1: Bypassing Ingress Firewall

This `ssh` command creates a VPN tunnel from a client to a server. It creates a TUN interface, `tun0`, on the VPN client and on the server, and joins the two TUN interfaces with an encrypted TCP connection. Each zero in the option `0:0` means `tun0`. [The SSH manual](https://man.openbsd.org/ssh) explains the `-w` option in detail.

```
ssh -w 0:0 root@<VPN Server's IP>
```

Creating TUN interfaces needs root privilege, so you need root on both ends of the tunnel. That is why you run the command as root, and log in to the root account on the server. The command only creates the tunnel: both ends need more configuration. This improved command includes some of it. Here the server is `hostb`:

```console
# ssh -w 0:0 root@192.168.20.99 \
      -o "PermitLocalCommand=yes" \
      -o "LocalCommand= ip addr add 192.168.53.88/24 dev tun0 && \
                        ip link set tun0 up" \
      -o "RemoteCommand=ip addr add 192.168.53.99/24 dev tun0 && \
                        ip link set tun0 up"
root@192.168.20.99's password:     <- Password: dees
```

The `LocalCommand` entry is the command that runs on the VPN client. It configures the client's TUN interface: it gives the interface the address `192.168.53.88/24` and brings it up. The `RemoteCommand` entry is the command that runs on the VPN server, and configures the server's TUN interface. This configuration is not complete: more is still needed.

Packets go into the tunnel only if a route sends them to `tun0`. `ip route` lists a host's routes. These commands change them, here with made-up addresses:

```
// Packets to this network go into tun0
ip route replace 172.16.5.0/24 dev tun0

// Packets to this one host go to the router 10.1.1.1
ip route add 172.16.5.7 via 10.1.1.1

// Which way does a packet to this host go?
ip route get 172.16.5.8

```

`replace` also works when the network has a route already, as `192.168.20.0/24` has on `hosta`; `add` then fails with `File exists`. A route to one host wins over a route to its network.

#### Lab task

1. Create a VPN tunnel between `A` and `B`, with `B` as the VPN server: run the improved command on `hosta`. After the password it prints nothing and keeps running: leave it, and open another shell on `hosta` (**+**, then `seedsh hosta`). There, `ping 192.168.53.99` gets replies when the tunnel works.
2. Do all the configuration the tunnel still needs. Follow a packet from `hosta` to `hostb1`, then the reply: which route does each machine on the way use? Then follow the SSH connection itself, which goes to `192.168.20.99`: if its packets are sent into the tunnel that they carry, the tunnel stops.
3. Start `tcpdump` on the machines whose traffic you want to see. On `router`, it also shows a packet that went the wrong way.
4. From `hosta`, telnet to `B`, `B1` and `B2` (`hostb`, `hostb1` and `hostb2`) through the tunnel. `B`'s address in the tunnel is `192.168.53.99`.

> **Note:** To start again, press Ctrl+C in the tab where `ssh` runs. `tun0` goes, and so do the routes through it. If you replaced `hosta`'s route to the internal network, put it back before you run `ssh` again: `ip route add 192.168.20.0/24 via 10.8.0.11`.

> **Questions:** In your capture, what do the tunnel's packets look like as they cross the router? Why does the firewall not block them?

### Task 3.2: Bypassing Egress Firewall

Now use a VPN to bypass the egress firewall. The router blocks three external websites, so the hosts on `192.168.20.0/24` cannot reach them. Your goal is the same as in Task 2, but with a VPN in place of dynamic port forwarding. Create the tunnel as in Task 3.1, but this time `B` is the VPN client and `A` the VPN server.

There is a problem to solve first. A packet from the VPN client goes through the tunnel to the VPN server with the source IP address `192.168.53.88`, as set up above. The VPN server sends it on to the Internet's gateway, and the website's reply comes back to that gateway. But the gateway knows nothing about the `192.168.53.0/24` network: you made it up for your TUN interfaces. So the gateway has no route to it, and no idea that the packet should go to the VPN server. The reply from the website is dropped.

To solve this, set up your own NAT server on the VPN server. Then, as packets from `192.168.53.88` go out, their source IP address is always replaced with the IP address of the VPN server, `A` (`10.8.0.99`). This command creates a NAT server on the VPN server's `eth0` interface:

```console
# iptables -t nat -A POSTROUTING -j MASQUERADE -o eth0
```

#### Lab task

1. Press Check now: it tests Task 3.1. When it has passed, stop that tunnel with Ctrl+C. Both tunnels use `tun0`, so while the first one runs, the second fails with `Tunnel device open failed`.
2. Create a VPN tunnel between `B` and `A`, with `A` as the VPN server: run this command on `hostb`.

   ```console
   # ssh -w 0:0 root@10.8.0.99 \
         -o "PermitLocalCommand=yes" \
         -o "LocalCommand= ip addr add 192.168.53.88/24 dev tun0 && \
                           ip link set tun0 up" \
         -o "RemoteCommand=ip addr add 192.168.53.99/24 dev tun0 && \
                           ip link set tun0 up"
   ```

3. Set up NAT on `hosta`, and do the rest of the configuration the tunnel needs. Make it work for `hostb` first. Then follow the packets of `hostb1` and `hostb2`, which send everything to `router`, and the replies to them. `router` drops a TCP packet that comes in on `eth0` for a connection it has not seen start.
4. Start `tcpdump` on the machines whose traffic you want to see.
5. Reach
 the blocked websites through the tunnel from `B`, `B1` and `B2`, with `curl`.

> **Questions:** In your capture, which source address do the requests carry when they leave `hosta` for the website? Why does the firewall not block the tunnel's packets?

> **Differs from SEED:** In SEED's VM, the packet goes out through VirtualBox's NAT server. Here the same thing happens at the VM, which is the Internet's gateway (`10.8.0.1`) and serves the stand-in web sites.

> **Check:** the Check tests Task 3.1. It passes when `hosta`'s route to `192.168.20.5` leaves through a TUN interface, `hosta` gets `hostb1`'s telnet login prompt, and `hostb1` sees the connection arrive from an address that is not on `10.8.0.0/24`. It also needs the router's ingress firewall to still stop `hosta1` from reaching `hostb1`'s telnet server directly. Keep the tunnel running when you press Check.
