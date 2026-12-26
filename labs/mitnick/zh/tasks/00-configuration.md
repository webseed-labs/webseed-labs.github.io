`rsh` 服务器用两个文件决定谁可以运行命令：`/etc/hosts.equiv` 和用户主目录里的 `.rhosts` 文件。收到请求时，它先检查 `/etc/hosts.equiv`。如果请求来自这个文件里列出的主机名，服务器不要密码就接受它。如果 `/etc/hosts.equiv` 不存在，或者里面没有这个名字，`rsh` 就检查用户主目录里的 `.rhosts` 文件。[按地址信任：rsh 和 .rhosts](#concepts-trust-by-address-rsh-and-rhosts)解释了这种做法为什么薄弱。

Shimomura 经常从受信任的服务器在 X-Terminal 上运行远程命令。为了不用输密码，他在 X-Terminal 上建了一个 `.rhosts` 文件，里面写着受信任服务器的 IP 地址。`.rhosts` 文件必须放在用户主目录的顶层，并且**只有属主**能写。

1. 在 X-Terminal 上设置 `.rhosts` 文件。在 `x-terminal` 标签页里你是 root：下面的命令切换到 `seed` 账户并创建这个文件。把 `[Server's IP address]` 换成受信任服务器的 IP 地址 `10.9.0.6`。

   ```console
   # su seed          <- 切换到 seed 账户
   $ cd               <- 进入 seed 的主目录
   $ touch .rhosts    <- 创建一个空文件
   $ echo [Server's IP address] > .rhosts
   $ chmod 644 .rhosts
   ```

2. 在 `trusted` 标签页里，从受信任的服务器检查你的设置。把 `[X-Terminal's IP]` 换成 X-Terminal 的 IP 地址 `10.9.0.5`。

   ```console
   # su seed          <- 切换到 seed 账户
   $ rsh [X-Terminal's IP] date
   ```

如果命令打印出日期和时间，你的配置就成功了。如果看到 `Authentication Failure`，说明设置有问题。常见的错误是 `.rhosts` 的权限：确保只有它的属主能写它。

**全部允许。** 在 `.rhosts` 文件里写两个加号 `+ +`，就能让任何地址在 X-Terminal 上运行命令。这非常危险，谁都不该这样做。但对攻击者来说，这是一个方便的后门，Mitnick 正是这么做的。

> **Note:** 这里所有机器共用 `seed` 账户的主目录，所以你在 X-Terminal 上建的 `.rhosts` 文件，在受信任的服务器和攻击者上也是同一个文件。保留它，让它写着受信任的服务器，供任务 2 和任务 3 使用。

> **Differs from SEED:** SEED 没有把这部分编为一个任务：它是实验设置的一部分。
