这里你要为顶级域（TLD）`edu` 搭建域名服务器。在 `edu-server` 标签页里编辑 `edu-server` 主机上 `/etc/bind` 里的文件。区域条目已经在 `named.conf.seedlabs` 里了。它说明这台域名服务器是 `edu` 的主服务器，其中的 `file` 项指明区域文件：

```
zone "edu" {
        type master;
        file "/etc/bind/edu.db";
};
```

### 创建区域文件

区域文件 `edu.db` 已经存在，但还不完整。它的域名服务器地址记录 `a.tld-edu-servers.edu` 里放的是占位地址 `1.1.1.1`：把它改成这台服务器的真实地址 `10.9.0.60`。

`edu` 下的每个域名都必须在这台顶级域服务器上登记它的域名服务器，否则谁也找不到它们。举个例子，`edu.db` 里有两条 `syr.edu` 域名的记录。`NS` 记录指明这个域名的域名服务器，`A` 记录给出这台域名服务器的 IP 地址。这些记录是真实数据：它们表示 `syr.edu` 已经在你的 `edu` 服务器上登记过。[委派与胶水记录](#concepts-delegation-and-glue)解释了这两条记录的作用。

```
; Real records for syr.edu
syr.edu.                IN      NS      ns1.syr.edu.
ns1.syr.edu.            IN      A       128.230.12.8
```

### 实验任务

1. 在这台顶级域服务器上登记你的 `example.edu` 域名服务器。
2. 选三个真实的域名，也在这台顶级域服务器上登记。`dig <name> NS`（例如 `dig syr.edu NS`）可以查到一个域名的域名服务器。这台机器不能上网，所以请在你自己的电脑上运行它。
3. 在 `edu-server` 标签页里运行 `rndc reload`，让服务器加载你的修改。
4. `edu` 服务器不做递归查询：它只告诉你查询中那个域名的域名服务器，不会替你完成解析。在虚拟机的 `seed@VM` 标签页里，向它发送下面这些查询（它的 IP 地址是 `10.9.0.60`）。最后一条里，试几个区域文件里没有的、以 `edu` 结尾的域名。

   ```
   $ dig @10.9.0.60 www.example.edu
   $ dig @10.9.0.60 www.syr.edu
   $ dig @10.9.0.60 <the other three domains you have chosen>
   $ dig @10.9.0.60 <a domain not included in your zone file>
   ```

> **Questions:** 每个应答的哪些部分里有记录？它们告诉你什么？对于区域文件里没有的域名，服务器怎样应答？

> **Differs from SEED:** SEED 用 `docker-compose` 构建并启动容器。这里服务器已经在运行。SEED 的虚拟机能上网，所以可以在那里运行 `dig <name> NS`；这台虚拟机不能。

> **Check:** 检查从虚拟机向 `edu` 服务器 `10.9.0.60` 查询 `www.example.edu`，不要求递归。当应答是一个转介而不是答案时，检查通过：授权部分里有 `example.edu` 的域名服务器，附加部分里有其中一台的地址 `10.9.0.65`。
