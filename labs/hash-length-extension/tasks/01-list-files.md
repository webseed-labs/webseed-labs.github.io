First use the server as a legitimate client does: one who knows a key, and so can compute the MAC of any request.

A request to list the server's files looks like this:

```
http://www.seedlab-hashlen.com/?myname=<name>&uid=<need-to-fill>&lstcmd=1&mac=<need-to-calculate>
```

- `myname` is your name, with no spaces. The server refuses a request without it, and the MAC covers it.
- `uid` is a user ID from `~/lab/image_flask/app/LabHome/key.txt`, whose lines are `uid:key` pairs. Any `uid` will do, with its key; the examples use `1001`, whose key is `123456`.
- `mac` is the SHA-256 hash of the key and the request's arguments (`R`, the argument part only), with a colon in between.

1. Join the key and `R` with a colon. For `JohnDoe` and `uid` `1001`:

   ```
   Key:R = 123456:myname=JohnDoe&uid=1001&lstcmd=1
   ```

2. Hash the result to get the MAC. `-n` keeps `echo` from adding a newline, which would change the hash:

   ```
   $ echo -n "123456:myname=JohnDoe&uid=1001&lstcmd=1" | sha256sum
   7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3  -
   ```

3. Send the complete request:

   ```
   $ curl 'http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&mac=7d5f750f8b3203bd963d75217c980d139df5d0e50d19d6dfdb8a7de1f8520ce3'
   ```

   The server answers with a web page, and `curl` shows the page's HTML instead of drawing it. The quotes around the URL stop the shell from treating `&` as a command separator.

4. Now send a `download` command, with a new MAC, and check that you get the file's content back. A request can carry both commands, like this one:

   ```
   http://www.seedlab-hashlen.com/?myname=JohnDoe&uid=1001&lstcmd=1&download=secret.txt&mac=<mac>
   ```

> **Questions:** What does the page say when the MAC is right? Change one character of `R` but send the old MAC: what does the server do, and why?

> **Differs from SEED:** SEED sends the request from a browser. Here you use `curl`.
