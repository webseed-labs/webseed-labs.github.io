In this lab you attack a thermostat on a home network from the attacker's website. The thermostat is an IoT device behind a firewall. When a user on the home network visits the attacker's site, the attacker's JavaScript runs in the user's browser, inside the network, but the browser's same-origin policy keeps it from interacting with the thermostat. You use DNS rebinding to get around the policy and set the thermostat to a dangerously high temperature.

### Devices behind a firewall

Many home devices, such as thermostats and cameras, have a simple built-in web server for their controls. A firewall, often on the home router, keeps outside machines from reaching them. Because of that protection, many such devices have no strong authentication.

A browser inside the home network is a way in: every page it opens can run JavaScript inside the firewall. What keeps a page from controlling the devices around it is the browser's sandbox, above all the same-origin policy.

### The same-origin policy and host names

A page's origin is the scheme, host name and port of its URL. `http://news.example/` and `http://news.example/sport` share an origin. `https://news.example/` and `http://news.example:8080/` each have another one.

A script runs with the origin of its page. It can read answers from its own origin, but not another origin's, unless that origin allows it with Cross-Origin Resource Sharing (CORS) headers.

The browser compares the host names in URLs, not IP addresses. To connect, it looks the name up in DNS and goes to whatever address comes back.

### DNS answers, TTL and caching

Your machine asks its local DNS server for a name's address. That server asks the domain's authoritative name server, unless it already has the answer. The domain's owner controls that name server and its answers, kept in the domain's zone file. Nothing stops the owner from giving any address, even a private one such as `192.168.1.20`.

Each answer carries a time to live (TTL), in seconds. A DNS server that caches the answer keeps it for at most that long. Browsers and operating systems may cache answers too, by their own rules.

### DNS rebinding

Say an attacker owns `evil.example` and its name server. A victim on a home network opens `http://evil.example/`. The name server answers with the address of the attacker's web server, with a short TTL, and the page and its script load from there.

Then the attacker changes the answer to the address of a device inside the victim's network. Once the cached answers expire, the next lookup gives the device's address, and the script's requests to `http://evil.example/` go to the device. For the browser it is the same name, so the same origin: the script can read the device's answers.

The script gains the browser's place in the network, not the user's identity: its requests carry the cookies for `evil.example`, not the user's cookies for the device.

![The victim's browser loads a page and script from evil.example, which DNS first maps to the attacker's web server. When the short TTL ends, the new answer maps evil.example to a home device, and the script's request goes there.](figures/dns-rebinding.svg "DNS rebinding: one name, first the attacker's server, then a device inside the network.")

### Defences

- **Check the Host header**: the browser puts the URL's host name in each request's Host header, and a page cannot change it. A device that accepts only its own name or address turns away a request for `evil.example`.
- **Real authentication**: a device that needs a password the attacker does not know stays safe even when the script reaches it.
- **DNS pinning**: the browser keeps the first address it got for a name and ignores new answers for a while. Browsers pin only briefly, because sites do change address, so pinning alone does not stop rebinding.
- **Filtering resolvers**: a local DNS server or home router can refuse answers from outside domains that point to private addresses.

### Key terms

- **Origin**: the scheme, host name and port of a page's URL.
- **Same-origin policy**: the browser's rule that a script may read answers only from its own origin, unless another origin allows it.
- **Authoritative name server**: the name server that holds a domain's records and answers for its names.
- **Time to live (TTL)**: how many seconds a DNS answer may be cached.
- **DNS rebinding**: changing the address a name leads to while a page from that name is open, so that its script reaches another machine as the same origin.
- **Host header**: the part of an HTTP request that names the host the browser means to reach.

### Check yourself

```question
A page from `http://blog.example/` holds a script, and `blog.example` resolves to `198.51.100.7`. Does the same-origin policy let the script read `http://blog.example:8080/stats`? And `http://198.51.100.7/`?
---
Neither, unless they allow it. Port 8080 makes another origin. `http://198.51.100.7/` has another host, even though it is the same machine: the browser compares names, not addresses.
```

```question
A shop's name server gives `www.shop.example` a TTL of one hour. The shop moves its site and changes the record. A resolver cached the old answer ten minutes before. What does it give its users, and for how long?
---
The old address, for up to 50 more minutes: it answers from its cache until the hour is up. That is why sites lower the TTL well before they move.
```

```question
An office printer at `http://10.1.2.50/` serves its settings page with no login, whatever Host header a request carries. What check on the printer stops DNS rebinding, and why?
---
Accept only requests whose Host header is the printer's own address or name. A rebound request carries the attacker's domain there: the browser takes it from the page's URL, and a page cannot change it.
```

Chapter 18 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers DNS and its attacks.
