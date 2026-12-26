So far, each `dig` command has used `@<ip>` to say which DNS server to talk to. That is fine for `dig`, but other software that depends on DNS asks the operating system's local DNS server. So tell the operating system that the DNS server you built is the system's local DNS server.

The user machine (the VM) names its DNS servers in `nameserver` entries in its resolver configuration file, `/etc/resolv.conf`. The first entry is the primary DNS server, so the local DNS server's IP address goes there, as the first `nameserver` entry.

> **Note:** On this VM, `/etc/resolv.conf` is an ordinary file that nothing overwrites. Edit it directly (with `sudo`), and make `nameserver 10.9.0.53` its first `nameserver` line. At the end of the lab, that line is the entry to remove.

1. In the `seed@VM` tab, edit `/etc/resolv.conf` with `sudo`, and put this line before any other `nameserver` line:

   ```
   nameserver 10.9.0.53
   ```

2. Repeat the testing commands of Task 5, but without the `@<ip>`. In each reply, look at the `SERVER` line, which shows the server that answered. If the setup did not work, it shows a different IP address.

   ```
   $ dig abc.example.edu

   ...
   ;; ANSWER SECTION:
   abc.example.edu.	259200	IN	A	1.2.3.7

   ;; Query time: 3 msec
   ;; SERVER: 10.9.0.53#53(10.9.0.53)
   ...
   ```

> **Note:** When you finish the lab, remove the entry you added, or it causes many problems in later labs. If you later have trouble reaching the Internet while your network is fine, a forgotten entry is the likely cause: it breaks DNS queries.

> **Differs from SEED:** SEED's VM gets its network settings, such as its IP address and local DNS server, by the Dynamic Host Configuration Protocol (DHCP), and the DHCP client overwrites `/etc/resolv.conf` with what the DHCP server provides. So SEED adds the entry to `resolvconf`'s head file, `/etc/resolvconf/resolv.conf.d/head`, and runs `sudo resolvconf -u`, which puts the head file's content in front of the generated resolver configuration file. This VM has no DHCP client and no `resolvconf`.

> **Check:** the Check runs Check 5's tests again, so it also empties the local DNS server's cache and replaces its `/etc/bind/dump.db`. Then it runs `dig www.example.edu` in the VM, with no `@`. It passes when the local DNS server, `10.9.0.53`, answers that query (the `SERVER` line of `dig`'s output) with the address that the `example.edu` server gives.
