To exploit a Shellshock vulnerability in a bash-based CGI program, attackers need to pass their data to the vulnerable bash program, and the data need to be passed via an environment variable. In this task, you see how you can achieve this goal. The server has another CGI program, `getenv.cgi`, to help you identify what user data can get into the environment variables of a CGI program. It prints out all its environment variables.

```
#!/bin/bash_shellshock

echo "Content-type: text/plain"
echo
echo "****** Environment Variables ******"
strings /proc/$$/environ            (1)
```

### Task 2.A: Using a browser

SEED asks you to use a browser here. Line (1) prints out the contents of all the environment variables in the current process. A browser's request would give something like this. Please identify which environment variable(s)' values are set by the browser, and include your investigation results in the lab report.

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

> **Differs from SEED:** SEED's VM has a browser, with the HTTP Header Live extension to capture its requests. This machine has no browser.

### Task 2.A: Using `curl`

If we want to set the environment variable data to arbitrary values, we have to modify the behaviour of the browser, which is too complicated. Fortunately, there is a command-line tool called `curl`, which lets you control most of the fields in an HTTP request. Here are some of the useful options: (1) the `-v` option prints out the header of the HTTP request; (2) the `-A`, `-e` and `-H` options can set some fields in the request header, and you need to figure out what fields are set by each of them. Please include your findings in the lab report. Here are examples of how to use these options:

```
$ curl -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -A "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -e "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -H "AAAAAA: BBBBBB" -v www.seed-server.com/cgi-bin/getenv.cgi
```

Based on this experiment, please describe what options of `curl` can be used to inject data into the environment variables of the target CGI program.
