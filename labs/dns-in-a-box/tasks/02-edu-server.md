Here you build the name server for a top-level domain (TLD), `edu`. Edit the files in `/etc/bind` on the `edu-server` host, in the `edu-server` tab. The zone entry is in `named.conf.seedlabs` already. It says that this name server is the master server for `edu`, and its `file` entry names the zone file:

```
zone "edu" {
        type master;
        file "/etc/bind/edu.db";
};
```

### Creating the zone file

The zone file `edu.db` exists, but it is incomplete. Its name server address record, `a.tld-edu-servers.edu`, holds a placeholder, `1.1.1.1`: change it to this server's real address, `10.9.0.60`.

Every domain in `edu` must register its name servers with this TLD server, or nobody can find them. As an example, `edu.db` has two records for the `syr.edu` domain. Its `NS` record names the domain's name server, and its `A` record gives that name server's IP address. The records are real data: they stand for `syr.edu` having registered with your `edu` server. [Delegation and glue](#concepts-delegation-and-glue) explains what the two records do.

```
; Real records for syr.edu
syr.edu.                IN      NS      ns1.syr.edu.
ns1.syr.edu.            IN      A       128.230.12.8
```

### Lab task

1. Register your `example.edu` name server with this TLD server.
2. Choose three real domain names, and register them with this TLD server too. `dig <name> NS` (for example `dig syr.edu NS`) finds a domain's name server. This machine has no Internet, so run it on your own computer.
3. Run `rndc reload` in the `edu-server` tab, so that the server loads your changes.
4. The `edu` server does not do recursive queries: it only tells you the name server for the domain name in a query, and does not resolve the query for you. From your VM, in the `seed@VM` tab, send it these queries (its IP address is `10.9.0.60`). In the last one, try some domains ending in `edu` that your zone file does not include.

   ```
   $ dig @10.9.0.60 www.example.edu
   $ dig @10.9.0.60 www.syr.edu
   $ dig @10.9.0.60 <the other three domains you have chosen>
   $ dig @10.9.0.60 <a domain not included in your zone file>
   ```

> **Questions:** Which sections of each reply hold records, and what do they tell you? What does the server reply for a domain your zone file does not include?

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. SEED's VM can reach the Internet, so you can run `dig <name> NS` there; this one cannot.

> **Check:** the Check asks the `edu` server, `10.9.0.60`, from the VM, for `www.example.edu`, without recursion. It passes when the reply is a referral, not an answer: name servers for `example.edu` in the authority section, and the address of one of them, `10.9.0.65`, in the additional section.
