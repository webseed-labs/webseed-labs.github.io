DNS (Domain Name System) is the Internet's phone book; it translates host names to IP addresses (and vice versa). This translation is through DNS resolution, which happens behind the scenes. The resolution process involves many name servers, including root servers, TLD servers, and final domain servers. These name servers form the entire DNS system, which is an essential infrastructure for the Internet.

To help you understand how these name servers work together to form the infrastructure, you will create a miniature DNS system called *DNS in a Box*. As suggested by its name, the entire DNS system, which consists of multiple name servers, runs inside a single machine. Even though this system is small, it has all the essential elements of a real DNS infrastructure. By building such a system, you will have a deeper understanding of how DNS actually works. Although this lab is not a security lab, it is the basis for several SEED labs. This lab covers the following topics:

- DNS and how it works
- The DNS query process
- Root and TLD servers

## Lab setup

You will build a simplified DNS infrastructure. You start with a small one, and then gradually make it bigger. The first DNS system consists of four name servers, each one representing a specific role in the DNS infrastructure. In the real world, these name servers are on different networks, but in this lab, for the sake of simplicity, they are on the same network, `10.9.0.0/24`. The purposes of the four name servers are:

- Local DNS server `local-dns`, `10.9.0.53`: conducts the DNS resolution process for other computers.
- Root server `root-server`, `10.9.0.30`: a name server serving the root zone.
- `edu` server `edu-server`, `10.9.0.60`: a name server serving the `edu` zone, a Top Level Domain (TLD).
- `example.edu` server `example-edu`, `10.9.0.65`: a name server serving the `example.edu` zone.

Each name server is BIND 9, a host (a network namespace) with its own tab and its own `/etc/bind` folder. Except for the local DNS server, all the name servers have the same two files, `named.conf` and `named.conf.options`; each has its own zone files, and its own `named.conf.seedlabs`, which `named.conf` includes. The local DNS server has `named.conf`, `named.conf.options`, an empty hint file `root.hints`, and a `named.conf.default-zones` that points to that hint file. Your first tab, `seed@VM`, is the VM at `10.9.0.1`: the handout's "VM (outside of the container)", where you run `dig`.

All the name servers are already running, with the configuration that SEED gives you at the start. Your job in each task is to make the changes the task describes.

> **Differs from SEED:** SEED runs the name servers in Docker containers, which you rebuild with `docker-compose` after each change. Here they are hosts, started when the lab starts, and there is nothing to rebuild.
>
> - Each host's `/etc/bind` is its own folder. In a host's tab it is `/etc/bind`; in the `seed@VM` tab the same files are in `/etc/netns/<host>/bind` (use `sudo`). Your changes stay when you stop and start the lab.
> - After you change a zone file or `root.hints`, run `rndc reload` in that host's tab. After you add a `zone` entry to `named.conf` or `named.conf.seedlabs`, run `rndc reconfig`. If a server stops, start it again in its tab with `named -c /etc/bind/named.conf` (SEED's containers run `service named start`).
> - The hosts' names are `example-edu`, `edu-server`, `root-server` and `local-dns` (SEED's container names are `example-edu-10.9.0.65` and so on). `seedsh HOST` opens a tab's shell anywhere, and `seedhosts` lists the hosts.
> - Each server keeps its working directory, dump file (`rndc dumpdb -cache` writes `/etc/bind/dump.db`), pid file and session key in its own `/etc/bind`, so the four servers do not share them. The options file has no `dnssec-enable` (BIND 9.20 has dropped it; validation is off with `dnssec-validation no`) and no IPv6. The local DNS server also allows recursion for every client, which SEED's older BIND did by default.
> - The local DNS server's hint file is `/etc/bind/root.hints`, not `/usr/share/dns/root.hints`.
> - This machine has no Internet. Real name servers, such as the ones of `com` and `net` in the root zone, cannot be reached, so a name that needs them (`www.example.com`, `www.example.net`, `www.syr.edu`) gets `SERVFAIL` from your local DNS server. The same goes for looking up real name servers with `dig <name> NS`: do that on your own computer.
