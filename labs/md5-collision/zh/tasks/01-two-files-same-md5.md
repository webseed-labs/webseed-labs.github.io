`md5collgen` 接收一个前缀文件（内容随你定），写出两个以它开头、MD5 哈希值相同的文件。这里你要做出这样一对文件，并看看两者哪里不同。

1. 在 `~/lab` 里建一个前缀文件 `prefix.txt`，内容随意：一行文字就行。

   ```
   $ cd ~/lab
   $ echo "any text" > prefix.txt
   ```

2. 生成两个文件 `out1.bin` 和 `out2.bin`：

   ```
   $ md5collgen -p prefix.txt -o out1.bin out2.bin
   ```

   在浏览器里，这最多可能要三分钟左右。等它运行完。

3. 看看两个文件是否不同，并比较它们的 MD5 哈希值：

   ```
   $ diff out1.bin out2.bin
   $ md5sum out1.bin
   $ md5sum out2.bin
   ```

4. 看看这些字节。文件是二进制的，`cat` 和 `more` 派不上用场：用 `hexedit out1.bin`（按 Ctrl+X 退出）或 `xxd out1.bin` 打开它们。`cmp -l out1.bin out2.bin` 列出每一个不同的字节：先是它在文件里的位置（从 1 数起），再是它在两个文件里的值（八进制）。

5. 做一个正好 64 字节的前缀文件，对它再运行一次 `md5collgen`，输出文件换个名字。`head -c 64 FILE` 打印一个文件的前 64 个字节，`wc -c FILE` 数出文件的字节数。

> **Questions:** 把每个输出文件的长度和它的前缀长度比一比。前缀长度不是 64 字节的整数倍时会怎样？正好是 64 字节时呢？（[MD5 如何读取消息](#concepts-how-md5-reads-a-message)对此有帮助。）`md5collgen` 生成的 128 个字节，在两个文件里完全不同吗？找出每一个不同的字节。

> **Differs from SEED:** SEED 用的是 bless 十六进制编辑器。这里你用 `hexedit` 或 `xxd`。检查是额外加的。

> **Check:** 当 `~/lab` 里某处（最多三层文件夹深）有两个不同的文件 MD5 哈希值相同时，检查通过。
