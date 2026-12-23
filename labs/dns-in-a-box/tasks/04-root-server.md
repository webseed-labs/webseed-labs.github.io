In this task, we will build a name server for the root zone. All TLD name servers need to register with the root name server, so they can be found in the DNS query process. In our host (`root-server`), the root zone is defined in `named.conf.seedlabs` in `/etc/bind`, which loads the records from the zone file `root.db`.

For every TLD zone that we would like to include in our miniature DNS system, we need to add at least two records in the zone file, including an `NS` record and an `A` record. In the following example, we have added the name server information for the `com` and `net` zones (the data in the records are real data). These two zones are managed by the same company, so they share the same set of name servers (we have only included one name server).

```
com.                 IN   NS   a.gtld-servers.net.
net.                 IN   NS   a.gtld-servers.net.
a.gtld-servers.net.  IN   A    192.5.6.30
```

### Lab task

You need to add records to the zone file `root.db` to satisfy the following requirements:

- Register your `edu` name server with this root server.
- Choose two more real TLD names, and register them with this root server. One of the TLDs should be a country-code TLD (ccTLD), which is the root for a country. You can find the name server of a TLD domain using `dig <tld> NS` (e.g., `dig com NS`). You can also find all the TLD information from <https://www.internic.net/domain/root.zone>.

Make the server load your changes. Then run the `dig` command from your VM to send DNS queries to the root name server (using `dig @10.9.0.30`). Please use the testing to demonstrate that your DNS setup is working as expected.

> **Note:** To make the server load your changes, run `rndc reload` in the `root-server` tab after you change `root.db`. This machine has no Internet, so look up real TLD data on your own computer.

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. SEED's VM can reach the Internet; this one cannot.

> **Check:** the Check asks the root server, `10.9.0.30`, from the VM, for `www.example.edu`, without recursion. It passes when the reply is a referral, not an answer: name servers for `edu` in the authority section, and the address of one of them, `10.9.0.60`, in the additional section.
