A VPN is a private network built on top of a public one. In this lab you build the tunnelling half of a VPN from scratch: a TUN interface, a client and a server that carry IP packets inside UDP, and the routes that steer traffic into the tunnel. The tunnel is not encrypted. The topics are VPNs, the TUN/TAP virtual interface, IP tunnelling and routing.

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell in its own tab. The network `10.9.0.0/24` plays the Internet. Its gateway is the VM itself, `10.9.0.1`.

- `client` at `10.9.0.5`: the VPN client, also Host U.
- `router` at `10.9.0.11` and `192.168.60.11`: the VPN server and the gateway of the private network `192.168.60.0/24`. IP forwarding is on.
- `host1` at `192.168.60.5` and `host2` at `192.168.60.6`: inside the private network. `host1` is Host V. Both run telnet servers (login `seed`, password `dees`). Their default route is `router`.

For Task 8 there is a second private network, `192.168.50.0/24`:

- `crouter` at `10.9.0.12` and `192.168.50.12`: its gateway and VPN client. IP forwarding is on.
- `hosta` at `192.168.50.5` and `hostb` at `192.168.50.6`: telnet servers. Their default route is `crouter`.

`seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

Your file is `tun.py` (Task 2). It is in `~/lab/volumes` in the `seed@VM` tab and in `/home/seed/lab/volumes` on every host, because the hosts share one file system. SEED's `/volumes` is that folder. Edit in `seed@VM`, and run programs as root in the host tabs. Python programs that use Scapy take about five seconds to start, because this machine is emulated.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's shells have `.` in `PATH`, so SEED writes `tun.py` where you must type `./tun.py` (this also holds for `tun_client.py` and `tun_server.py`). SEED's Compose file for Task 8 (`docker-compose2.yml`) shares the VPN server and Host V with the first, so both networks are already running, and the machines for Task 8 are idle until you use them. SEED's `Host1`, `Host2`, `Router`, `VPN_Client`, `HostA` and `HostB` are named `host1`, `host2`, `router`, `client`, `hosta` and `hostb` (`crouter` is Task 8's `VPN_Client`), because host names are lower case here. Use `tcpdump` where SEED suggests Wireshark.
>
> A plain route is not a VPN, so Checks for Tasks 4, 5, 7 and 8 test that your traffic goes through a tunnel. While a Check runs, the routers drop packets they would forward directly between `10.9.0.0/24` and the private networks, then restore forwarding. Your tunnel's traffic is not affected. A Check also needs the first machine's route for `192.168.60.0/24` to leave through a TUN interface. Tasks 1, 2, 3, 6 and 9 have no Check.
