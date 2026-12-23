The above attack targets the user's machine. To achieve a long-lasting effect, every time the user's machine sends out a DNS query for `www.example.com`, the attacker's machine must send out a spoofed DNS response. This might not be so efficient; there is a much better way to conduct attacks, by targeting the DNS server instead of the user's machine.

When a local DNS server receives a query, it first looks for the answer in its own cache; if the answer is there, the DNS server simply replies with the information from its cache. If the answer is not in the cache, the DNS server tries to get the answer from other DNS servers. When it gets the answer, it stores the answer in the cache, so next time, there is no need to ask other DNS servers.

Therefore, if attackers can spoof the response from other DNS servers, the local DNS server keeps the spoofed response in its cache for a certain period of time. Next time, when a user's machine wants to resolve the same host name, it gets the spoofed response from the cache. This way, attackers only need to spoof once, and the impact lasts until the cached information expires. This attack is called *DNS cache poisoning*.

Modify the program used in the previous task for this attack. Before attacking, make sure that the DNS server's cache is empty. You can flush the cache using the following command (in the `local-server` tab):

```
root@local-server:/# rndc flush
```

You can inspect the cache on the local DNS server to see whether it is poisoned or not. The following commands first dump the cache into a file, and then display the content of the cache file.

```
root@local-server:/# rndc dumpdb -cache
root@local-server:/# cat /var/cache/bind/dump.db
```

> **Check:** the Check passes when the local DNS server's cache holds `www.example.com` with an address that is not the real one (`93.184.216.34`). It dumps the cache itself and never flushes it. It also needs `local-server`'s configuration and its running DNS server to be as the lab made them: a cache that was filled by changing the server does not count.
