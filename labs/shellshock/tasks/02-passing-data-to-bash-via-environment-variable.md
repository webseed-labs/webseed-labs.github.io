To exploit Shellshock in a bash-based CGI program, an attacker must pass data to the vulnerable bash, and the data must arrive in an environment variable ([CGI programs](#concepts-cgi-programs)). In this task you find out how. The server has another CGI program, `getenv.cgi`, which prints out all its environment variables. With it you can see which user data get into the environment variables of a CGI program.

```
#!/bin/bash_shellshock

echo "Content-type: text/plain"
echo
echo "****** Environment Variables ******"
strings /proc/$$/environ            (1)
```

### Task 2.A: Using a browser

Line (1) prints out the contents of all the environment variables in the current process. SEED asks you to use a browser here. A browser's request would give something like this, and you identify which environment variables' values the browser set:

```
****** Environment Variables ******
HTTP_HOST=www.seed-server.com
HTTP_USER_AGENT=Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:83.0) ...
HTTP_ACCEPT=text/html,application/xhtml+xml,application/xml;q=0.9, ...
HTTP_ACCEPT_LANGUAGE=en-US,en;q=0.5
HTTP_ACCEPT_ENCODING=gzip, deflate
...
```

> **Note:** this machine has no browser, so you cannot do this part with one. Use the `curl` part below, with `curl -v` to see the request.

> **Questions:** Which environment variables' values did the request set?

> **Differs from SEED:** SEED's VM has a browser, with the HTTP Header Live extension to capture its requests. This machine has no browser.

### Task 2.B: Using `curl`

To set the environment variables to arbitrary values, you would have to modify the behaviour of the browser, which is too complicated. `curl`, a command-line tool, lets you control most of the fields in an HTTP request. Some useful options:

- `-v` prints out the header of the HTTP request.
- `-A`, `-e` and `-H` set fields in the request header. Find out which field each one sets.

These commands use them:

```
$ curl -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -A "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -e "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -H "AAAAAA: BBBBBB" -v www.seed-server.com/cgi-bin/getenv.cgi
```

> **Questions:** Which field of the request does each of `-A`, `-e` and `-H` set? Which options of `curl` can inject data into the environment variables of the target CGI program?
