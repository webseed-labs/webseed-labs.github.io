### Hosts

The first DNS system consists of four name servers, each one representing a specific role in the DNS infrastructure. In the real world, these name servers are on different networks, but in this lab, for the sake of simplicity, they are on the same network, `10.9.0.0/24`. The purposes of the four name servers are:

- Local DNS server `local-dns`, `10.9.0.53`: conducts the DNS resolution process for other computers.
- Root server `root-server`, `10.9.0.30`: a name server serving the root zone.
- `edu` server `edu-server`, `10.9.0.60`: a name server serving the `edu` zone, a Top Level Domain (TLD).
- `example.edu` server `example-edu`, `10.9.0.65`: a name server serving the `example.edu` zone.

Each name server is BIND 9, on a host (a network namespace) with a root shell in its own tab. `seedsh HOST` opens a host's shell from any terminal, and `seedhosts` lists the hosts. Your first tab, `seed@VM`, is the VM at `10.9.0.1`: the handout's "VM (outside of the container)", where you run `dig`.

### Configuration files

Each name server has its own `/etc/bind` folder. Except for the local DNS server, all the name servers have the same two files, `named.conf` and `named.conf.options`; each has its own zone files, and its own `named.conf.seedlabs`, which `named.conf` includes. The local DNS server has `named.conf`, `named.conf.options`, an empty hint file `root.hints`, and a `named.conf.default-zones` that points to that hint file.

In a host's tab, its folder is `/etc/bind`. In the `seed@VM` tab, the same files are in `/etc/netns/<host>/bind` (use `sudo`). Your changes stay when you stop and start the lab.

Each server keeps its working directory, dump file, pid file and session key in its own `/etc/bind`, so the four servers do not share them. `rndc dumpdb -cache` writes a server's cache to `/etc/bind/dump.db`.

### Reloading a server

All the name servers are already running, with the configuration that SEED gives you at the start. Your job in each task is to make the changes the task describes, and then make the server load them. In that server's tab:

- After you change a zone file or `root.hints`, run `rndc reload`.
- After you add a `zone` entry to `named.conf` or `named.conf.seedlabs`, run `rndc reconfig`.
- If a server stops, start it again with `named -c /etc/bind/named.conf`.

### No Internet

This machine has no Internet. Real name servers, such as the ones of `com` and `net` in the root zone, cannot be reached, so a name that needs them (`www.example.com`, `www.example.net`, `www.syr.edu`) gets `SERVFAIL` from your local DNS server. Where a task asks you to look up real name servers with `dig <name> NS`, do that on your own computer.

### The Checks

Tasks 1, 2, 4, 5 and 6 have a Check button. Each Check sends DNS queries with `dig` from the VM, as the handout does, and never reads your files. Checks 5 and 6 also empty the local DNS server's cache, and read it back with `rndc dumpdb -cache`, which replaces its `/etc/bind/dump.db`. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED runs the name servers in Docker containers, which you rebuild with `docker-compose` after each change. Here they are hosts, started when the lab starts, and there is nothing to rebuild: you reload a server instead. SEED's containers start BIND with `service named start`.
>
> - SEED's container names are `example-edu-10.9.0.65` and so on. The hosts here are `example-edu`, `edu-server`, `root-server` and `local-dns`.
> - SEED's servers keep their working directory and dump file in `/var/cache/bind`. Here each server keeps them, and its pid file and session key, in its own `/etc/bind`. The options files have no `dnssec-enable` (BIND 9.20 has dropped it; validation is off with `dnssec-validation no`) and no IPv6. The local DNS server also allows recursion for every client, which SEED's older BIND did by default.
> - The local DNS server's hint file is `/etc/bind/root.hints`, not `/usr/share/dns/root.hints`.
> - SEED's VM and containers can reach the Internet; this machine cannot.
> - The Check buttons are an extra: SEED has none.
