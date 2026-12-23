In this task, we will build a name server for a domain called `example.edu`. Its configuration files are in the `/etc/bind` folder of the `example-edu` host (the `example-edu` tab).

### Step 1. Adding the zone entry

To host a server for the `example.edu` domain, we need to add a zone entry to the BIND 9 configuration file `named.conf`, so it knows what zones it is going to host. For convenience, we will add the entry to the `named.conf.seedlabs` file, which is included in our modified `named.conf` file.

This entry indicates that the current name server is the master server for this domain, and the zone file is specified in the `file` entry.

```
zone "example.edu" {
        type master;
        file "/etc/bind/example.edu.db";
};
```

### Step 2. Creating the zone file

The zone file `example.edu.db` is in `/etc/bind`. To get you started, we have provided some information in this zone file, but you need to make all the necessary changes.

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


; IP addresses for the hostnames in the example.du domain
@       IN      A     1.2.3.5
www     IN      A     1.2.3.5
xyz     IN      A     1.2.3.6
*       IN      A     1.2.3.7
```

### Step 3. Testing

Make the server load your changes, then run the following command from your VM (the `seed@VM` tab, outside of the host). We use the `@10.9.0.65` option to send our DNS query directly to `10.9.0.65`, which is the IP address of the `example.edu` name server in our setup. If everything is done correctly, you can get the IP address specified in your zone file. Please report your observations.

```
$ dig @10.9.0.65 www.example.edu
...
;; ANSWER SECTION:
www.example.edu.    259200   IN  A   1.2.3.5
...
```

> **Note:** To make the server load your changes, in the `example-edu` tab, run `rndc reconfig` after you add the zone entry and `rndc reload` after you change the zone file.

> **Differs from SEED:** SEED builds and starts the containers with `docker-compose`. Here the server is running already.

> **Check:** the Check asks the `example.edu` server, `10.9.0.65`, from the VM, for `www.example.edu` and for `example.edu` itself, without recursion. It passes when the server answers both with an address, as the server of the zone (the `aa` flag in `dig`'s reply).
