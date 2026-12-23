DNS (Domain Name System) is the Internet's phone book: it translates host names to IP addresses. DNS attacks manipulate this translation to send users elsewhere, often to malicious sites. In this lab you attack a local DNS server and its user, both on your own network. With Scapy, a Python library for making packets, you forge DNS replies: first to the user, then to the server, to poison its cache for one name and then for a whole domain.

The attacker is on the same LAN as the DNS server, so it can see the DNS queries. SEED's Remote DNS Attack Lab covers the harder case.

### How a name is resolved

Your computer sends its DNS questions to a local DNS server, or resolver, usually run by your network or ISP.

If the resolver does not know an answer, it finds out. Asked for `shop.example.org`, it asks a root server, which refers it to the servers for `org`. They refer it to the name servers of `example.org`, which are authoritative for that zone (that part of the name space): they hold its records and give the final answer.

The resolver keeps each answer in its cache. Every record carries a time to live (TTL), in seconds. Until it runs out, the resolver answers the same question from its cache.

### DNS messages

DNS messages usually travel over UDP, to port 53. Queries and replies share one layout: a header and four sections.

- **Header**: a 16-bit transaction ID, which the reply copies from the query, and flags, such as whether the message is a reply.
- **Question**: what is asked, such as the A record (the IPv4 address) of `shop.example.org`.
- **Answer**: the records that answer it.
- **Authority**: usually NS records, which name the authoritative name servers of a zone.
- **Additional**: other helpful records, mostly the addresses of those name servers.

### Forging a reply

Plain DNS over UDP has no signatures and no connection, so nothing in a reply proves who sent it. A resolver accepts the first reply that matches a query it is waiting for: it comes from the address the query went to, to the port it left from, with the same transaction ID and question. A later reply finds no query waiting, and is dropped.

So a forged reply wins if it matches and arrives first. An attacker far away must guess the ID and port; one who sees the query just copies them. On a LAN, that attacker can answer the user's query to the local DNS server, or the server's own query to the Internet.

### Cache poisoning

A forged reply to the user fools one computer, once. A forged reply that the resolver accepts goes into its cache, and every user who asks the same question gets it, until its TTL runs out. The attacker forges once; the harm lasts. This is DNS cache poisoning.

A resolver also caches NS records, which tell it which server to ask about names in a zone. A forged NS record that it keeps sends all its questions about that zone to the attacker's name server. Resolvers do not keep every record a reply carries: Tasks 4 and 5 have you find out which.

![The user asks the local DNS server, which asks the official name server. The attacker sees that query and sends a forged answer, which arrives first and is cached. The real answer comes too late.](figures/dns-race.svg "The forged answer arrives first, so the local DNS server caches it.")

### Defences

- **Random IDs and ports**: a random transaction ID and source port for each query force an attacker who cannot see the query to guess both. They do not stop one who can.
- **DNSSEC**: a zone's owner signs its records, and a validating resolver rejects a signed zone's records that lack a valid signature. This lab's local DNS server does not validate.
- **Encrypted DNS**: DNS over TLS or HTTPS between your computer and the resolver stops an attacker on your LAN from forging replies to you, but not to the resolver, whose own queries are usually unencrypted.

### Key terms

- **Resolver**: a local DNS server, which looks names up for its network and caches the answers.
- **Authoritative name server**: a server that holds a zone's records and gives final answers from them.
- **Transaction ID**: a 16-bit number in a query, which the reply must copy.
- **NS record**: a record that names an authoritative name server of a zone.
- **DNS cache poisoning**: getting a resolver to cache a forged record, which it then gives to everyone who asks.

### Check yourself

```question
A resolver picks a random transaction ID and source port for each query. Why does that hinder an attacker on another continent far more than one on the resolver's LAN?
---
The distant attacker cannot see the query, so it must guess the ID (one of 65,536) and the port, and still beat the real reply. An attacker who sees the query copies both.
```

```question
An attacker forges a reply for `www.bank.example`, with a TTL of one day. Once, it beats the real reply to a hotel guest's laptop; once, to the hotel's DNS server. Who gets the forged address each time?
---
First, only that laptop. Second, every guest who uses the hotel's DNS server, which caches the forged record and gives it out until it expires a day later.
```

```question
The zone `example.org` is signed with DNSSEC, and a company's resolver checks signatures. An attacker on its LAN forges a matching reply for `www.example.org` that arrives first. What does the resolver do?
---
It rejects the reply: without the zone's signing key, the attacker cannot make a valid signature. The lookup may fail, but no false address is accepted.
```

Chapter 18 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers DNS attacks in detail.
