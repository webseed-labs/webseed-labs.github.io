Your cache poisoning attack in Task 2 affects only one hostname, `www.example.com`. For another hostname, such as `mail.example.com`, you would have to attack again. One attack that affects the entire `example.com` domain would be more efficient.

The idea is to use the Authority section of DNS replies. When you spoof a reply, add this record to the Authority section, as well as the answer in the Answer section. Once the local DNS server caches it, it uses `ns.attacker32.com` as the name server for later queries of any hostname in the `example.com` domain. Attackers control `ns.attacker32.com` (its IP address is `10.9.0.153`), so it can give a forged answer to any query.

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS       ns.attacker32.com.
```

> **Note:** The local DNS server keeps the Authority section of an answer that came over UDP only if the answer carries a DNS cookie: an EDNS option (code 10) whose first 8 bytes are the client cookie of the query, followed by at least 8 more bytes. The query's OPT record is `pkt[DNS].ar`; its cookie option has `optcode` 10 and a `client_cookie` field. In Scapy, build your reply's option as a `DNSRROPT` carrying an `EDNS0TLV(optcode=10, optdata=...)`, with `optdata` the query's client cookie followed by 8 more bytes, and put it in the reply's Additional section (set `arcount` to match).

1. Add a spoofed NS record to your attack code. The Guideline in Task 1 has an example of an NS record in a DNS response packet, and the SEED book has detailed guidelines.
2. Clear the local DNS server's cache: run `rndc flush` in the `local-server` tab.
3. Launch the attack: start your program, and run `dig www.example.com` in the `user` tab.
4. In the `user` tab, run `dig` for other hostnames in the `example.com` domain, such as `mail.example.com`. If your attack worked, each gets a fake IP address from `ns.attacker32.com`.
5. Look at the local DNS server's cache, as in Task 2, and see whether the spoofed NS record is in it. As in Task 2, your reply and the real one race: if the cache holds the real name server, keep your program running, `rndc flush`, and look up `www.example.com` again.

> **Questions:** In the cache dump, which records send the local DNS server's queries about `example.com` to `ns.attacker32.com`, and for how long? Which of the [Defences](#concepts-defences) would stop this attack?

> **Differs from SEED:** BIND 9.20 (Debian 13) asks for the DNS cookie above before it keeps the Authority section of an answer that came over UDP. BIND 9.16 on SEED's Ubuntu 20.04 did not ask for this.

> **Check:** the Check passes when the local DNS server's cache holds `ns.attacker32.com` as a name server of `example.com`. It dumps the cache itself, never flushes it, and needs `local-server` to be as the lab made it.
