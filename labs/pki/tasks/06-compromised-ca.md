In this task, assume that the root CA created in Task 1 is compromised by an attacker, and its private key is stolen. The attacker can then generate any certificate using this CA's private key. In this task you see the consequence of such a compromise.

Design an experiment to show that the attacker can successfully launch MITM attacks on any HTTPS website. You can use the same setting as in Task 5, but this time you must show that the MITM attack succeeds: the browser raises no suspicion when the victim tries to visit a website but lands on the MITM attacker's fake website.

> **Note:** There is no browser here, so "raises no suspicion" means that your `curl` or `openssl s_client` visit, set up as in Task 4, succeeds without an error.

> **Differs from SEED:** SEED's victim uses Firefox; here `curl` or `openssl s_client` stands in for the victim's browser.

> **Check:** the Check passes when Apache, on `10.9.0.80:443`, gives for `www.example.com` a certificate that verifies against your own CA's `ca.crt` for that host name. Apache must be running: do not stop it or move its files while the Check runs.
