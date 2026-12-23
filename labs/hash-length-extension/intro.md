### The server

The server is SEED's Flask program. It runs on this machine as `www.seedlab-hashlen.com` (`10.9.0.80`). The server accepts two commands: `lstcmd` lists the files in `LabHome`, and `download` returns a file from `LabHome`.

### Files

Your work folder is `~/lab` (`/home/seed/lab`). The server's files are in `~/lab/image_flask/app`. The `www` folder holds its code, and `LabHome` holds `key.txt`, the list of `uid:key` pairs, and `secret.txt`.

The server runs the code in that folder. After you edit `www/lab.py` in Task 4, run `sudo restart-server`: it restarts the server with your edited code, and if your code has an error, it prints the error.

### Tools

`curl`, `gcc`, `openssl`, `python3` and `sha256sum` are installed. The machine has no Internet access and no web browser. Use `curl` to send requests.

### The Checks

Tasks 3 and 4 have a Check button. Check 3 reads the server's log of requests, which only root can read. Check 4 sends two requests of its own to the running server. Neither changes your files. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED runs the server in a container and uses a web browser. Here the server is a plain process on this machine, at the container's address, and you send requests with `curl`. In Task 4, SEED rebuilds the container after you edit the server's code; here you run `sudo restart-server` instead. WebSeed adds a log of the server's requests, for Check 3. The Check buttons are an extra: SEED has none.
