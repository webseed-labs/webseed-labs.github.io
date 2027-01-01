The attack in Task 1 targets the user's machine. For a lasting effect, the attacker must send a spoofed DNS response every time the user's machine asks for `www.example.com`, which is not efficient. Targeting the DNS server instead of the user's machine works much better.

When a local DNS server receives a query, it first looks for the answer in its own cache, and if it is there, replies from the cache. If not, the server gets the answer from other DNS servers. It stores that answer in its cache, so that next time it need not ask them.

So if attackers spoof the response from the other DNS servers, the local DNS server keeps the spoofed response in its cache for a certain time. Then a user's machine that resolves the same host name gets the spoofed response from the cache. Attackers spoof once, and the effect lasts until the cached information expires. This attack is called *DNS cache poisoning*.

1. Modify your program from Task 1 for this attack.
2. Before you attack, empty the DNS server's cache, in the `local-server` tab:

   ```
   root@local-server:/# rndc flush
   ```

3. Start your program. Then make the local DNS server look up the name: run `dig www.example.com` in the `user` tab.
4. Look at the local DNS server's cache to see whether it is poisoned. These commands, in the `local-server` tab, dump the cache into a file, then show the file:

   ```
   root@local-server:/# rndc dumpdb -cache
   root@local-server:/# cat /var/cache/bind/dump.db
   ```

> **Note:** your spoofed reply and the real one race, and the real one sometimes wins, most often on the first lookup after you start your program. If the answer, or the cache, still shows the real address, keep your program running, run `rndc flush` in the `local-server` tab, and look the name up again. It usually wins on the next try.

> **Questions:** Stop your program, and run `dig www.example.com` in the `user` tab again. What answer does the user get, and where does it come from? How long will that answer last? See [Cache poisoning](#concepts-cache-poisoning).

> **Check:** the Check passes when the local DNS server's cache holds `www.example.com` with an address that is not the real one (`93.184.216.34`). It dumps the cache itself and never flushes it. It also needs `local-server`'s configuration and its running DNS server to be as the lab made them: a cache that was filled by changing the server does not count.
