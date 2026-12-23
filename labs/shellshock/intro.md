### Hosts

This machine is both sides. You are the attacker at `10.9.0.1`. The web server is Apache at `10.9.0.5`, named `www.seed-server.com` in `/etc/hosts`. Apache is already running.

### The CGI programs

Two CGI programs sit in Apache's CGI folder, `/usr/lib/cgi-bin`: `vul.cgi`, which prints `Hello World`, and `getenv.cgi`, which prints its environment variables. Both start with `#!/bin/bash_shellshock`, the vulnerable bash. Try it:

```
$ curl http://www.seed-server.com/cgi-bin/vul.cgi
```

Copies of the two CGI programs and of the site file `server_name.conf` are in `~/lab` for you to read. The real ones are in `/usr/lib/cgi-bin` and `/etc/apache2/sites-available`. Change those with `sudo`.

### Tools

`curl`, `nc` and `sudo` are installed. There is no web browser: use `curl` where SEED's handout offers a browser. Both terminal tabs are on the attacker, `10.9.0.1`; the second, `seed@VM (2)`, is for Task 4's listener.

### The Checks

Tasks 3 to 5 have a Check button. Checks 3 and 4 look at this machine's `/tmp` folder and its network connections, and change nothing. Check 5 sends `vul.cgi` a request of its own, and cleans up after it. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED runs the web server in a Docker container, and you attack it from the VM. Here there are no containers: Apache runs on this machine, with the container's address, and you are the attacker on the same machine. SEED asks you to add `www.seed-server.com` to `/etc/hosts`; here it is already there. SEED's VM has a browser; this machine has none. The Check buttons are an extra: SEED has none.
