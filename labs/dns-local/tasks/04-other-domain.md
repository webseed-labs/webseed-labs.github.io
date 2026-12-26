In Task 3 you poisoned the local DNS server's cache, so that `ns.attacker32.com` became the name server for the `example.com` domain. Now try to extend the attack to another domain. In the spoofed response to a query for `www.example.com`, add a second entry to the Authority section, so that `ns.attacker32.com` is also the name server for `google.com`:

```
;; AUTHORITY SECTION:
example.com.            259200  IN      NS   ns.attacker32.com.
google.com.             259200  IN      NS   ns.attacker32.com.
```

> **Note:** As in Task 3, BIND 9.20 keeps the Authority section of an answer that came over UDP only if the answer carries a DNS cookie.

1. Change your attack code slightly to add the second record. The query you attack is still the query for `example.com`, not one for `google.com`.
2. Launch the attack on your local DNS server, as in Task 3: clear the cache, start your program, and run `dig www.example.com` in the `user` tab.
3. Look at the DNS cache, and see which record is cached.

> **Questions:** Which of the two NS records did the local DNS server cache? Why would it keep one and not the other?
