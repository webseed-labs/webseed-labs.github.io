In static port forwarding, each port-forwarding tunnel forwards the data to a particular destination. If we want to forward data to multiple destinations, we need to set up multiple tunnels. For example, using port forwarding, we can successfully visit the blocked `example.com` website, but what if the firewall blocks many other sites? How do we avoid tediously establishing one SSH tunnel for each site? We can use dynamic port forwarding to solve this problem.

In the lab setup, the router already blocks `example.com`, so hosts on the internal network cannot access the `example.com` website. Please add firewall rules to the router, so two more websites are blocked. The choice of websites is up to individual students. Please provide evidence to show that the websites are indeed blocked.

> **Note:** If you did the lab task of Task 0, those rules are the ones this paragraph asks for.

### Task 2.1: Setting Up Dynamic Port Forwarding

We can use `ssh` to create a dynamic port-forwarding tunnel between `B` and `A`. We run the following command on host `B`. In dynamic port forwarding, `B` is often called the proxy.

```
$ ssh -4NT -D  <B's IP>:<B's port X>   <user id>@<A's IP>
```

Regarding B's IP, typically we use `0.0.0.0`, indicating that our port forwarding will listen to the connection from all the interfaces on B. After the tunnel is set up, we can test it using the `curl` command. We specify a proxy option, so `curl` will send its HTTP request to the proxy B, which listens on port `X`. The proxy forwards the data received on this port to the other end of the tunnel (host A), from where the data will be further forwarded to the target website. The type of proxy is called SOCKS version 5, so that is why we specify `socks5h`.

```
$ curl --proxy socks5h://<B's IP>:<B's port>  <blocked URL>
```

#### Lab task

Please demonstrate that you can visit all the blocked websites using `curl` from hosts `B`, `B1` and `B2` on the internal network.

> **Questions:** Please also answer the following questions:
>
> 1. Which computer establishes the actual connection with the intended web server?
> 2. How does this computer know which server it should connect to?

> **Note:** The blocked websites are the stand-ins `www.example.com` and the two you blocked in Task 0.

### Task 2.2: Testing the Tunnel Using Browser

> **Note:** This task is left out. Use `curl` as in Task 2.1.

> **Differs from SEED:** SEED tests the tunnel with Firefox on the VM, which reaches the internal network at `192.168.20.1`, and then asks you to run `tcpdump` on the router and to break the tunnel and describe what you see. WebSeed has no browser for these labs, and the VM is not on the internal network.

### Task 2.3: Writing a SOCKS Client Using Python

For port forwarding to work, we need to specify where the data should be forwarded to (the final destination). In the static case, this piece of information is provided when we set up the tunnel, i.e., it is hard-wired into the tunnel setup. In the dynamic case, the final destination is dynamic, not specified during the setup, so how can the proxy know where to forward the data?

Applications using a dynamic port forwarding proxy must tell the proxy where to forward their data. This is done through an additional protocol between the application and the proxy. A common protocol for such a purpose is the SOCKS (Socket Secure) protocol, which becomes a de facto proxy standard.

Since the application needs to interact with the proxy using the SOCKS protocol, the application software must have a native SOCKS support in order to use SOCKS proxies. `curl` has such a support (so does Firefox), but we cannot directly use this type of proxy for the `telnet` program, because it does not provide a native SOCKS support. In this task, we implement a very simple SOCKS client program using Python.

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

Please complete this program, and use it to access `http://www.example.com` from hosts `B`, `B1` and `B2`. The code given above is only for sending HTTP requests, not HTTPS requests (sending HTTPS requests is much more complicated due to the TLS handshake). For this task, students only need to send HTTP requests.

> **Note:** SEED's file is `socks_client.py` in `/home/seed/lab`. Copy it to another name before you edit it, and do not name your copy `socks.py`: Python would then import your program instead of the `socks` module.

> **Check:** the Check tests Task 2.1. It passes when `hostb1` gets `www.example.com`'s page through the SOCKS port of an `ssh` process on `hostb`, and the web site sees the request come from `hosta`. It also needs the router's egress rule for `www.example.com` to still stop `hostb1` from reaching the site directly. Keep the tunnel running when you press Check.
