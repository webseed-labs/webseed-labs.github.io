这里你要为域名 `example.edu` 搭建域名服务器。它的配置文件在 `example-edu` 主机的 `/etc/bind` 里：在 `example-edu` 标签页里完成步骤 1 和步骤 2。

### 步骤 1：添加区域条目

BIND 9 根据配置文件 `named.conf` 里的区域条目，知道自己负责哪些区域。为方便起见，把条目加到 `named.conf.seedlabs` 里，本实验的 `named.conf` 会引入这个文件。

1. 把下面的条目加到 `/etc/bind/named.conf.seedlabs` 里。它说明这台域名服务器是 `example.edu` 的主服务器，其中的 `file` 项指明区域文件。

   ```
   zone "example.edu" {
           type master;
           file "/etc/bind/example.edu.db";
   };
   ```

2. 运行 `rndc reconfig`，让服务器加载新的区域条目。

### 步骤 2：创建区域文件

区域文件 `example.edu.db` 已经在 `/etc/bind` 里了，就是下面这些记录。它的域名服务器地址记录 `ns.example.edu` 里放的是占位地址 `1.2.3.4`：把它改成这台服务器的真实地址 `10.9.0.65`，让 `NS` 记录指向正在运行的服务器。下面那些主机地址（`1.2.3.5` 等）是本实验用的虚构地址，保持原样即可。[资源记录](#concepts-resource-records)介绍了记录的种类，以及区域文件里怎样写它们。

```
$TTL 3D
@       IN      SOA   ns.example.edu. admin.example.edu. (
                2008111001
                8H
                2H
                4W
                1D)

; Records for this nameserver (you need to make changes)
@               IN   NS    ns.example.edu.
ns.example.edu  IN   A     1.2.3.4


; IP addresses for the hostnames in the example.edu domain
@       IN      A     1.2.3.5
www     IN      A     1.2.3.5
xyz     IN      A     1.2.3.6
*       IN      A     1.2.3.7
```

改好区域文件后，运行 `rndc reload`，让服务器加载它。

### 步骤 3：测试

在虚拟机上，也就是主机之外的 `seed@VM` 标签页里，运行下面的命令。`@10.9.0.65` 选项把 DNS 查询直接发给 `10.9.0.65`，即 `example.edu` 域名服务器的 IP 地址。如果一切正确，你会得到区域文件里给出的 IP 地址：

```
$ dig @10.9.0.65 www.example.edu
...
;; ANSWER SECTION:
www.example.edu.    259200   IN  A   1.2.3.5
...
```

> **Questions:** 查询 `xyz.example.edu` 得到什么？查询区域文件里没有列出的名字，比如 `abc.example.edu`，又得到什么？区域文件里的哪些记录解释了每个答案？

> **Differs from SEED:** SEED 用 `docker-compose` 构建并启动容器。这里服务器已经在运行。

> **Check:** 检查从虚拟机向 `example.edu` 服务器 `10.9.0.65` 查询 `www.example.edu` 和 `example.edu` 本身，不要求递归。当服务器以该区域服务器的身份（`dig` 应答中的 `aa` 标志）为两者都给出地址时，检查通过。
