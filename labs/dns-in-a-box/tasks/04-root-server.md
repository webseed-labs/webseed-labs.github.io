Here you build the name server for the root zone, on the `root-server` host. Every TLD name server must register with the root name server, so that it can be found when a name is resolved. On `root-server`, `named.conf.seedlabs` in `/etc/bind` defines the root zone, and loads its records from the zone file `root.db`.

Each TLD zone in your miniature DNS system needs at least two records in the zone file: an `NS` record and an `A` record. `root.db` already has the name server information for the `com` and `net` zones, which is real data. One company manages both zones, so they share a set of name servers; only one of them is included:

```
com.                 IN   NS   a.gtld-servers.net.
net.                 IN   NS   a.gtld-servers.net.
a.gtld-servers.net.  IN   A    192.5.6.30
```

### Lab task

Add records to the zone file `root.db`, in the `root-server` tab:

1. Register your `edu` name server with this root server.
2. Choose two more real TLD names, and register them too. Make one of them a country-code TLD (ccTLD), the root for a country. `dig <tld> NS` (for example `dig com NS`) finds a TLD's name server, and <https://www.internic.net/domain/root.zone> has the information for every TLD. This machine has no Internet, so look up real TLD data on your own computer.
3. Run `rndc reload` in the `root-server` tab, so that the server loads your changes.
4. From your VM, in the `seed@VM` tab, send DNS queries to the root name server with `dig @10.9.0.30`, for example `dig @10.9.0.30 www.example.edu`. Test enough names to show that your DNS setup works as expected.

> **Questions:** What does the root server reply for a name in `edu`, and for a name in each TLD you registered? How would a resolver use each reply? Compare with [Resolving a name](#concepts-resolving-a-name).

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. SEED's VM can reach the Internet; this one cannot.

> **Check:** the Check asks the root server, `10.9.0.30`, from the VM, for `www.example.edu`, without recursion. It passes when the reply is a referral, not an answer: name servers for `edu` in the authority section, and the address of one of them, `10.9.0.60`, in the additional section.
