这里你要模拟一次中间人（MITM）攻击，并看看 PKI 怎样挫败它。

假设 Alice 想通过 HTTPS 访问 `example.com`，所以她需要 `example.com` 服务器的公钥。Alice 生成一个秘密，用服务器的公钥加密，再发给服务器。能截获 Alice 和服务器之间通信的攻击者，可以把服务器的公钥换成自己的。这样 Alice 的秘密就是用攻击者的公钥加密的，攻击者能读到它，再用服务器的公钥加密，转发给服务器。这个秘密用来加密 Alice 和服务器之间的通信，所以攻击者也能解密这些通信。

首先选一个目标网站。本讲义用 `www.example.com`。SEED 建议你选一个热门网站，例如银行或社交网络，让任务更有意义。

### 步骤 1：搭建恶意网站

你想让试图访问 `www.example.com` 的用户落到你的服务器上，而你的服务器上托管着一个假的 `www.example.com` 网站。如果目标是社交网络，假网站可以显示一个和真网站相似的登录页面。分辨不出差别的用户，可能会在假页面上输入他们的凭据，也就把凭据交给了攻击者。

用任务 4 中的同一台 Apache 服务器冒充 `www.example.com`（或你选的网站）。在 Apache 的 SSL 配置文件里再加一个 `VirtualHost` 条目，把 `ServerName` 设为 `www.example.com`，结构和 `www.bank32.com` 那个相同。在现实中，你拿不到 `www.example.com` 的有效证书，所以用你自己服务器的证书。

### 步骤 2：成为中间人

让用户的 HTTPS 请求落到你的 Web 服务器上，有好几种办法。一种是攻击路由，把请求引到你的服务器。另一种是攻击 DNS：受害者的机器查询真正 Web 服务器的地址时，得到的是你的地址。模拟 DNS 攻击。这里不做真正的 DNS 缓存投毒攻击，而是修改受害者的 `/etc/hosts` 文件，把 `www.example.com` 映射到你的恶意 Web 服务器，效果相同：

```
10.9.0.80  www.example.com
```

### 步骤 3：浏览目标网站

一切设置好后，访问目标网站，看看会发生什么。

> **Note:** 在 `/etc/hosts` 里映射好 `www.example.com` 后，用 `curl` 或 `openssl s_client` 访问它。保留任务 4 中让你自己的网站正常工作的那套设置。

> **Questions:** 访问 `www.example.com` 时会发生什么？客户端的哪项检查挡住了攻击，攻击者为什么绕不过去？参见[客户端怎样检查证书](#concepts-how-a-client-checks-a-certificate)。

> **Differs from SEED:** 这里没有浏览器，也没有真实的网站可以冒充，所以目标是 `www.example.com`，你用 `curl` 或 `openssl s_client` 访问它。
