In this lab you go through the steps of RSA on real numbers: you derive a private key, encrypt, decrypt, sign and verify. You write C programs that use the BIGNUM functions of the OpenSSL library, because RSA's numbers are far too big for ordinary integers. At the end you check by hand the signature on an X.509 certificate.

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's sample program `bn_sample.c` and its `Makefile`. `gcc`, `make`, `openssl` and `python3` are installed. Task 6's web site, `www.example.org`, runs on this machine at `10.9.0.80`. The machine has no Internet access.

> **Differs from SEED:** the Check buttons are an extra. For Tasks 1 to 4, Check reads one answer file in `~/lab` (`task1.txt` to `task4.txt`) and compares it with the expected value, so you write each result to its file. SEED does not ask for these files. Task 6 uses a local web server instead of a real one, because this machine has no Internet. See Task 6.
