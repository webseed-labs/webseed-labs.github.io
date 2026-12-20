In the previous attack, we successfully poisoned the cache of the local DNS server, so `ns.attacker32.com` became the name server for the `example.com` domain. Inspired by this success, we would like to extend its impact to another domain. Namely, in the spoofed response triggered by a query for `www.example.com`, we would like to add an additional entry in the Authority section (see the following), so `ns.attacker32.com` is also used as the name server for `google.com`.

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS   ns.attacker32.com.
google.com.             259200  IN      NS   ns.attacker32.com.
```

Modify your attack code slightly to launch the above attack on your local DNS server. After the attack, check the DNS cache and see which record is cached. Describe and explain your observation. Note that the query that we are attacking is still the query for `example.com`, not one for `google.com`.

> **Differs from SEED:** As in Task 3, BIND 9.20 keeps the Authority section of an answer that came over UDP only if the answer carries a DNS cookie. This task has no Check.
