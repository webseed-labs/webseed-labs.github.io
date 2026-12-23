So far, we need to use `@<ip>` in our `dig` command to indicate what DNS server the `dig` command should talk to. While this is not an issue for `dig`, it is a problem for other software that depends on DNS. We need to tell the operating system that the DNS server built in this lab is the system's local DNS server.

This is achieved by changing the resolver configuration file (`/etc/resolv.conf`) of the user machine (the VM), so the local DNS server's IP address is added as the first `nameserver` entry in the file, i.e., this server will be used as the primary DNS server. Unfortunately, SEED's VM uses the Dynamic Host Configuration Protocol (DHCP) to obtain network configuration parameters, such as IP address and local DNS server, and DHCP clients overwrite `/etc/resolv.conf` with the information provided by the DHCP server.

One way to get our information into `/etc/resolv.conf` without worrying about DHCP is to add the following entry to the `/etc/resolvconf/resolv.conf.d/head` file, and run `sudo resolvconf -u` for the change to take effect:

```
nameserver 10.9.0.53
```

The content of the head file will be prepended to the dynamically generated resolver configuration file.

> **Note:** On this VM, `/etc/resolv.conf` is an ordinary file that nothing overwrites. Edit it directly (with `sudo`), and make `nameserver 10.9.0.53` its first `nameserver` line. At the end of the lab, that line is the entry to remove.

After you finish configuring the user machine, repeat the testing commands in Task 5, but this time, do not include the `@<ip>` in the command. Pay attention to the highlighted IP address to check whether the response does come from your local DNS server. If the setup is unsuccessful, the IP will be different.

```
$ dig abc.example.edu

...
;; ANSWER SECTION:
abc.example.edu.	259200	IN	A	1.2.3.7

;; Query time: 3 msec
;; SERVER: 10.9.0.53#53(10.9.0.53)
...
```

**Note (very very important).** After finishing the lab, please do remember to remove the added entry; otherwise, it will cause a lot of problems for your future labs. If in the future you have trouble connecting to the Internet, but your network is fine, the chances are that you may have forgotten to remove this entry, and it messes up the DNS query process.

> **Differs from SEED:** SEED's VM gets its settings by DHCP, so SEED adds the entry to `resolvconf`'s head file. This VM has no DHCP client and no `resolvconf`.

> **Check:** the Check runs Check 5's tests again, so it also empties the local DNS server's cache and replaces its `/etc/bind/dump.db`. Then it runs `dig www.example.edu` in the VM, with no `@`. It passes when the local DNS server, `10.9.0.53`, answers that query (the `SERVER` line of `dig`'s output) with the address that the `example.edu` server gives.
