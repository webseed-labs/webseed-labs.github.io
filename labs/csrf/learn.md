In this lab you attack Elgg, an open-source social network, with cross-site request forgery (CSRF). A CSRF attack involves a victim user, a trusted site and a malicious site. While the victim holds an active session with the trusted site, the malicious site injects an HTTP request for the trusted site into that session. SEED has turned off Elgg's countermeasures against CSRF.

As the attacker, Samy, you build pages on your own site, `www.attacker32.com`, that make Alice's browser send Elgg requests to add Samy as her friend and to change her profile. Then you turn Elgg's secret-token countermeasure back on, and experiment with SameSite cookies.

### Sessions and cookies

HTTP is stateless: each request stands alone. When you log in, a site gives your browser a session cookie, a random value that the server links to your account. The browser sends it with each request to the site, and the server treats any request that carries it as yours.

The browser picks a request's cookies by where the request goes, not by which page caused it. So a request to a site normally carries that site's cookies, even when another site's page sent it. Recent browsers hold back cookies from some cross-site requests by default; this lab's Firefox is set to accept all cookies, as Task 2 explains.

### Cross-site requests

A page can make your browser send requests to any site. Some go by themselves: while the page loads, the browser fetches each image with a GET request, wherever its address points. A link sends a GET request when you click it. A form sends a GET or POST request when it is submitted, and a script can submit a form with no click from you.

Two addresses are on the same site when they have the same scheme and their host names share a registrable domain, the part someone registers, such as `example.com`. A request is cross-site when the page that sent it is on another site. A site is wider than an origin (scheme, host and port): `www.example.com` and `shop.example.com` are two origins on one site.

### Cross-site request forgery

A forged request comes from the victim's own browser, carries the victim's session cookie, and has the same URL and parameters as one from the site's own pages. A server that checks only the cookie cannot tell them apart, so it acts as if the victim had sent it.

So an attacker who knows what a site's requests look like can make a logged-in visitor do whatever one request does. Say a bank moves money on a request with the recipient and the amount in its URL. Any page that makes a customer's browser fetch that URL moves their money. The attacker never learns the victim's cookie: the browser adds it.

![The victim logs in to the trusted site and gets a session cookie. Later the victim opens the attacker's page, which makes the browser send the trusted site a request with that cookie. The site acts on it as the victim's.](figures/forged-request.svg "CSRF: the attacker's page makes the victim's browser send the trusted site a request, with the victim's cookie.")

### Defences

- **Secret tokens**: the site puts an unpredictable value, tied to the session, in its own pages and forms, and refuses any request that changes something without it. A forged request lacks it, as long as the attacker cannot learn or guess it. Task 4 asks you why they cannot.
- **SameSite cookies**: a cookie's `SameSite` attribute sets when the browser may send that cookie with requests that another site's page caused. Task 5 lets you try the settings.
- **Origin checks**: browsers add an `Origin` header to POST requests, naming the origin of the page that sent them. The server can refuse a request that changes something when its `Origin` belongs to another site.

### Key terms

- **Session cookie**: a cookie holding a random ID that tells the site who is logged in.
- **Same site**: having the same scheme and registrable domain, as `https://www.example.com` and `https://shop.example.com` do.
- **Cross-site request**: a request to one site, sent by a page from another site.
- **Cross-site request forgery (CSRF)**: making a victim's browser send a trusted site a request the victim did not intend, which the site accepts because of the victim's cookie.
- **Secret token**: an unpredictable value that a site puts in its own pages and expects back with each request that changes something.
- **SameSite**: a cookie attribute that limits when the browser sends the cookie with cross-site requests.

### Check yourself

```question
A page at `https://blog.example.org/` sends requests to `https://www.example.org/` and to `https://example.net/`. Which requests are cross-site, and which are cross-origin?
---
Only the request to `example.net` is cross-site: its registrable domain is different. Both are cross-origin: `blog.example.org` and `www.example.org` are different hosts, on the same site.
```

```question
A bank changes its transfer request from GET to POST, and still checks only the session cookie. Does that stop CSRF?
---
No. A page on another site can hold a form that posts to the bank, and a script can submit it as soon as the page opens. The browser adds the bank's cookie to that request too.
```

```question
A shop puts a random value in a second cookie at login, and refuses any request that comes without that cookie. Does this stop CSRF?
---
No. The browser adds all of the shop's cookies to a forged request, that one too. A secret token helps only when the request must carry it in its URL or body, which the browser does not fill in by itself.
```

Chapter 10 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the CSRF attack in detail.
