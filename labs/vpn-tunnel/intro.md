### Hosts

The machines are hosts (network namespaces, WebSeed's stand-in for containers), each with a root shell. The network `10.9.0.0/24` plays the Internet. Its gateway is the VM itself, `10.9.0.1`.

- `client` at `10.9.0.5`: the VPN client, also Host U.
- `router` at `10.9.0.11` and `192.168.60.11`: the VPN server and the gateway of the private network `192.168.60.0/24`. IP forwarding is on.
- `host1` at `192.168.60.5` and `host2` at `192.168.60.6`: inside the private network. `host1` is Host V. Both run telnet servers (login `seed`, password `dees`). Their default route is `router`.

For Task 8 there is a second private network, `192.168.50.0/24`. It is already running, beside the first, and its machines are idle until you use them:

- `crouter` at `10.9.0.12` and `192.168.50.12`: its gateway, and Task 8's VPN client. IP forwarding is on.
- `hosta` at `192.168.50.5` and `hostb` at `192.168.50.6`: telnet servers. Their default route is `crouter`.

Inside the hosts, the interfaces are `eth0`, and `eth1` on the private side of `router` and `crouter`. `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them. `host2` and `hostb` have no tab: to use them, or to have a second shell on another host, press **+** and run, for example, `seedsh host2`.
 To watch packets, use `tcpdump` (Task 1 shows how).

### Files

Your file is `tun.py` (Task 2). It is in `~/lab/volumes` in the `seed@VM` tab and in `/home/seed/lab/volumes` on every host, because the hosts share one file system. SEED's `/volumes` is that folder. Edit in `seed@VM`, and run programs as root in the host tabs.

Start your programs with `./` in front of the name: `./tun.py`, `./tun_client.py` and `./tun_server.py`. Python programs that use Scapy take about five seconds to start, because this machine is emulated.

### The Checks

Tasks 4, 5, 7 and 8 have a Check button. A plain route is not a VPN, so each Check tests that your traffic goes through a tunnel. While a Check runs, the routers drop packets they would forward directly between `10.9.0.0/24` and the private networks, then restore forwarding. Your tunnel's traffic is not affected. A Check also needs the VPN client's route to `192.168.60.5` to leave through a TUN interface. Run your client and server programs before you press Check. The Check box at the end of each task says what its Check looks for. Tasks 1, 2, 3, 6 and 9 have no Check.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system. SEED's shells have `.` in `PATH`, so SEED writes `tun.py` where you type `./tun.py`. SEED starts Task 8's machines from a second Compose file (`docker-compose2.yml`), which shares the VPN server and Host V with the first; here both networks run from the start. SEED's `Host1`, `Host2`, `Router`, `VPN_Client`, `HostA` and `HostB` are named `host1`, `host2`, `router`, `client`, `hosta` and `hostb` (`crouter` is Task 8's `VPN_Client`), because host names are lower case here. SEED suggests Wireshark; here you use `tcpdump`. The Check buttons are an extra: SEED has none.
