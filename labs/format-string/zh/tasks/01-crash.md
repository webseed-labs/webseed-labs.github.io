格式化字符串攻击始于一段输入：`printf()` 把它当作了格式化字符串。在这个任务里，你要弄清服务器的 `format` 程序会不会这样用输入：给它发一段让它崩溃的输入。（[当输入成了格式化字符串](#concepts-when-input-becomes-the-format-string)）

两台服务器都运行这个有漏洞的程序，而且完全相同，所以实验中用哪一台都可以。这个任务用 `10.9.0.5` 上的那台。

1. 看着服务器的日志 `/var/log/seed/fmt-server-1.log`：在 `seed@VM (2)` 标签页里运行 `tail -f /var/log/seed/fmt-server-1.log`。
2. 在 `seed@VM` 标签页里，先给服务器发一条无害的消息。如果 `nc` 没有退出，按 Ctrl+C。

   ```
   $ echo hello | nc 10.9.0.5 9090
   ^C
   ```

   日志会显示类似下面的内容（你的数字会不同）：

   ```
   Got a connection from 10.9.0.1
   Starting format
   The input buffer's address:    0x0000fffffffff430
   The secret message's address:  0x000000000045a388
   The target variable's address: 0x00000000004a0040
   Waiting for user input ......
   Received 6 bytes.
   Frame Pointer (inside myprintf):      0x0000fffffffff350
   The target variable's value (before): 0x1122334455667788
   hello
   The target variable's value (after):  0x1122334455667788
   (^_^)(^_^)  Returned properly (^_^)(^_^)
   Child 223 ended: exited with status 1
   ```

3. 给服务器发一段输入，让 `format` 在 `myprintf()` 打印它时崩溃。服务器最多接受 1500 字节。要发送保存在文件里的载荷：

   ```
   $ cat <file> | nc 10.9.0.5 9090
   ```

4. 查看日志，看 `format` 有没有崩溃。如果 `myprintf()` 正常返回，日志里会有 `Returned properly` 和几个笑脸。如果看不到它们，`format` 很可能已经崩溃了。服务器程序本身不会崩溃：`format` 运行在服务器启动的一个子进程里。

> **Note:** 日志的最后一行 `Child 223 ended: ...` 说明子进程是怎样结束的，崩溃会显示为 `killed by signal`。方括号里的名字，例如 `[format]`，是子进程结束时正在运行的程序。

> **Differs from SEED:** 日志的最后一行 `Child 223 ended: ...` 是 WebSeed 加的。SEED 的服务器不打印这一行。

> **Questions:** 为什么你的输入会让 `format` 崩溃，而 `hello` 不会？

在实验的其余部分，你的主要工作是构造利用这个漏洞的载荷。大多数格式化字符串都很长，所以用程序来构造它们。`~/lab/attack-code` 里的 `build_string.py` 是给不熟悉 Python 的人准备的示例。它演示了怎样把各种类型的数据放进一个字符串，并把结果保存在 `badfile` 里。

> **Differs from SEED:** SEED 的 `build_string.py` 存放一个 4 字节的数，用于 32 位服务器。这里的文件存放 8 字节的值，用于 64 位服务器。

> **Check:** 当任意一台服务器上有一个 `format` 进程被崩溃信号（例如 11，段错误）杀死时，检查通过。它读取的是服务器自己保存的、每个进程怎样结束的记录，而不是日志文本。
