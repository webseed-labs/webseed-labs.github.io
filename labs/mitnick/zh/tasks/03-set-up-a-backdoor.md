在任务 2 里，你只运行了一条 `touch` 命令，证明你能在 X-Terminal 上运行命令。以后想运行更多命令，你可以重复同样的攻击，但这很不方便。

Mitnick 打算以后再回到 X-Terminal。他没有一次又一次地发动攻击，而是在第一次攻击之后植入了一个后门。有了这个后门，他随时都能正常登录 X-Terminal，不需要密码。只要在 `.rhosts` 文件里单独一行写上字符串 `+ +` 就行。在你的 `rsh` 数据里放下面这条命令，就能写入它：

```
echo + + > .rhosts
```

1. 把任务 2 里的 `touch` 命令换成上面的 `echo` 命令，重复这次攻击。
2. 如果攻击成功，攻击者就能在攻击者的机器上用下面的命令登录 X-Terminal，不需要密码：

   ```
   $ rsh [X-Terminal's IP]
   ```

> **Note:** 不带命令的 `rsh` 会请求一个 `rlogin` 会话，而这里的 X-Terminal 只运行 `rsh` 服务器，所以那条命令会显示 `Could not make a connection`。改为给 `rsh` 一条命令，例如 `rsh [X-Terminal's IP] date`：在 `seed@VM` 标签页里运行 `rsh 10.9.0.5 date`。

> **Questions:** 现在还有谁能以 `seed` 身份在 X-Terminal 上运行命令？从哪里？什么本可以让这个后门失效？参见[按地址信任：rsh 和 .rhosts](#concepts-trust-by-address-rsh-and-rhosts)。

> **Differs from SEED:** 攻击者上已经装好了 `rsh` 客户端，所以你不需要 SEED 的 `apt-get` 命令。SEED 的 X-Terminal 还运行一个 `rlogin` 服务器；这里的只运行 `rsh` 服务器。

> **Check:** 检查在这些条件都满足时通过：`/home/seed/.rhosts` 里有 `+ +` 这一行；这一行是 X-Terminal 的 `rsh` 服务器为一条冒充受信任服务器的伪造连接写入的；在攻击者的机器上以 `seed` 身份运行 `rsh 10.9.0.5 date` 能成功。你在配置步骤里建的 `.rhosts` 就是同一个文件。所以点 **检查任务 3** 之前，要用攻击再写一次，否则检查会说没有伪造的会话写过它。检查运行时不要动 `.rhosts`。
