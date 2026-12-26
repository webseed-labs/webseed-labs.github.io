### The machines

The LAN is `10.9.0.0/24`. The machines are hosts (network namespaces, WebSeed's stand-in for containers). The first three each have a root shell in their own tab:

- `user` at `10.9.0.5`, the victim. Its DNS server is `10.9.0.53`.
- `local-server` at `10.9.0.53`, the local DNS server (BIND 9), the target of the cache poisoning attack.
- `attacker-ns` at `10.9.0.153`, the attacker's name server, which hosts the attacker's zones.
- `router` at `10.9.0.11`, which joins the LAN to the outside network `10.8.0.0/24` (its address there is `10.8.0.11`).

Your first terminal, `seed@VM`, is the attacker, at `10.9.0.1` on the LAN (and `10.8.0.1` on the outside network). `seedsh HOST` opens a shell in any host from any terminal, and `seedhosts` lists them. Programs that sniff or spoof need root, so run them with `sudo`.

### Files and tools

Your file is `dns_sniff_spoof.py`, in `~/lab/volumes` in the `seed@VM` tab (`/home/seed/lab/volumes` on every host, because the hosts share one file system). It is SEED's sample code; see the Guideline in Task 1. The interface for Scapy is `seednet`, the LAN's bridge. To watch traffic, run `tcpdump` in the `seed@VM` tab, for example `sudo tcpdump -i seednet -n udp port 53`.

A Python program that uses Scapy takes about five seconds to start, because this machine is emulated.

In the `local-server` and `attacker-ns` tabs, `/etc/bind` is that server's folder, which holds its configuration and zone files. In other tabs, the folders are `/srv/local-server` and `/srv/attacker-ns`.

### The stand-in Internet

This machine has no Internet, so one host, `internet` (`10.8.0.20`, on the outside network), stands in for the Internet's name servers. It answers as the root server (`10.8.0.20`), the `com` and `net` servers (`10.8.0.21`, `10.8.0.22`), and the servers of `example.com` (`10.8.0.23`) and `example.net` (`10.8.0.24`). The local DNS server's root hints point to this root server, so a lookup follows the real chain of delegations. The official address of `www.example.com` is `93.184.216.34`.

### Summary of the DNS configuration

**Local DNS server.** The machine `local-server` runs the BIND 9 DNS server. BIND 9 gets its configuration from the primary configuration file, `/etc/bind/named.conf`. That file usually holds several `include` entries: the actual configuration is in the included files. One of them, `/etc/bind/named.conf.options`, is where the actual configuration is set.

- *Simplification.* DNS servers now randomize the source port number of their DNS queries, which makes the attacks much more difficult. Many DNS servers still use a predictable source port number, though. For simplicity, this lab's configuration file fixes the source port number to `33333`.
- *Turning off DNSSEC.* DNSSEC protects against spoofing attacks on DNS servers. To show how the attacks work without it, the configuration file turns that protection off.
- *DNS cache.* During the attack, you inspect the DNS cache on the local DNS server with these two commands. The first dumps the content of the cache to the file `/var/cache/bind/dump.db`, and the second clears the cache. Run them in the `local-server` tab; `rndc` there needs no key option.

```console
# rndc dumpdb -cache    // Dump the cache to the specified file
# rndc flush            // Flush the DNS cache
```

- *Forwarding the `attacker32.com` zone.* The local DNS server has a forward zone for the `attacker32.com` domain. A query for a name in it is forwarded to the domain's name server, on the attacker's name server machine. The zone entry is in the `named.conf` file:

```
zone "attacker32.com" {
    type forward;
    forwarders {
        10.9.0.153;
    };
};
```

**User machine.** The machine `user` (`10.9.0.5`) already uses `10.9.0.53` as its local DNS server. That server is the first `nameserver` entry in its resolver configuration file (`/etc/resolv.conf`), so it is the primary DNS server.

**Attacker's name server.** The attacker's name server hosts two zones: the attacker's legitimate zone `attacker32.com`, and the fake `example.com` zone. They are configured in `/etc/bind/named.conf`:

```
zone "attacker32.com" {
        type master;
        file "/etc/bind/zone_attacker32.com";
};

zone "example.com" {
        type master;
        file "/etc/bind/zone_example.com";
};
```

### Testing the DNS setup

In the `user` tab, run these commands to make sure that the lab setup is correct.

**Get the IP address of `ns.attacker32.com`.** For this `dig` command, the local DNS server forwards the request to the attacker's name server, because of the `forward` zone entry in its configuration file. So the answer should come from the attacker's name server's zone file, `zone_attacker32.com`. If it does not, your setup has issues.

```
root@user:~# dig ns.attacker32.com
```

**Get the IP address of `www.example.com`.** Two name servers now host the `example.com` domain: the domain's official name server, and the attacker's name server. Query each, with these two commands in the `user` tab, and compare their answers.

```
// Send the query to our local DNS server, which will send the query
// to example.com's official name server.
root@user:~# dig www.example.com

// Send the query directly to ns.attacker32.com
root@user:~# dig @ns.attacker32.com www.example.com
```

Nobody is going to ask `ns.attacker32.com` for the IP address of `www.example.com`: they ask the `example.com` domain's official name server. The DNS cache poisoning attack aims to make the victims ask `ns.attacker32.com` instead. If your attack succeeds, the first `dig` command, the one without the `@` option, gets the fake result from the attacker, not the authentic one from the domain's legitimate name server.

> **Note:** A lookup may now and then return `SERVFAIL`, because the fixed source port can be busy for a moment. Run `dig` again.

### The Checks

Tasks 1, 2 and 3 have a Check button. A Check passes only if a spoofed reply, not a changed server or network, changed the answer. So each Check first makes sure that:

- the DNS servers on `local-server` and `internet` are the ones the lab started, with the lab's configuration files, unchanged, and have not been reloaded since;
- the firewall rules, routes and addresses of `local-server`, `router` and `internet` are as the lab made them, and for Check 1, `user`'s network too.

If something has changed, the Check's hint says what. No Check flushes the local DNS server's cache. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** The hosts are network namespaces, not containers, and they share one file system; SEED's `local-dns-server` is `local-server` and its `attacker-ns` is the same. The attacker is the VM itself (SEED's host-mode attacker), so there is no need to copy programs into a container, and SEED's `br-<id>` interface is `seednet`. The guest has no Internet, so the Internet's name servers are stand-ins, on the host `internet`. BIND 9.20 (Debian 13) replaces BIND 9.16: its configuration has no `dnssec-enable` option (DNSSEC validation is off with `dnssec-validation no`), the fixed source port is still accepted (BIND warns about it), and the server has no IPv6. In SEED's `named.conf` files, `/etc/bind` holds the zone files; here they are in `/srv/<host>`. The Check buttons are an extra: SEED has none.
