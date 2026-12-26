Now make your miniature DNS system a little more realistic, with more name servers and records.

> **Note:** A new name server is another `named` process: give it its own address on a host (`ip addr add ADDR/24 dev eth0` in that host's tab), its own configuration folder, and its own working directory, pid file and session key (set in its options file, as the four servers' files do), so it does not clash with the one that is running.

1. Add 2 more root servers. The real-world DNS system has 13 different IP addresses for the root server; yours will have 3.
2. Pick two of the TLDs registered with your root server, and build a second-level domain under each, named with your last name. If your last name is Smith, for example, build the name servers for the `smith.<tld1>` and `smith.<tld2>` domains. Host both domains on the same name server.

This task has no Check.

> **Differs from SEED:** SEED runs each name server in a container of its own. Here there are no more containers to add.
