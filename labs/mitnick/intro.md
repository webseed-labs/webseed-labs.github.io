### The lab's machines

The LAN is `10.9.0.0/24`. Your first terminal, `seed@VM`, is the attacker, `10.9.0.1`. It sees all the LAN's traffic, as SEED's attacker container does in host mode. The other machines are hosts (network namespaces, WebSeed's stand-in for containers):

- X-Terminal, `x-terminal`, at `10.9.0.5`
- the trusted server, `trusted`, at `10.9.0.6`

The tabs `x-terminal` and `trusted` give you a root shell on each. `seedsh HOST` opens one in any terminal, and `seedhosts` lists the hosts. Both run an `rsh` server and have the `rsh` client.

### Accounts and files

There is an account called `seed` (password `dees`) on every machine. Switch to it with `su seed`.

Your files are in `~/lab`. In the host terminals the same folder is `/home/seed/lab`.

The machines share one file system. `/tmp` and the `seed` account's home folder, `/home/seed`, are the same on X-Terminal, the trusted server and the attacker. A file in `/tmp` or `/home/seed` is visible everywhere, and so is `.rhosts`.

### Watching and sending packets

To watch traffic, run `tcpdump` on the LAN's bridge, `seednet`, from your attacker terminal, for example `sudo tcpdump -i seednet -n tcp`. Scapy programs that sniff should set `iface="seednet"`. Programs that send packets need root, so run them with `sudo`.

### The rsh programs

The `rsh` command on a modern Linux is normally a link to `ssh`. To recreate the attack, the machines have the old, insecure `rsh-redone` client and server. They are not secure and nobody uses them now; `ssh` replaced them.

### The Checks

Tasks 2 and 3 have a Check button. Because the machines share one file system, the Checks do not accept a file on its own. They also look for proof that X-Terminal's `rsh` server did the work for a spoofed connection: one that claimed to come from the trusted server while nothing in the lab had really opened it. X-Terminal's `rsh` server is started through a small program of WebSeed's that keeps this record where only root can read it. It does not change how `rsh` behaves. The Checks change none of your files. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** the machines are network namespaces, not containers, and they share one file system. X-Terminal's `rsh` server runs through WebSeed's small recording program, for the Checks. X-Terminal also gives up on a silent peer sooner than a normal Linux does (`tcp_orphan_retries` is 3), so one attack does not block the next. SEED stops the trusted server's container; here you mute its network interface instead (Task 1). SEED uses Wireshark; here you use `tcpdump`. The `rsh` client is already installed on the attacker, so SEED's `apt-get` step is not needed. The Check buttons are an extra: SEED has none.
