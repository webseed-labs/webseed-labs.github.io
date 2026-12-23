When a computer needs to resolve the IP address from a hostname (or vice versa), it sends a request to its helper, which is called the local DNS server (it does not need to be local). This local DNS server will conduct the entire DNS resolution process, and then send the result back to the computer. In this task, we will set up this local DNS server (the `local-dns` host).

### The root hint file

If the local DNS server cannot find the answer from its cache, it will go through an iterative process to get the answer from outside name servers. The process starts from the root server. Therefore, the local DNS server needs to know the IP address of the root servers.

In `/etc/bind/named.conf.default-zones`, which is included in BIND's configuration file `/etc/bind/named.conf`, there is an entry for the root zone. This entry specifies a hint file for the root zone, and that is how the local DNS server knows the IP address of the root server.

```
zone "." {
	type hint;
	file "/usr/share/dns/root.hints";
};
```

The root hint file specifies the name servers for the root zone (there are 13 name servers for the root zone). The IP address (v4 and v6) for these name servers are provided in this file. The following example shows a snippet of the file.

```
.                        3600000      NS    A.ROOT-SERVERS.NET.
A.ROOT-SERVERS.NET.      3600000      A     198.41.0.4
A.ROOT-SERVERS.NET.      3600000      AAAA  2001:503:ba3e::2:30
...
```

In `/etc/bind` there is an empty file called `root.hints`. You need to add records to this file, so your local DNS server can use your root server, instead of using the ones in the real world.

> **Note:** On `local-dns`, the zone entry in `/etc/bind/named.conf.default-zones` names `/etc/bind/root.hints`, the empty file, not `/usr/share/dns/root.hints` as above.

### Testing

Make the server load your changes. Then run the following `dig @10.9.0.53` commands from your VM to send DNS queries to the local DNS server (its IP address is `10.9.0.53` in our setup). Please report your observations.

```
$ dig @10.9.0.53 www.example.edu
$ dig @10.9.0.53 www.example.com
$ dig @10.9.0.53 www.example.net
$ dig @10.9.0.53 www.syr.edu
$ dig @10.9.0.53 www.xyz.<TLD registered with your root server>
$ dig @10.9.0.53 www.xyz.<TLD not registered with your root server>
```

> **Note:** To make the server load your changes, run `rndc reload` in the `local-dns` tab after you change `root.hints`. This machine has no Internet, so the real servers that your root server points to (such as `a.gtld-servers.net`) cannot be reached: a name that needs one, such as `www.example.com`, gets `SERVFAIL`.

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. The zone entry shown above is SEED's: SEED's image copies `root.hints` to `/usr/share/dns/`. SEED's containers can reach the Internet; this machine cannot.

> **Check:** the Check first tests the chain of Tasks 1, 2 and 4, as their Checks do. Then it empties the local DNS server's cache (`rndc flush`), asks it for `www.example.edu` from the VM, and reads its cache with `rndc dumpdb -cache`, which replaces `/etc/bind/dump.db` on `local-dns` (copy a dump you want to keep first). It passes when the local DNS server gives the address that the `example.edu` server gives, as a resolved answer rather than as the zone's own server, and its cache holds the root server's referral for `edu` and the `edu` server's referral for `example.edu`: it started from the root. A shortcut, such as a copy of the zone on `local-dns` or a forwarder, does not pass.
