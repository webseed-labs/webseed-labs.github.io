DNS (Domain Name System) is the Internet's phone book: it translates host names to IP addresses, and back. Many name servers share the work: root servers, top-level domain (TLD) servers and each domain's own servers. In this lab you build a miniature DNS system, *DNS in a Box*, on one machine, and then make it bigger. It is not a security lab, but several SEED labs build on it.

### Names and zones

Domain names form a tree. A name is a list of labels, read from right to left: `www.example.org` is `www` inside `example` inside `org`. The root, at the top, has an empty label. A name with a final dot, `www.example.org.`, is fully qualified: it goes all the way to the root.

The tree is divided into zones, each run by its own name servers. The root zone delegates the TLDs, such as `org` and `au`, to their own servers, and the `org` zone delegates names such as `example.org`. A zone's servers are authoritative for it: their answers carry the AA (authoritative answer) flag.

A parent zone can delegate part of its tree, a child zone, to other name servers.

### Resource records

A zone's data is a set of resource records. Each has an owner name, a time to live (TTL), a class (`IN`, for Internet), a type and data. Common types:

- **A**: an IPv4 address.
- **NS**: a name server for the zone of that name.
- **CNAME**: an alias; the data is the real name to look up.
- **SOA** (start of authority): one per zone, with its main server, a contact, a serial number and timers.

BIND reads each zone from a text file, one record per line. There, `@` means the zone's own name, and a name without a final dot is relative to it: in the zone `example.org`, `mail` means `mail.example.org.`. `$TTL` sets the TTL of records that give none.

### Delegation and glue

In the `org` zone, NS records owned by `example.org` name that zone's servers. An `org` server asked about `www.example.org` has no answer, so it replies with a referral: an empty answer section, the child zone's name servers in the authority section, and their addresses, if it has them, in the additional section.

Those addresses matter when a name server's name is inside the zone it serves. If `ns1.example.org` serves `example.org`, a resolver would have to ask `ns1.example.org` for its own address. So the parent zone also holds an A record for `ns1.example.org`: a glue record.

### Resolving a name

A program that needs an address asks the operating system's stub resolver, which does not walk the tree. It sends a recursive query, "find the answer for me", to a local DNS server: on Linux, the one named first in `/etc/resolv.conf`.

The local DNS server, a recursive resolver, starts at the root. Its root hints file gives the root servers' names and addresses. The Internet's root zone has 13 root servers, `a.root-servers.net` to `m.root-servers.net`, each run on many machines. It sends iterative queries: each server replies from its own data, with the answer or a referral one step down the tree, until an authoritative server answers.

![A client asks the local DNS server for www.example.org. The local DNS server asks a root server, then an org server, and each replies with a referral. An example.org server answers, and the local DNS server caches the answer and returns it.](figures/dns-lookup.svg "The local DNS server follows referrals from the root down to the zone's own server.")

### Caching and TTL

Walking the tree for every lookup would be slow. So the resolver caches what it learns, answers and referrals alike, each record for its TTL in seconds: a TTL of 3600 is one hour.

A repeated query is answered from the cache, and a query for another name in `example.org` skips the root and `org` servers. "No such name" answers are cached too, for a time set in the zone's SOA record. The cost is staleness: after a zone changes a record, resolvers can keep giving out the old one until its TTL runs out.

### Key terms

- **Zone**: a part of the name tree that one set of name servers runs.
- **Authoritative server**: a server that holds a zone's records and answers for them.
- **Referral**: a reply with no answer, naming the servers to ask next.
- **Glue record**: an address record, in a parent zone, for a name server named inside the child zone.
- **Recursive resolver**: a server that finds answers for clients by following referrals from the root.
- **Root hints**: the root servers' names and addresses, where a resolver starts.
- **TTL (time to live)**: how many seconds a record may stay in a cache.

### Check yourself

```question
Suppose `au`, `com.au` and `bakery.com.au` are separate zones. A resolver with an empty cache looks up `www.bakery.com.au`. Which servers does it ask?
---
A root server, an `au` server, a `com.au` server and a `bakery.com.au` server, in that order. The first three each reply with a referral to the next zone down. The last is authoritative, and answers.
```

```question
The zone `bakery.com.au` has two name servers, `ns1.bakery.com.au` and `dns.hosting.net`. Which of them needs a glue record in the `com.au` zone?
---
`ns1.bakery.com.au`, whose name is inside the zone it serves. Without glue, a resolver could find its address only by asking that zone's own servers. `dns.hosting.net` can be looked up through `net` as usual.
```

```question
A shop changes the A record of `www.example.org`, whose TTL is 86400, to point to a new server. Some customers still reach the old server the next day. Why?
---
86400 seconds is one day. Resolvers that cached the old record before the change can keep giving it out until its TTL runs out.
```

Chapter 18 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the DNS protocol in detail.
