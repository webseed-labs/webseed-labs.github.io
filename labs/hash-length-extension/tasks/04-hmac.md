The attack worked because the server makes its MAC by hashing the key joined to the message. Now fix the server: make it use HMAC, the standard way to calculate a MAC, and work out why the attack then fails.

1. In `~/lab/image_flask/app/www/lab.py`, change the `verify_mac()` function to calculate the MAC with Python's `hmac` module, which the file already imports. Given a key and a message (both strings), the code below calculates the HMAC. Put it in place of the statement that sets `real_mac` now, indented like the lines around it:

   ```python
   real_mac = hmac.new(bytearray(key.encode('utf-8')),
                msg=message.encode('utf-8', 'surrogateescape'),
                digestmod=hashlib.sha256).hexdigest()
   ```

2. Restart the server, so that it runs your new code:

   ```
   $ sudo restart-server
   ```

3. Repeat Task 1: send a request to list files, with an HMAC as its MAC. This program calculates an HMAC with the key `123456`. Set `key` and `message` to your request's key and arguments (`R` in Task 1), and run it with `python3`. Save it as `mac.py`, say, but not as `hmac.py`: `import hmac` would then load your own file:

   ```python
   #!/bin/env python3

   import hmac
   import hashlib

   key='123456'
   message='lstcmd=1'
   mac = hmac.new(bytearray(key.encode('utf-8')),
                  msg=message.encode('utf-8', 'surrogateescape'),
                  digestmod=hashlib.sha256).hexdigest()
   print(mac)
   ```

> **Note:** `restart-server` restarts the server on this machine with your edited code. If your code has an error, it prints the error. Python finds some errors only when a request comes: `curl` then shows `Internal Server Error`, and `tail /var/log/seed/hashlen-server.log` shows what went wrong.

> **Questions:** A malicious request uses length extension to add extra commands. Why does it fail the MAC check when the client and the server use HMAC? Compare your answer with [HMAC](#concepts-hmac).

> **Differs from SEED:** SEED stops the containers, rebuilds them and starts them again. Here you run `sudo restart-server`.

> **Check:** the Check sends the running server two requests of its own, using the first key in `LabHome/key.txt`. It passes when the server refuses the one whose MAC is `sha256(key:message)` and accepts the one whose MAC is the HMAC-SHA256 of the message. If it fails, make sure you ran `sudo restart-server` after your edit.
