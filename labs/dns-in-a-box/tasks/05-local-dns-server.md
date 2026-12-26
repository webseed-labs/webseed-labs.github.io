When a computer needs the IP address of a host name (or the reverse), it asks a helper, called the local DNS server (it need not be local). The local DNS server does the whole DNS resolution, then sends the result back to the computer. Here you set up the local DNS server, on the `local-dns` host.

### The root hint file

If the local DNS server cannot find the answer in its cache, it gets it from outside name servers, one step at a time, starting from the root server. So it needs to know the IP addresses of the root servers.

BIND's configuration file, `/etc/bind/named.conf`, includes `/etc/bind/named.conf.default-zones`, which has an entry for the root zone. The entry names a hint file for the root zone, and that file is how the local DNS server knows the root servers' IP addresses. SEED's entry is:

```
zone "." {
	type hint;
	file "/usr/share/dns/root.hints";
};
```

> **Note:** On `local-dns`, the zone entry in `/etc/bind/named.conf.default-zones` names `/etc/bind/root.hints`, the empty file, not `/usr/share/dns/root.hints` as above.

The root hint file lists the name servers for the root zone (the real root zone has 13), with their IPv4 and IPv6 addresses. This is a snippet of the real file:

```
.                        3600000      NS    A.ROOT-SERVERS.NET.
A.ROOT-SERVERS.NET.      3600000      A     198.41.0.4
A.ROOT-SERVERS.NET.      3600000      AAAA  2001:503:ba3e::2:30
...
```

1. In the `local-dns` tab, add records to the empty file `/etc/bind/root.hints`, so that your local DNS server uses your root server instead of the real ones.
2. Run `rndc reload`, so that the server loads your changes.

### Testing

From your VM, in the `seed@VM` tab, send these DNS queries to the local DNS server, whose IP address is `10.9.0.53`:

```
$ dig @10.9.0.53 www.example.edu
$ dig @10.9.0.53 www.example.com
$ dig @10.9.0.53 www.example.net
$ dig @10.9.0.53 www.syr.edu
$ dig @10.9.0.53 www.xyz.<TLD registered with your root server>
$ dig @10.9.0.53 www.xyz.<TLD not registered with your root server>
```

> **Note:** This machine has no Internet, so the real servers that your root server points to (such as `a.gtld-servers.net`) cannot be reached: a name that needs one, such as `www.example.com`, gets `SERVFAIL`.

> **Questions:** What does the local DNS server reply for each name, and why? Send the first query a second time: what changes, and why? [Caching and TTL](#concepts-caching-and-ttl) helps with the second question.

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. The zone entry shown above is SEED's: SEED's image copies `root.hints` to `/usr/share/dns/`. SEED's containers can reach the Internet; this machine cannot.

> **Check:** the Check first tests the chain of Tasks 1, 2 and 4, as their Checks do. Then it empties the local DNS server's cache (`rndc flush`), asks it for `www.example.edu` from the VM, and reads its cache with `rndc dumpdb -cache`, which replaces `/etc/bind/dump.db` on `local-dns` (copy a dump you want to keep first). It passes when the local DNS server gives the address that the `example.edu` server gives, as a resolved answer rather than as the zone's own server, and its cache holds the root server's referral for `edu` and the `edu` server's referral for `example.edu`: it started from the root. A shortcut, such as a copy of the zone on `local-dns` or a forwarder, does not pass.
