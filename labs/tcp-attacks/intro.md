### Hosts

The lab's LAN is `10.9.0.0/24`. Your first terminal is the attacker, `10.9.0.1`, which sees all the LAN's traffic, as SEED's attacker container does in host mode. The other machines are hosts (network namespaces, WebSeed's stand-in for containers), each running a telnet server:

- `victim` at `10.9.0.5`
- `user1` at `10.9.0.6`
- `user2` at `10.9.0.7`

The tabs `victim`, `user1` and `user2` give you a root shell on each. `seedsh HOST` opens one in any terminal, and `seedhosts` lists the hosts. Inside them, telnet as `seed`, password `dees`:

```
root@user1:~# telnet 10.9.0.5
```

### Files

Your files are in `~/lab`, including `volumes/synflood.c` for Task 1.2. The hosts share one file system, so a file you create on one is visible on all.

### Watching and sending packets

To watch traffic, run `tcpdump` on the LAN's bridge, `seednet`, from your attacker terminal, for example `sudo tcpdump -i seednet -n tcp port 23`. Scapy programs that sniff should set `iface="seednet"`. Programs that send packets need root, so run them with `sudo`.

### The Checks

Tasks 1 and 4 have a Check button. Each Check looks at the victim's TCP connections and changes nothing. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** the hosts are network namespaces, not containers, and they share one file system. SEED suggests Wireshark to watch the traffic; here you use `tcpdump`. SEED's Task 1.3 (SYN cookies) is left out: this machine's kernel is built without SYN cookies, so the victim never uses them. The Check buttons are an extra: SEED has none.
