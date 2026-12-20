In DNS replies, there is a section called the Additional section, which is used to provide additional information. In practice, it is mainly used to provide IP addresses for some hostnames, especially for those appearing in the Authority section. The goal of this task is to spoof some entries in this section and see whether they will be successfully cached by the target local DNS server. In particular, when responding to the query for `www.example.com`, we add the following entries in the spoofed reply, in addition to the entries in the Answer section:

```
;; AUTHORITY SECTION:
example.com.            259200  IN   NS   ns.attacker32.com.
example.com.            259200  IN   NS   ns.example.com.

;; ADDITIONAL SECTION:
ns.attacker32.com.      259200  IN   A    1.2.3.4   (1)
ns.example.net.         259200  IN   A    5.6.7.8   (2)
www.facebook.com.       259200  IN   A    3.4.5.6   (3)
```

Entries (1) and (2) are related to the hostnames in the Authority section. Entry (3) is completely irrelevant to any entry in the reply, but it provides a "gracious" help to users, so they do not need to look up the IP address of Facebook. Use Scapy to spoof such a DNS reply. Your job is to report what entries will be successfully cached, and what entries will not be cached; explain why.

> **Differs from SEED:** As in Task 3, BIND 9.20 accepts the Authority records of an answer that came over UDP only if the answer carries a DNS cookie. Without the cookie, only the Answer section is cached, so your spoofed reply needs the cookie for the Authority records to count. This task has no Check.
