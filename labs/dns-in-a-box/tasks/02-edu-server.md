In this task, we will build a name server for a TLD domain, the `edu` domain. We will modify the files in the `/etc/bind` folder of the `edu-server` host (the `edu-server` tab). First, the following zone entry must be in the `named.conf.seedlabs` file. This entry indicates that the current name server is the master server for this domain, and the zone file is specified in the `file` entry. (It is there already.)

```
zone "edu" {
        type master;
        file "/etc/bind/edu.db";
};
```

### Creating the zone file

Next, we need to add records to the zone file. We have already created the zone file `edu.db`, but it is incomplete. You should make all the necessary changes.

All the name servers within the `edu` domain must register their name servers with this TLD server; otherwise, nobody can find them. As an example, we have added two records for the `syr.edu` domain: an `NS` record and an `A` record. The `NS` record specifies the name server for the `syr.edu` domain, while the `A` record specifies the IP address of the name server. The data used in the records are real data, as it simulates the fact that the `syr.edu` domain has registered itself with our `edu` TLD server.

```
; Real records for syr.edu
syr.edu.                IN      NS      ns1.syr.edu.
ns1.syr.edu.            IN      A       128.230.12.8
```

### Lab task

You need to do the following: (1) register your `example.edu` name server with this TLD server; (2) choose three real domain names, and register them with this TLD server. You can find the name server of a domain using `dig <name> NS` (e.g., `dig syr.edu NS`).

Make the server load your changes. Then run the following `dig` commands from your VM to send DNS queries to the `edu` name server (its IP address is `10.9.0.60` in our setup). Please report your observations.

```
$ dig @10.9.0.60 www.example.edu
$ dig @10.9.0.60 www.syr.edu
$ dig @10.9.0.60 <the other three domains you have chosen>
$ dig @10.9.0.60 <a domain not included in your zone file>
```

It should be noted that the `edu` TLD server is configured not to conduct the recursive query, so it will only tell you the name server for the domain name in the query; it will not resolve the query for you. In the last command, you should try some domains (ended with `edu`) that are not included in your zone file.

> **Note:** To make the server load your changes, run `rndc reload` in the `edu-server` tab after you change the zone file. This machine has no Internet, so look up the three real domains' name servers with `dig <name> NS` on your own computer.

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already. SEED's VM can reach the Internet, so you can run `dig <name> NS` there; this one cannot.

> **Check:** the Check asks the `edu` server, `10.9.0.60`, from the VM, for `www.example.edu`, without recursion. It passes when the reply is a referral, not an answer: name servers for `example.edu` in the authority section, and the address of one of them, `10.9.0.65`, in the additional section.
