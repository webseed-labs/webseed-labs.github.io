In the previous task, our DNS cache poisoning attack only affects one hostname, that is, `www.example.com`. If users try to get the IP address of another hostname, such as `mail.example.com`, we need to launch the attack again. It would be more efficient if we launched one attack that can affect the entire `example.com` domain.

The idea is to use the Authority section in DNS replies. Basically, when we spoof a reply, in addition to spoofing the answer (in the Answer section), we add the following in the Authority section. When this entry is cached by the local DNS server, `ns.attacker32.com` is used as the name server for future queries of any hostname in the `example.com` domain. Since `ns.attacker32.com` is controlled by attackers, it can provide a forged answer for any query. The IP address of this machine is `10.9.0.153` in our setup.

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS       ns.attacker32.com.
```

Add a spoofed NS record in your attack code, and launch the attack. The Guideline in Task 1 has an example showing how to include an NS record in a DNS response packet. Detailed guidelines are provided in the SEED book. Before doing the attack, remember to clear the cache on the local DNS server first. If your attack is successful, when you run the `dig` command on the user machine for any hostname in the `example.com` domain, you get the fake IP address provided by `ns.attacker32.com`. Also check the cache on the local DNS server and see whether the spoofed NS record is in the cache or not.

> **Note:** The local DNS server keeps the Authority section of an answer that came over UDP only if the answer carries a DNS cookie: an EDNS option (code 10) whose first 8 bytes are the client cookie of the query, followed by at least 8 more bytes. The query's OPT record, which you can see when you sniff it, holds its client cookie.

> **Differs from SEED:** BIND 9.20 (Debian 13) asks for the DNS cookie above before it keeps the Authority section of an answer that came over UDP. BIND 9.16 on SEED's Ubuntu 20.04 did not ask for this.

> **Check:** the Check passes when the local DNS server's cache holds `ns.attacker32.com` as a name server of `example.com`. It dumps the cache itself, never flushes it, and needs `local-server` to be as the lab made it.
