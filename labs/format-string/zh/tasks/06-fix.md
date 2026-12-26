最后，你要修复这个漏洞，并看看你的攻击是否还能成功。`gcc` 编译 `format.c` 时会打印这条警告：

```
format.c: In function 'myprintf':
format.c:32:5: warning: format not a string literal and no format arguments [-Wformat-security]
   32 |     printf(msg);
      |     ^~~~~~
```

> **Questions:** 这条警告是什么意思？

1. 修复服务器程序中的漏洞：编辑 `~/lab/server-code` 里的 `format.c`。
2. 编译它，并把新程序放到服务器运行它的地方：

   ```
   $ cd ~/lab/server-code
   $ make
   $ make install
   ```

3. 再试一次你的某个攻击。只要试一个，就能看出攻击是否还有效。

> **Note:** `make install` 会把你的 `format-64` 和 `server` 装进两台服务器运行程序的目录，并重启两台服务器。重启会关闭还连着服务器的连接。实验重启后，服务器仍然运行你的新 `format`，直到实验本身有了新版本。
>
> 如果构建出的程序不能用，想换回实验自带的程序：把 `/opt/seed/lab/files/server-code/` 里的原始文件复制到 `~/lab/server-code`，覆盖你的文件。然后再运行一次 `make` 和 `make install`。

> **Questions:** 修复之后，编译器的警告消失了吗？你的攻击还有效吗，为什么？

> **Differs from SEED:** Debian 的 `gcc` 只有在要求时才打印这条警告（SEED 的 Ubuntu `gcc` 默认就会打印），所以 WebSeed 的 `Makefile` 传入了 `-Wformat -Wformat-security`。SEED 的 `make install` 把程序复制进 `fmt-containers`，给它的容器用。这里它把程序装进服务器的目录，并重启两台服务器，就像重启 SEED 的容器那样。

> **Check:** 当两台服务器都把输入中的 `%x` 原样打印出来，而不是打印成一个数时，检查通过。它给每台服务器发一段无害的输入，并读取服务器日志新增的内容。
