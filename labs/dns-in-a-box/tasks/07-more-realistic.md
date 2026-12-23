In this task, we will make our miniature DNS system a little bit more realistic by adding the following name servers or records to our system.

- Adding 2 more root servers. The real-world DNS system has 13 different IP addresses for the root server. We will create 3 in this lab.
- Pick two of the TLDs registered with your root server, build a second-level domain for each of them, use your last name as the domain name. For example, if your last name is Smith, you need to build the name servers for the `smith.<tld1>` and `smith.<tld2>` domains. You need to host both domains on the same name server.

This task has no Check.

> **Note:** A new name server is another `named` process: give it its own address on a host (`ip addr add ADDR/24 dev eth0` in that host's tab), its own configuration folder, and its own working directory, pid file and session key (set in its options file, as the four servers' files do), so it does not clash with the one that is running.

> **Differs from SEED:** SEED runs each name server in a container of its own. Here there are no more containers to add.
