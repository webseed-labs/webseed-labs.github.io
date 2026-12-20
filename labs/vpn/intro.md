A Virtual Private Network (VPN) creates a private scope of communication, or a secure extension of a private network, across an insecure network such as the Internet. VPNs can be built on IPSec or on TLS/SSL. In this lab you build a simple TLS/SSL VPN for Linux, which you call `miniVPN`, in C. It is simple, but it has the essential elements of a VPN. The topics are virtual private networks, TUN/TAP and IP tunnelling, routing, public-key cryptography, PKI and X.509 certificates, TLS/SSL programming and authentication.

It is a good idea to finish the PKI and TLS labs first. If you only want the tunnelling half of a VPN, without the cryptography, use the VPN Tunneling Lab instead.

The machines are hosts (network namespaces, WebSeed's stand-in for virtual machines), each with a root shell in its own tab. The network `10.9.0.0/24` plays the Internet. Its gateway is the VM itself, `10.9.0.1`.

- `client` at `10.9.0.5`: the VPN client, also Host U.
- `client2` at `10.9.0.6`: a second VPN client, for Task 6.
- `server` at `10.9.0.11` and `192.168.60.11`: the VPN server and the gateway of the private network `192.168.60.0/24`. IP forwarding is on.
- `host-v` at `192.168.60.5`: Host V, inside the private network. It runs a telnet server (login `seed`, password `dees`). Its default route is `server`.

`seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them.

Your files are in `~/lab/volumes` in the `seed@VM` tab, and in `/home/seed/lab/volumes` on every host, because the hosts share one file system. Edit and compile in `seed@VM` (`gcc` and the OpenSSL headers are installed: link with `-lssl -lcrypto`), and run your programs as root in the host tabs. The folder holds SEED's sample programs from the Guidelines (`hostname.c`, `login.c` and `pipe.c`).

> **Differs from SEED:** The hosts are network namespaces, not VirtualBox VMs, and they share one file system. There is nothing to configure: the lab is already running. SEED's sample programs `vpnclient`, `vpnserver`, `tlsclient` and `tlsserver` are on SEED's lab website, not in its repository, so they are not here: you write your programs from scratch, with the OpenSSL and TUN/TAP chapters of the SEED book. Use `tcpdump` where SEED suggests Wireshark. SEED's submission and demonstration section and its checklist are left out.
>
> A plain route is not a VPN, so Checks 02 and 03 test that your traffic goes through a tunnel. While a Check runs, `server` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, then restores forwarding. Your tunnel's traffic is not affected. A Check also needs `client`'s route for `192.168.60.5` to leave through a TUN interface, and `host-v` must see the ping itself. Tasks 1, 4, 5 and 6 have no Check.
