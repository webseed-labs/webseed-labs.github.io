这里你要在 `root-server` 主机上搭建根区域的域名服务器。每台顶级域域名服务器都必须在根域名服务器上登记，这样解析域名时才能找到它。在 `root-server` 上，`/etc/bind` 里的 `named.conf.seedlabs` 定义了根区域，并从区域文件 `root.db` 加载它的记录。

在你的微型 DNS 系统里，每个顶级域区域在区域文件里至少需要两条记录：一条 `NS` 记录和一条 `A` 记录。`root.db` 里已经有 `com` 和 `net` 区域的域名服务器信息，这是真实数据。这两个区域由同一家公司管理，所以共用一组域名服务器；这里只列出了其中一台：

```
com.                 IN   NS   a.gtld-servers.net.
net.                 IN   NS   a.gtld-servers.net.
a.gtld-servers.net.  IN   A    192.5.6.30
```

### 实验任务

在 `root-server` 标签页里，向区域文件 `root.db` 添加记录：

1. 在这台根服务器上登记你的 `edu` 域名服务器。
2. 再选两个真实的顶级域名，也登记上。其中一个要是国家代码顶级域（ccTLD），也就是一个国家的根。`dig <tld> NS`（例如 `dig com NS`）可以查到一个顶级域的域名服务器。<https://www.internic.net/domain/root.zone> 里有所有顶级域的信息。这台机器不能上网，所以请在你自己的电脑上查找真实的顶级域数据。
3. 在 `root-server` 标签页里运行 `rndc reload`，让服务器加载你的修改。
4. 在虚拟机的 `seed@VM` 标签页里，用 `dig @10.9.0.30` 向根域名服务器发送 DNS 查询，例如 `dig @10.9.0.30 www.example.edu`。多测试一些名字，确认你的 DNS 设置按预期工作。

> **Questions:** 对于 `edu` 下的名字，以及你登记的每个顶级域下的名字，根服务器各怎样应答？解析器会怎样使用每个应答？和[解析域名](#concepts-resolving-a-name)对照一下。

> **Differs from SEED:** SEED 用 `docker-compose` 构建并启动容器。这里服务器已经在运行。SEED 的虚拟机能上网；这台虚拟机不能。

> **Check:** 检查从虚拟机向根服务器 `10.9.0.30` 查询 `www.example.edu`，不要求递归。当应答是一个转介而不是答案时，检查通过：授权部分里有 `edu` 的域名服务器，附加部分里有其中一台的地址 `10.9.0.60`。
