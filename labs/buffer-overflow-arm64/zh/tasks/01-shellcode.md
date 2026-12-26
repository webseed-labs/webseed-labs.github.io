Shellcode 是攻击者注入的、用来启动 shell 的代码（[Shellcode](#concepts-shellcode)）。SEED 提供了一段通用的 arm64 shellcode，是二进制形式的；它的工作原理是 SEED 的 Shellcode 实验要讲的内容。它在 `~/lab/shellcode/shellcode_64.py` 里：

```python
shellcode= (
   "\x0b\x05\x01\x10\x0c\x04\x84\xd2\x73\x01\x0c\xcb\x29\x01\x09\x4a"
   ... (lines omitted) ...
   "\x94\x02\x14\xca\xe2\x03\x14\xaa\xa8\x1b\x80\xd2\xe1\x66\x02\xd4"
   "/bin/bash*"
   "-c****"
   "/bin/ls -l; echo Hello 64; /bin/tail -n 4 /etc/passwd          *"
   "AAAAAAAA"   # Placeholder for argv[0] --> "/bin/bash"
   "BBBBBBBB"   # Placeholder for argv[1] --> "-c"
   "CCCCCCCC"   # Placeholder for argv[2] --> the command string
   "DDDDDDDD"   # Placeholder for argv[3] --> NULL
).encode('latin-1')
```

这段 shellcode 用两个参数运行 `/bin/bash`：`-c` 和一个命令字符串，于是 shell 会运行这条命令。每个字符串都必须以零字节结尾，但 shellcode 里不能有零。所以每个 `*` 都是占位符，shellcode 运行时会把它换成零。要运行别的命令，就修改命令字符串，但保持长度不变，因为末尾那个 `*` 的位置在二进制部分里是固定的。增删空格，让 `*` 留在原位。

1. 先原样运行 shellcode。`shellcode_64.py` 把二进制的 shellcode 写入 `codefile_64`，`call_shellcode.c` 运行它：

   ```
   $ cd ~/lab/shellcode
   $ ./shellcode_64.py     # writes codefile_64
   $ make                  # builds a64.out
   $ ./a64.out             # runs the shellcode in codefile_64
   ```

2. 修改 shellcode，让它删除一个文件，再用同样的命令运行一次。

> **Questions:** 你用了什么命令字符串？你是怎样让末尾的 `*` 留在原位的？你怎么看出文件已经删掉了？
