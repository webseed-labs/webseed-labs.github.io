In September 2014 a severe vulnerability was found in bash. It was nicknamed Shellshock, and it can be launched remotely or from the local machine. In this lab you attack it, so you understand how it works and what lessons it holds. The lab covers Shellshock, environment variables, function definitions in bash, and Apache with CGI programs.

Many web servers run CGI programs, and many CGI programs are shell scripts. Before the script runs, the server starts a shell, and a remote user triggers that. If the shell is a vulnerable bash, the user can run commands on the server.

This machine is both sides. You are the attacker at `10.9.0.1`. The web server is Apache at `10.9.0.5`, named `www.seed-server.com` in `/etc/hosts`. Apache is already running. Two CGI programs sit in Apache's CGI folder, `/usr/lib/cgi-bin`: `vul.cgi`, which prints `Hello World`, and `getenv.cgi`, which prints its environment variables. Both start with `#!/bin/bash_shellshock`, the vulnerable bash. Try it:

```
$ curl http://www.seed-server.com/cgi-bin/vul.cgi
```

Copies of the two CGI programs and of the site file `server_name.conf` are in `~/lab` for you to read. The real ones are in `/usr/lib/cgi-bin` and `/etc/apache2/sites-available`. Change those with `sudo`. The CGI programs run as the user `www-data`.

`curl`, `nc` and `sudo` are installed. There is no web browser.

> **Differs from SEED:** there are no containers: Apache runs on this machine, and you are the attacker on the same machine. There is no browser, so use `curl` where SEED offers a browser. The Check buttons are an extra: SEED has none.
