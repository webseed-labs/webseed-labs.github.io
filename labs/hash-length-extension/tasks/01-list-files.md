In this task you send a benign request to the server, to see how it answers. The request is:

```
http://www.seedlab-hashlen.com/?myname=<name>&uid=<need-to-fill>&lstcmd=1&mac=<need-to-calculate>
```

Use your real name for `<name>`. Do not use spaces. The server does not use this value, but it refuses a request without it. Your instructor can use it to see that the work is your own.

Two arguments are missing. For `uid`, pick a number from `~/lab/image_flask/app/LabHome/key.txt`. This file holds colon-separated `uid:key` lines. You can use any `uid` with its key. For example, use `1001` and its key `123456`.

The second missing argument is the MAC. You calculate it by joining the key and the request's arguments (`R`, the argument part only) with a colon in between:

```
Key:R = 123456:myname=JohnDoe&uid=1001&lstcmd=1
```

Calculate the MAC with this command:

```
$ echo -n "123456:myname=JohnDoe&uid=1001&lstcmd=1" | sha256sum
7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3  -
```

Then send the complete request. Put the URL in quotes, so the shell does not treat `&` as a command separator:

```
$ curl 'http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&mac=7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3'
```

The server answers with a web page. `curl` shows its HTML, and the lines of the list are in `<li>` tags.

**Task.** Send a `download` command to the server, and show that you get the result back. The server also accepts a request with both commands, like this one:

```
http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&download=secret.txt&mac=<mac>
```

> **Differs from SEED:** SEED sends the request from a browser. Here you use `curl`, which shows the page's HTML instead of drawing it.
