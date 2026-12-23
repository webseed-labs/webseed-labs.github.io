In this lab you attack Elgg, an open-source social network, with cross-site scripting (XSS). SEED has turned off Elgg's countermeasures. As the attacker, Samy, you steal the cookies of users who view your profile, and forge requests from their browsers. Then you write a worm that spreads between profiles, as the Samy worm did on MySpace in 2005. The last task defends against XSS with Content Security Policy (CSP).

### Origins and the same-origin policy

A page's origin is the scheme, host and port of its address. `https://www.example.com/a` and `https://www.example.com/b` share an origin; `http://www.example.com/a` and `https://shop.example.com/a` do not.

Browsers keep sites apart with the same-origin policy. A script runs with the origin of the page that holds it, wherever its code came from. It can read and change that page, and read answers from its own origin, but not another origin's, unless that origin allows it.

The policy cannot tell the site's own scripts from code that someone slipped into its pages.

### Cookies and sessions

When you log in, a site gives your browser a session cookie: a random value, the session ID, which the server links to your account. The browser sends the cookie back with its requests to the site, and the server treats them as yours.

While the session lasts, the session ID works like a password. And a request that a page of the site sends from your browser carries the cookie, whichever script sent it.

### Cross-site scripting

A site is open to XSS when it puts untrusted input into its pages without encoding it. Say a forum shows posts exactly as typed. If a post holds a `<script>` element, the browser cannot tell it from the forum's own code, and runs it, with the forum's origin, for everyone who reads the post. There are two common kinds:

- **Stored XSS**: the site saves the input, such as a post or a profile, and serves it to everyone who opens the page.
- **Reflected XSS**: the site copies part of a request, such as a search term in the URL, into its answer. The attacker gets the victim to open a link that holds the script.

### What an injected script can do

Running with the site's origin, in the victim's logged-in browser, an injected script can do what the site's own code can:

- read the page, and change what the victim sees;
- read the site's cookies, except HttpOnly ones;
- send requests to the site with the victim's cookie and any secret token the page holds, which the site takes as the victim's own;
- send what it finds to another server.

A stored script can also copy itself into the victim's own profile or posts. Everyone who views them then spreads it further: an XSS worm.

![The attacker saves a script in their profile on the web server. When the victim views that profile, the page brings the script, which runs in the victim's browser and sends the server a request as the victim.](figures/stored-xss.svg "Stored XSS: the site serves the attacker's script to every visitor.")

### Defences

- **Encode output**: turn the characters HTML treats as markup into entities, such as `<` into `&lt;`, before putting untrusted text into a page. The browser shows them as text. PHP's `htmlspecialchars()` does this.
- **Filter input**: pass any HTML the site must accept through a filter that keeps only safe tags and attributes.
- **HttpOnly cookies**: scripts cannot read them, so an injected script cannot steal the session cookie.
- **Content Security Policy (CSP)**: a response header that tells the browser where a page's scripts may come from. The browser runs only the scripts the policy allows.

### Key terms

- **Origin**: the scheme, host and port of a page's address.
- **Same-origin policy**: the browser's rule that keeps a script from reading other origins' pages and data, unless they allow it.
- **Session cookie**: a cookie holding a session ID, which tells the site who is logged in.
- **HttpOnly**: a cookie attribute that keeps scripts from reading the cookie; the browser still sends it.
- **XSS worm**: an injected script that copies itself into each victim's content.

### Check yourself

```question
A script runs in a page at `http://news.example.com/sport`. Which of these share its origin: `http://news.example.com/weather`, `http://news.example.com:8080/sport` and `http://example.com/sport`?
---
Only the first: the path does not count. The second has another port (8080, not 80), and the third another host.
```

```question
A recipe site shows comments as typed, and a search site shows the search term from its URL, both unencoded. Which kind of XSS does each allow, and who runs the attacker's script?
---
The comments allow stored XSS: everyone who opens that recipe runs it. The search page allows reflected XSS: only someone whose own request holds the script runs it, such as someone who opens a link the attacker sent.
```

```question
A bank marks its session cookie HttpOnly. An attacker finds a stored XSS hole in its message page. Are customers who open the message safe?
---
No. The script cannot read the cookie, but it runs in the bank's page, in the customer's logged-in browser. It can still send the bank requests, which carry the cookie, and read the answers.
```

Chapter 10 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the XSS attack in detail.
