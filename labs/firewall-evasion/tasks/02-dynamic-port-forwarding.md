A static tunnel forwards data to one destination, so reaching several destinations takes several tunnels. Port forwarding can get you to the blocked `example.com` website, but the firewall may block many other sites, and one SSH tunnel per site is tedious. In this task one tunnel, with dynamic port forwarding, reaches them all (see [Dynamic forwarding and SOCKS](#concepts-dynamic-forwarding-and-socks)).

The router already blocks `example.com`, so the hosts on the internal network cannot reach that website. Add firewall rules to the router so that two more websites are blocked, and check that they are.

> **Note:** If you did the lab task of Task 0, those rules are the ones this paragraph asks for.

### Task 2.1: Setting Up Dynamic Port Forwarding

`ssh` creates a dynamic port-forwarding tunnel between `B` and `A`. Run this command on host `B`, which in dynamic port forwarding is often called the proxy:

```
ssh -4NT -D  <B's IP>:<B's port X>   <user id>@<A's IP>
```

For B's IP you usually give `0.0.0.0`: the tunnel then listens for connections on all of B's interfaces.

Test the tunnel with `curl`. Its proxy option makes `curl` send its HTTP request to the proxy, B, which listens on port `X`. The proxy forwards the data through the tunnel to its other end, host A, and A forwards it to the target website. This type of proxy is SOCKS version 5, which is why the URL says `socks5h`:

```
curl --proxy socks5h://<B's IP>:<B's port>  <blocked URL>
```

#### Lab task

Here B is `hostb` (`192.168.20.99`) and A is `hosta` (`10.8.0.99`, user `root`, password `dees`).

1. On `hostb`, create the dynamic port-forwarding tunnel to `hosta`. As in Task 1, the command keeps running and prints nothing: leave it, and use other terminals.
2. With `curl` through the proxy, visit all the blocked websites from hosts `B`, `B1` and `B2` on the internal network: `hostb`, `hostb1` and `hostb2`. The blocked websites are the stand-ins `www.example.com` and the two you blocked in Task 0.

> **Questions:**
>
> 1. Which computer makes the actual connection with the intended web server?
> 2. How does this computer know which server it should connect to?

### Task 2.2: Testing the Tunnel Using Browser

> **Note:** This task is left out. Use `curl` as in Task 2.1.

> **Differs from SEED:** SEED tests the tunnel with Firefox on the VM, which reaches the internal network at `192.168.20.1`, and then asks you to run `tcpdump` on the router and to break the tunnel and describe what you see. WebSeed has no browser for these labs, and the VM is not on the internal network.

### Task 2.3: Writing a SOCKS Client Using Python

For port forwarding to work, the tunnel must know where to forward the data: its final destination. A static tunnel is told when you set it up, so the destination is hard-wired into the tunnel. A dynamic tunnel is not told at setup, so how does the proxy know where to forward the data?

The application tells it, using an extra protocol between the application and the proxy. A common protocol for this is SOCKS (Socket Secure), a de facto proxy standard. So an application can use a SOCKS proxy only if it supports SOCKS itself. `curl` does, and so does Firefox, but `telnet` does not, so it cannot use this type of proxy directly. In this task you write a very simple SOCKS client in Python:

```
#!/bin/env python3
import socks

s = socks.socksocket()
s.set_proxy(socks.SOCKS5, "<proxy's IP>", <proxy's port>)
s.connect(("<server's IP or hostname>", <server's port>))

hostname = "www.example.com"
req = b"GET / HTTP/1.0\r\nHost: " + hostname.encode('utf-8') + b"\r\n\r\n"
s.sendall(req)
response = s.recv(2048)
while response:
  print(response.split(b"\r\n"))
  response = s.recv(2048)
```

#### Lab task

> **Note:** SEED's file is `socks_client.py` in `/home/seed/lab`. Copy it to another name before you edit it (`cp socks_client.py my_client.py`), and do not name your copy `socks.py`: Python would then import your program instead of the `socks` module.

1. Complete the program.
2. Use it to visit `http://www.example.com` from hosts `B`, `B1` and `B2`, through the proxy from Task 2.1. Every host sees the same files, so one copy will do: `python3 /home/seed/lab/my_client.py`.


The program sends only HTTP requests, not HTTPS requests: sending HTTPS requests is much more complicated, because of the TLS handshake. HTTP is all this task needs.

> **Check:** the Check tests Task 2.1. It passes when `hostb1` gets `www.example.com`'s page through the SOCKS port of an `ssh` process on `hostb`, and the web site sees the request come from `hosta`. It also needs the router's egress rule for `www.example.com` to still stop `hostb1` from reaching the site directly. Keep the tunnel running when you press Check.
