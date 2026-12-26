Here you emulate a Man-In-The-Middle (MITM) attack, and see how PKI defeats it.

Suppose Alice wants to visit `example.com` over HTTPS, so she needs the `example.com` server's public key. Alice generates a secret, encrypts it with the server's public key, and sends it to the server. An attacker who can intercept the communication between Alice and the server can replace the server's public key with its own. Alice's secret is then encrypted with the attacker's public key, so the attacker can read it, and forward it to the server under the server's public key. The secret encrypts the communication between Alice and the server, so the attacker can decrypt that too.

First select a target website. This handout uses `www.example.com`. SEED suggests that you pick a popular site, such as a bank or a social network, to make the task more meaningful.

### Step 1: Setting up the malicious website

You want a user who tries to visit `www.example.com` to land on your server, which hosts a fake website for `www.example.com`. If it were a social network, the fake site could show a login page like the real site's. Users who cannot tell the difference may type their credentials into the fake page, and so give them to the attacker.

Use the same Apache server as in Task 4 to impersonate `www.example.com` (or the site you chose). As in Task 4, add a `VirtualHost` entry to Apache's SSL configuration file, with `www.example.com` as its `ServerName`. The rest of the configuration can be the same as in Task 4. In the real world you cannot get a valid certificate for `www.example.com`, so use the certificate of your own server.

### Step 2: Becoming the man in the middle

There are several ways to get the user's HTTPS request to land on your web server. One is to attack the routing, so that the request is routed to your server. Another is to attack DNS: when the victim's machine looks up the real web server's address, it gets yours. Simulate the DNS attack. Instead of a real DNS cache poisoning attack, change the victim's `/etc/hosts` file to get the same result, by mapping `www.example.com` to your malicious web server:

```
10.9.0.80  www.example.com
```

### Step 3: Browse the target website

With everything set up, visit the target website and see what happens.

> **Note:** Visit `www.example.com` with `curl` or `openssl s_client` once you have mapped it in `/etc/hosts`. Keep the setup that worked for your own site in Task 4.

> **Questions:** What happens when you visit `www.example.com`? Which of the client's checks stops the attack, and why can the attacker not get past it? See [How a client checks a certificate](#concepts-how-a-client-checks-a-certificate).

> **Differs from SEED:** there is no browser and no real site to impersonate, so the target is `www.example.com`, and you visit it with `curl` or `openssl s_client`.
