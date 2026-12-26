Now assume that an attacker has compromised the root CA you created in Task 1, and stolen its private key. The attacker can then generate any certificate with it. Here you see the consequence.

Design an experiment to show that the attacker can successfully launch MITM attacks on any HTTPS website. You can use the setting of Task 5, but this time the MITM attack must succeed. Success means that when the victim tries to visit a website but lands on the attacker's fake website, the browser raises no suspicion.

> **Note:** There is no browser here, so "raises no suspicion" means that your `curl` or `openssl s_client` visit, set up as in Task 4, succeeds without an error.

> **Questions:** Which checks does the fake site now pass that it failed in Task 5, and why? Could the real `www.example.com` do anything to stop this attack?

> **Differs from SEED:** SEED's victim uses Firefox; here `curl` or `openssl s_client` stands in for the victim's browser.

> **Check:** the Check passes when Apache, on `10.9.0.80:443`, gives for `www.example.com` a certificate that verifies against your own CA's `ca.crt` for that host name. Apache must be running: do not stop it or move its files while the Check runs.
