A DNS reply has an Additional section, for additional information. In practice it mostly gives the IP addresses of some hostnames, especially those in the Authority section. Here you spoof some entries in this section, and see whether the target local DNS server caches them. In your spoofed reply to the query for `www.example.com`, add these entries, as well as the entries in the Answer section:

```
;; AUTHORITY SECTION:
example.com.            259200  IN   NS   ns.attacker32.com.
example.com.            259200  IN   NS   ns.example.com.

;; ADDITIONAL SECTION:
ns.attacker32.com.      259200  IN   A    1.2.3.4   (1)
ns.example.net.         259200  IN   A    5.6.7.8   (2)
www.facebook.com.       259200  IN   A    3.4.5.6   (3)
```

Entries (1) and (2) are about the hostnames in the Authority section. Entry (3) has nothing to do with any entry in the reply, but it gives users "gracious" help: they need not look up Facebook's IP address.

> **Note:** As in Task 3, BIND 9.20 accepts the Authority records of an answer that came over UDP only if the answer carries a DNS cookie, so your spoofed reply needs the cookie for its Authority records to count.

1. Use Scapy to spoof this DNS reply.
2. Launch the attack as in Task 3: clear the cache, start your program, and run `dig www.example.com` in the `user` tab.
3. Look at the local DNS server's cache.

> **Questions:** Which entries did the local DNS server cache, and which did it not? Why?
