TLS 能挡住中间人，前提是 PKI 没有失守（[为什么验证能挡住中间人](#concepts-why-verification-stops-a-man-in-the-middle)）。在这个任务中，PKI 失守了：一个受信任的 CA 被攻破，或者一台服务器的私钥被盗。你借此通过一个简单的 HTTPS 代理，读取受害者发给网站的内容。

这个代理叫 `mHTTPSproxy`（`m` 代表 `mini`），你在 `proxy` 机器上运行它。它把你在任务 1 和任务 2 中写的客户端程序和服务器程序合在一起：

- 对浏览器（真正的客户端）来说，代理是服务器。它接收浏览器的 HTTP 请求，并返回 HTTP 响应。
- 对真正的网站服务器来说，代理是客户端。它把每个请求转发给服务器，并取回响应。
- 代理自己不生成响应。它把服务器的每个响应转发给浏览器。

目的是弄清攻击是怎样实现的，而不是做产品级的代理。要让代理适用于所有网站服务器并不容易，因为会涉及 HTTP 的许多方面。选两台不同的服务器，证明你的代理对它们有效。想要产品级的 HTTPS 代理，可以看看开源的 `mitmproxy`。

### 处理多个 HTTP 请求

浏览器可能同时发送好几个 HTTP 请求。所以代理每收到一个请求就启动一个线程，这样它就能同时处理多个请求。下面的代码为每个 TLS 连接启动一个线程：

```python
import threading

while True:
    sock_for_browser, fromaddr = sock_listen.accept()
    ssock_for_browser = context_srv.wrap_socket(sock_for_browser,
                                                server_side=True)
    x = threading.Thread(target=process_request, args=(ssock_for_browser,))
    x.start()
```

线程运行 `process_request`，它先把浏览器的 HTTP 请求转发给服务器，再把服务器的 HTTP 响应转发给浏览器。下面是代码框架：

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

### 客户端设置

受害者是 `seed@VM` 上（或 `client` 机器上）的 `curl`。在真实的攻击中，受害者访问 `www.example.com` 这样的网站服务器时，你会把它重定向到你的代理。通常的做法是 DNS 攻击、BGP 攻击或其他重定向攻击。这里不做攻击，而是在虚拟机的 `/etc/hosts` 里用下面这个条目模拟攻击的结果（`10.9.0.143` 是代理的 IP 地址）：

```
10.9.0.143   www.example.com
```

`/etc/hosts` 里已经有一行 `www.example.com`，它把受害者送往真正的（替身）网站，而且同一个名字以排在前面的匹配行为准。所以把那一行改成 `10.9.0.143   www.example.com`，不要再加第二行。直接在原文件上编辑，比如用 `sudo nano /etc/hosts`。它和 Docker 容器里一样，是一个挂载点。所以 `sed -i` 这类先写新文件、再改名覆盖原文件的工具会失败，报错“busy”。`client` 机器读的是同一个文件。

现在，受害者发往 `www.example.com` 的流量会到达攻击者的机器，你的 `mHTTPSproxy` 在那里等待 HTTP 请求。要让受害者信任你的 CA，使用 `curl --cacert ca.crt https://www.example.com`。

> **Differs from SEED:** 这里没有浏览器，所以受害者是 `curl`，不是 Firefox。SEED 在 `/etc/hosts` 里添加一行；这里文件中已经有 `www.example.com` 的一行，你要修改它。

### 代理设置

代理仍然要能访问真正的网站服务器，所以它自己查询 `www.example.com` 时，结果不能指回 `10.9.0.143`。

代理有自己的名称表 `/etc/netns/proxy/hosts`，也就是 `proxy` 机器里的 `/etc/hosts`。它把 `www.example.com`、`www.example.org` 和 `www.example.net` 映射到真正的网站（`10.8.0.11`、`10.8.0.12` 和 `10.8.0.13`），所以虚拟机上的修改影响不到代理。在代理上用 `getent hosts www.example.com` 检查一下。你在任务 2 中给自己服务器起的名字不在这个表里：要通过代理访问你的服务器，把这个名字也加进去，地址是 `10.9.0.43`。

> **Differs from SEED:** 在 SEED 中，对虚拟机 `/etc/hosts` 的修改会经由 Docker 内置的 DNS 服务器影响所有容器。所以 SEED 让代理容器使用外部 DNS 服务器（`8.8.8.8`），并用 `ping www.example.com` 确认应答来自真正的网站服务器。这里既没有 DNS 服务器，也没有互联网，所以 SEED 的 `nameserver 8.8.8.8` 用不上：代理自己的名称表起到同样的作用，`getent hosts` 代替了 SEED 的 `ping`。

### 任务

假设你作为攻击者，已经攻破了一个受信任的 CA，可以用它的私钥为任意域名制作假的（但有效的）证书。你在任务 2 中建立的 CA 就扮演这个 CA：受害者信任它，而你持有它的密钥。

1. 根据上面的代码，以及你在任务 1 和任务 2 中写的程序，编写 `mHTTPSproxy`，并在 `proxy` 机器上运行它。给它的服务器一端配一张证书，由你的 CA 为它所冒充的网站制作。
2. 对你自己的服务器（任务 2 中的那台）发起中间人攻击。
3. 对需要登录的网站发起攻击，用你的代理窃取密码。`www.example.net` 在 `/` 有一个登录表单，它用 POST 把 `username` 和 `password` 发送到 `/login`。改好名字映射之后，以受害者的身份用 `curl` 登录，例如 `curl --cacert ca.crt --data 'username=...&password=...' https://www.example.net/login`。密码随便编一个。

> **Questions:** 受害者能看出它的流量经过了你的代理吗？你伪造的证书为什么能通过受害者的检查？

> **Differs from SEED:** 这里没有真实网站，由替身网站（`www.example.com`、`www.example.org` 和 `www.example.net`）代替。SEED 攻击的是一个登录简单的真实 HTTPS 网站，并要求你如果用了真实密码，就在报告里隐去它。

### 清理

做完之后，把 `/etc/hosts` 里 `www.example.com` 那一行改回 `10.8.0.11`，并删掉你加过的其他条目。如果你把 CA 加到了 `/usr/local/share/ca-certificates`，把它删掉。（SEED 还会从浏览器中删除 CA 的证书。）

> **Check:** 检查通过的条件是：经过代理（`10.9.0.143:443`）请求 `www.example.com`、`www.example.org` 或 `www.example.net`，返回该网站的页面；证书能用你制作的 CA（同任务 2）验证通过；真实网站看到请求来自代理。检查会自己设置名字对应的地址，所以你的 `/etc/hosts` 不影响它。检查运行期间，让你的代理在 `proxy` 上保持运行。
