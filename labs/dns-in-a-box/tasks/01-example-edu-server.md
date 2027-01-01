Here you build the name server for the domain `example.edu`. Its configuration files are in `/etc/bind` on the `example-edu` host: do Steps 1 and 2 in the `example-edu` tab.

### Step 1. Adding the zone entry

BIND 9 learns which zones it hosts from the zone entries in its configuration file, `named.conf`. For convenience, add the entry to `named.conf.seedlabs`, which this lab's `named.conf` includes.

1. Add this entry to `/etc/bind/named.conf.seedlabs`. It says that this name server is the master server for `example.edu`, and its `file` entry names the zone file.

   ```
   zone "example.edu" {
           type master;
           file "/etc/bind/example.edu.db";
   };
   ```

2. Run `rndc reconfig`, so that the server loads the new zone entry.

### Step 2. Creating the zone file

The zone file, `example.edu.db`, is in `/etc/bind` already, with the records below. Its name server address record, `ns.example.edu`, holds a placeholder, `1.2.3.4`: change it to this server's real address, `10.9.0.65`, so the `NS` record points to the server that is running. The host addresses (`1.2.3.5` and the rest) are made-up addresses for this lab; leave them as they are. [Resource records](#concepts-resource-records) explains the kinds of record and how a zone file writes them.

```
$TTL 3D
@       IN      SOA   ns.example.edu. admin.example.edu. (
                2008111001
                8H
                2H
                4W
                1D)

; Records for this nameserver (you need to make changes)
@               IN   NS    ns.example.edu.
ns.example.edu  IN   A     1.2.3.4


; IP addresses for the hostnames in the example.edu domain
@       IN      A     1.2.3.5
www     IN      A     1.2.3.5
xyz     IN      A     1.2.3.6
*       IN      A     1.2.3.7
```

When you have changed the zone file, run `rndc reload` so that the server loads it.

### Step 3. Testing

Run this command from your VM, in the `seed@VM` tab, outside the host. The `@10.9.0.65` option sends the DNS query straight to `10.9.0.65`, the `example.edu` name server's IP address. If everything is right, you get the IP address that your zone file gives:

```
$ dig @10.9.0.65 www.example.edu
...
;; ANSWER SECTION:
www.example.edu.    259200   IN  A   1.2.3.5
...
```

> **Questions:** What do you get for `xyz.example.edu`, and for a name your zone file does not list, such as `abc.example.edu`? Which records in the zone file explain each answer?

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already.

> **Check:** the Check asks the `example.edu` server, `10.9.0.65`, from the VM, for `www.example.edu` and for `example.edu` itself, without recursion. It passes when the server answers both with an address, as the server of the zone (the `aa` flag in `dig`'s reply).
