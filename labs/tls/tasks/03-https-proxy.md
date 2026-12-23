TLS can protect against the man-in-the-middle attack, but only if the underlying public-key infrastructure is secure. In this task you show a man-in-the-middle attack against TLS servers when the PKI is compromised: some trusted CA is compromised, or the server's private key is stolen.

You implement a simple HTTPS proxy called `mHTTPSproxy` (`m` stands for `mini`). The proxy joins the client and server programs from Tasks 1 and 2. It works as follows. You run the proxy on the `proxy` machine.

The proxy is a combination of a TLS client and a TLS server. To the browser, the proxy is just a server program. It takes the HTTP requests from the browser (the client) and returns HTTP responses. The proxy does not make any HTTP responses itself. It forwards the HTTP requests to the real web server, and gets the HTTP responses from it. To the real web server, the proxy is just a client program. After getting the response, the proxy forwards it to the browser, the real client. So by joining the client and server programs of the previous two tasks, you should get a basic proxy working.

The purpose of this task is to use the simple proxy to understand how the man-in-the-middle attack works when the PKI is compromised. It is not to implement a product-quality HTTPS proxy, because making a proxy work for every web server is not easy: many aspects of the HTTP protocol need to be considered. Since the focus of this lab is TLS, you can choose two different servers, and show that your proxy works for those. If you are interested in a product-quality HTTPS proxy, look at the open-source `mitmproxy`.

### Handling multiple HTTP requests

A browser may send several HTTP requests to the server at the same time. So after the proxy receives an HTTP request from the browser, it is better to start a thread to process that request, so the proxy can handle several requests at once. The following code shows how to start a thread for each TLS connection.

```python
import threading

while True:
    sock_for_browser, fromaddr = sock_listen.accept()
    ssock_for_browser = context_srv.wrap_socket(sock_for_browser,
                                                server_side=True)
    x = threading.Thread(target=process_request, args=(ssock_for_browser,))
    x.start()
```

The thread runs the `process_request` function, which forwards the HTTP request from the browser to the server, and then forwards the HTTP response from the server to the browser. Here is a code skeleton:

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

For this task SEED uses the host VM as the client, the victim, instead of the client container. In a real attack, when the victim tries to visit a web server (say `www.example.com`), you launch an attack to redirect the victim to your proxy. This is usually done by DNS attacks, BGP attacks or other redirection attacks. You do not do such an attack here. You add the following entry to the `/etc/hosts` file on the VM (`10.9.0.143` is the IP address of the proxy in this setup).

```
10.9.0.143   www.example.com
```

With this, you simulate the result of a redirection attack: the victim's traffic to the web server `www.example.com` is redirected to the attacker's machine, where your `mHTTPSproxy` is waiting for HTTP requests.

> **Note:** the victim is `curl` on `seed@VM` (or on the `client` machine). `/etc/hosts` already has a line for `www.example.com`, which sends the victim to the real (stand-in) site, and the first line that matches a name wins. So change that line to `10.9.0.143   www.example.com` instead of adding a second one. Edit the file in place, for example with `sudo nano /etc/hosts`: it is a mount point, as in a Docker container, so `sed -i` and other tools that replace the file by renaming a new one over it fail with "busy". The `client` machine reads the same file. To trust your CA, use `curl --cacert ca.crt https://www.example.com`.

> **Differs from SEED:** there is no browser, so the victim is `curl`, not Firefox. SEED adds a line to `/etc/hosts`; here the file already has one for `www.example.com`, which you change.

### The proxy setup

Changes to the VM's `/etc/hosts` file affect all the containers, because containers use Docker's embedded DNS server, which forwards external DNS lookups to the DNS servers configured on the VM, and the VM's DNS server uses the `/etc/hosts` file. So after the change above, on the proxy the IP address of `www.example.com` is also mapped to `10.9.0.143`. This is a problem, because the proxy needs to talk to the real web server.

SEED solves this by telling the proxy container to use an external DNS server (`8.8.8.8`). After making the change, go to the proxy and `ping www.example.com`. Make sure the responses come from the real web server, not from `10.9.0.143`.

> **Note:** the proxy has its own name table, `/etc/netns/proxy/hosts`, which is `/etc/hosts` inside the `proxy` machine. It maps `www.example.com`, `www.example.org` and `www.example.net` to the real sites (`10.8.0.11`, `10.8.0.12` and `10.8.0.13`), so the VM's change does not reach the proxy. Check it on the proxy with `getent hosts www.example.com`.

> **Differs from SEED:** there is no DNS server and no Internet, so SEED's `nameserver 8.8.8.8` does not apply: the proxy's own name table does its job, and `getent hosts` replaces SEED's `ping`.

### Task

Implement the simple `mHTTPSproxy`, and run it on the proxy machine. In this man-in-the-middle attack, assume that the attacker has compromised a trusted CA, and can use the CA's private key to make fake (but valid) certificates for any domain name. In this lab, the CA certificate you made in Task 2 is already trusted by the browser, and we assume this CA's private key is compromised, so you (the attacker) can use it to forge a certificate for any web server. Show your man-in-the-middle attack in the following scenarios:

- Launch the man-in-the-middle attack against your own server (the one from Task 2).
- Launch the man-in-the-middle attack on a real HTTPS website. Pick a website, find one that requires login, and use your proxy to steal the password. Many popular servers have complicated login mechanisms, so find a server that has a simple one. Remember to hide your password in your lab report if you use a real password.

> **Note:** use the stand-ins: `www.example.com`, `www.example.org` and `www.example.net`. `www.example.net` has a login form at `/`, which sends `username` and `password` to `/login` with a POST. Use `curl` for the victim, for example `curl --cacert ca.crt --data 'username=...&password=...' https://www.example.net/login` after you map the name, and make up the password.

> **Differs from SEED:** there is no real site; the stand-ins take its place.

### Cleanup

When you finish this task, remember to remove the CA's certificate from your browser, and to remove any entry that you added to `/etc/hosts` on the VM. Here, put the `www.example.com` line back to `10.8.0.11`, and remove your CA from `/usr/local/share/ca-certificates` if you added it.

> **Check:** the Check passes when a request through the proxy (`10.9.0.143:443`) for `www.example.com`, `www.example.org` or `www.example.net` returns that site's page, with a certificate that verifies against a CA that you made (as in Task 2), and the real site sees the request come from the proxy. The Check sets the name's address itself, so your `/etc/hosts` does not matter to it. Keep your proxy running on `proxy` while it runs.
