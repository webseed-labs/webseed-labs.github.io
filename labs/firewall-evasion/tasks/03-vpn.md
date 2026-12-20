VPN is often used to bypass firewalls. In this task, we will use VPN to bypass ingress and egress firewalls. OpenVPN is a powerful tool that we can use, but in this task, we will simply use SSH, which is often called the poor man's VPN. We need to change some default SSH settings on the server to allow VPN creation. The changes made in `/etc/ssh/sshd_config` are listed in the following. They are already enabled in `hosta` and `hostb`.

```
PermitRootLogin yes
PermitTunnel    yes
```

## Task 3.1: Bypassing Ingress Firewall

To create a VPN tunnel from a client to a server, we run the following `ssh` command. This command creates a TUN interface `tun0` on the VPN client and server machines, and then connects these two TUN interfaces using an encrypted TCP connection. Both zeros in option `0:0` mean `tun0`. A detailed explanation of the `-w` option can be found in the manual of SSH.

```
# ssh -w 0:0 root@<VPN Server's IP>
```

It should also be noted that creating TUN interfaces requires the root privilege, so we need to have the root privilege on both ends of the tunnel. That is why we run it inside the root account, and also SSH into the root account on the server. The above command only creates a tunnel; further configuration is needed on both ends of the tunnel. The following improved command includes some of the configuration commands:

```
# ssh -w 0:0 root@<VPN Server's IP> \
      -o "PermitLocalCommand=yes" \
      -o "LocalCommand= ip addr add 192.168.53.88/24 dev tun0 && \
                        ip link set tun0 up" \
      -o "RemoteCommand=ip addr add 192.168.53.99/24 dev tun0 && \
                        ip link set tun0 up"
root@<VPN Server's IP> password: ****     <- Password: dees
```

The `LocalCommand` entry specifies the command running on the VPN client side. It configures the client-side TUN interface: assigning the `192.168.53.88/24` address to the interface and bringing it up. The `RemoteCommand` entry specifies the command running on the VPN server side. It configures the server-side TUN interface. The configuration is incomplete, and further configuration is still needed.

### Lab task

Please create a VPN tunnel between `A` and `B`, with `B` being the VPN server. Then conduct all the necessary configuration. Once everything is set up, please demonstrate that you can telnet to `B`, `B1` and `B2` from the outside network. Please capture the packet trace, and explain why the packets are not blocked by the firewall.

> **Differs from SEED:** Use `tcpdump`. **Check 03** passes when `hosta`'s route to `192.168.20.5` leaves through a TUN interface, `hosta` gets `hostb1`'s telnet login prompt, and `hostb1` sees the connection arrive from an address that is not on `10.8.0.0/24`. It also needs the router's ingress firewall to still stop `hosta1` from reaching `hostb1`'s telnet server directly. Keep the tunnel running when you click Check.

## Task 3.2: Bypassing Egress Firewall

In this task, we will use VPN to bypass the egress firewall. In our setup, we have blocked three external websites, so the hosts on `192.168.20.0/24` cannot access these websites. The objective of this task is to use the VPN tunnelling technique to bypass these rules. This objective is the same as that of Task 2, except that this time we use VPN, instead of dynamic port forwarding. The command for creating VPN tunnels is similar to that in Task 3.1. In this task, we use `B` as the VPN client and `A` as the VPN server.

It should be noted that when a packet generated on the VPN client is sent to the VPN server via the tunnel, the source IP address of the packet will be `192.168.53.88` according to our setup. When this packet goes out, it goes to the Internet's gateway, where the reply packet will come back. This is where the problem comes up: the gateway knows nothing about the `192.168.53.0/24` network, because this is the one that we create internally for our TUN interface, and it has no idea how to route to this network, much less knowing that the packet should be given to the VPN server. As a result, the reply packet from the web site will be dropped.

To solve this problem, we will set up our own NAT server on the VPN server, so when packets from `192.168.53.88` go out, their source IP addresses are always replaced by the VPN server `A`'s IP address (`10.8.0.99`). We can use the following command to create a NAT server on the `eth0` interface of the VPN server.

```
# iptables -t nat -A POSTROUTING -j MASQUERADE -o eth0
```

### Lab task

Please set up a VPN tunnel between `B` and `A`, with `A` being the VPN server. Please demonstrate that you can use this VPN tunnel to successfully reach the blocked websites from hosts `B`, `B1` and `B2`. Please capture the packet trace, and explain why the packets are not blocked by the firewall.

> **Differs from SEED:** In SEED's VM, the packet goes out through VirtualBox's NAT server. Here the same thing happens at the VM, which is the Internet's gateway (`10.8.0.1`) and serves the stand-in web sites. This task has no Check.
