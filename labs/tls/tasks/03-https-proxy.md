TLS stops a man in the middle only while the PKI holds ([Why verification stops a man in the middle](#concepts-why-verification-stops-a-man-in-the-middle)). In this task it does not: a trusted CA is compromised, or a server's private key is stolen. You use that to read what a victim sends a web site, through a simple HTTPS proxy.

The proxy is `mHTTPSproxy` (`m` stands for `mini`), and you run it on the `proxy` machine. It joins your client and server programs from Tasks 1 and 2:

- To the browser, the real client, the proxy is a server. It takes the browser's HTTP requests and returns HTTP responses.
- To the real web server, the proxy is a client. It forwards each request to the server and gets the response.
- The proxy makes no responses itself. It forwards each response from the server to the browser.

The aim is to see how the attack works, not to build a product-quality proxy. Making a proxy work for every web server is not easy, because many parts of HTTP come into play. Choose two different servers and show that your proxy works for those. For a product-quality HTTPS proxy, look at the open-source `mitmproxy`.

### Handling multiple HTTP requests

A browser may send several HTTP requests at the same time. So start a thread for each request the proxy receives, and the proxy can handle several at once. This code starts a thread for each TLS connection:

```python
import threading

while True:
    sock_for_browser, fromaddr = sock_listen.accept()
    ssock_for_browser = context_srv.wrap_socket(sock_for_browser,
                                                server_side=True)
    x = threading.Thread(target=process_request, args=(ssock_for_browser,))
    x.start()
```

The thread runs `process_request`, which forwards the HTTP request from the browser to the server, then the HTTP response from the server to the browser. Here is a skeleton:

```python
def process_request(ssock_for_browser):
    hostname = 'www.example.com'

    # Make a connection to the real server
    sock_for_server  = socket.create_connection((hostname, 443))
    ssock_for_server = ... # [Code omitted]: Wrap the socket using TLS

    request = ssock_for_browser.recv(2048)

    if request:
        # Forward request to server
        ssock_for_server.sendall(request)

        # Get response from server, and forward it to browser
        response = ssock_for_server.recv(2048)
        while response:
            ssock_for_browser.sendall(response) # Forward to browser
            response = ssock_for_server.recv(2048)

    ssock_for_browser.shutdown(socket.SHUT_RDWR)
    ssock_for_browser.close()
```

### The client setup

The victim is `curl` on `seed@VM` (or on the `client` machine). In a real attack, when the victim visits a web server such as `www.example.com`, you redirect it to your proxy. That is usually done with a DNS attack, a BGP attack or another redirection attack. You do not attack here. Instead you simulate the result in the VM's `/etc/hosts`, with this entry (`10.9.0.143` is the proxy's IP address):

```
10.9.0.143   www.example.com
```

`/etc/hosts` already has a line for `www.example.com`, which sends the victim to the real (stand-in) site, and the first line that matches a name wins. So change that line to `10.9.0.143   www.example.com` instead of adding a second one. Edit the file in place, for example with `sudo nano /etc/hosts`. It is a mount point, as in a Docker container, so `sed -i` and other tools that replace the file by renaming a new one over it fail with "busy". The `client` machine reads the same file.

The victim's traffic for `www.example.com` now goes to the attacker's machine, where your `mHTTPSproxy` waits for HTTP requests. To have the victim trust your CA, use `curl --cacert ca.crt https://www.example.com`.

> **Differs from SEED:** there is no browser, so the victim is `curl`, not Firefox. SEED adds a line to `/etc/hosts`; here the file already has one for `www.example.com`, which you change.

### The proxy setup

The proxy must still reach the real web server, so its own lookups of `www.example.com` must not lead back to `10.9.0.143`.

The proxy has its own name table, `/etc/netns/proxy/hosts`, which is `/etc/hosts` inside the `proxy` machine. It maps `www.example.com`, `www.example.org` and `www.example.net` to the real sites (`10.8.0.11`, `10.8.0.12` and `10.8.0.13`), so the VM's change does not reach the proxy. Check it on the proxy with `getent hosts www.example.com`. Your own server's name from Task 2 is not in this table: to reach your server through the proxy, add the name there too, with `10.9.0.43`.

> **Differs from SEED:** in SEED, a change to the VM's `/etc/hosts` reaches all the containers, through Docker's embedded DNS server. So SEED tells the proxy container to use an external DNS server (`8.8.8.8`), and checks with `ping www.example.com` that the responses come from the real web server. There is no DNS server and no Internet here, so SEED's `nameserver 8.8.8.8` does not apply: the proxy's own name table does its job, and `getent hosts` replaces SEED's `ping`.

### Task

Assume you, the attacker, have compromised a trusted CA, and can use its private key to make fake (but valid) certificates for any domain name. The CA you made in Task 2 plays that CA: the victim trusts it, and you hold its key.

1. Write `mHTTPSproxy` from the code above and your programs from Tasks 1 and 2, and run it on the `proxy` machine. Give its server side a certificate that your CA made for the site it poses as.
2. Launch the man-in-the-middle attack against your own server, the one from Task 2.
3. Launch it against a site with a login, and use your proxy to steal the password. `www.example.net` has a login form at `/`, which sends `username` and `password` to `/login` with a POST. As the victim, log in with `curl`, for example `curl --cacert ca.crt --data 'username=...&password=...' https://www.example.net/login` after you map the name. Make up the password.

> **Questions:** Could the victim tell that its traffic went through your proxy? Why did your forged certificate pass the victim's checks?

> **Differs from SEED:** there is no real site; the stand-ins take its place (`www.example.com`, `www.example.org` and `www.example.net`). SEED attacks a real HTTPS website with a simple login, and asks you to hide your password in your report if you use a real one.

### Cleanup

When you finish, put the `www.example.com` line in `/etc/hosts` back to `10.8.0.11`, and remove any other entry you added. Remove your CA from `/usr/local/share/ca-certificates` if you added it. (SEED also removes the CA's certificate from the browser.)

> **Check:** the Check passes when a request through the proxy (`10.9.0.143:443`) for `www.example.com`, `www.example.org` or `www.example.net` returns that site's page, with a certificate that verifies against a CA that you made (as in Task 2), and the real site sees the request come from the proxy. The Check sets the name's address itself, so your `/etc/hosts` does not matter to it. Keep your proxy running on `proxy` while it runs.
