In this task you see how PKI can defeat Man-In-The-Middle (MITM) attacks. Suppose Alice wants to visit `example.com` over HTTPS. She needs the public key of the `example.com` server. Alice generates a secret, encrypts it with the server's public key, and sends it to the server. If an attacker can intercept the communication between Alice and the server, the attacker can replace the server's public key with its own. Then Alice's secret is encrypted with the attacker's public key, so the attacker can read it. The attacker can forward the secret to the server using the server's public key. The secret is used to encrypt the communication between Alice and the server, so the attacker can decrypt it.

The goal of this task is to help you understand how PKI can defeat such MITM attacks. You emulate an MITM attack, and see how PKI defeats it. You first select a target website. This handout uses `www.example.com`. SEED suggests that you pick a popular site, such as a bank or a social network, to make the task more meaningful.

### Step 1: Setting up the malicious website

In Task 4 you set up an HTTPS website. You use the same Apache server to impersonate `www.example.com` (or the site you chose). Follow the instructions of Task 4 to add a `VirtualHost` entry to Apache's SSL configuration file: the `ServerName` should be `www.example.com`, but the rest of the configuration can be the same as in Task 4. In the real world you cannot get a valid certificate for `www.example.com`, so you use the same certificate that you used for your own server.

Your goal is this: when a user tries to visit `www.example.com`, you get the user to land on your server, which hosts a fake website for `www.example.com`. If this were a social network, the fake site could show a login page like the one on the real site. If users cannot tell the difference, they may type their credentials into the fake page, and so give them to the attacker.

### Step 2: Becoming the man in the middle

There are several ways to get the user's HTTPS request to land on your web server. One is to attack the routing, so the request is routed to your server. Another is to attack DNS, so when the victim's machine looks up the address of the real web server, it gets the address of yours. In this task you simulate the DNS attack. Instead of a real DNS cache poisoning attack, you modify the victim's `/etc/hosts` file to get the result of such an attack, by mapping `www.example.com` to your malicious web server:

```
10.9.0.80  www.example.com
```

### Step 3: Browse the target website

With everything set up, visit the target website and see what happens. Explain what you observe.

> **Note:** Visit `www.example.com` with `curl` or `openssl s_client` once you have mapped it in `/etc/hosts`. Keep the setup that worked for your own site in Task 4.

> **Differs from SEED:** there is no browser and no real site to impersonate, so the target is `www.example.com`, and you visit it with `curl` or `openssl s_client`.
