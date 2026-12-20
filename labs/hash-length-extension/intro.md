A server accepts commands only if each request carries a MAC. A MAC made as `hash(key:message)` looks safe, but it is not: a hash length extension attack lets you add to the message and still compute a valid MAC without knowing the key. In this lab you send requests to a web server, build the padding, forge a request that the server accepts, and then fix the server with HMAC.

The server is SEED's Flask program. It runs on this machine as `www.seedlab-hashlen.com` (`10.9.0.80`). Your work folder is `~/lab` (`/home/seed/lab`). The server's files are in `~/lab/image_flask/app`. The `www` folder holds its code, and `LabHome` holds `key.txt`, the list of `uid:key` pairs, and `secret.txt`. The server accepts two commands: `lstcmd` lists the files in `LabHome`, and `download` returns a file from `LabHome`.

`curl`, `gcc`, `openssl`, `python3` and `sha256sum` are installed. The machine has no Internet access and no web browser. Use `curl` to send requests.

> **Differs from SEED:** SEED runs the server in a container and uses a web browser. Here the server is a plain process on this machine, and you send requests with `curl`. After you edit `www/lab.py` in Task 4, run `sudo restart-server` instead of rebuilding the container. The Check buttons are an extra: SEED has none.
