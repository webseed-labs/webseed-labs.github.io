In the tasks so far you saw the damage when a developer calculates a MAC by joining the key and the message. In this task you fix the developer's mistake. The standard way to calculate a MAC is HMAC.

Change the server program's `verify_mac()` function, in `~/lab/image_flask/app/www/lab.py`, to calculate the MAC with Python's `hmac` module. Given a key and a message (both strings), you calculate the HMAC like this. If you copy and paste the code, check that the `'` characters are plain quotes:

```python
real_mac = hmac.new(bytearray(key.encode('utf-8')),
             msg=message.encode('utf-8', 'surrogateescape'),
             digestmod=hashlib.sha256).hexdigest()
```

After you make the change, run this command in a terminal. The server then runs your new code:

```
$ sudo restart-server
```

> **Note:** `restart-server` restarts the server on this machine with your edited code. If your code has an error, it prints the error.

Repeat Task 1: send a request to list files, with an HMAC as the MAC. If the chosen key is `123456`, this program calculates the HMAC:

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

> **Questions:** Explain in your report why a malicious request that uses length extension and extra commands fails the MAC check when the client and the server use HMAC.

> **Differs from SEED:** SEED stops the containers, rebuilds them and starts them again. Here you run `sudo restart-server`.

> **Check:** the Check sends the running server two requests of its own, using the first key in `LabHome/key.txt`. It passes when the server refuses the one whose MAC is `sha256(key:message)` and accepts the one whose MAC is the HMAC-SHA256 of the message. If it fails, make sure you ran `sudo restart-server` after your edit.
