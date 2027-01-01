现在反过来：用私钥解密一段密文。公钥和私钥与任务 2 相同。

1. 解密这段密文 `C`：

   ```
   C = 8C0F971DF2F3672B28811407E2DABBE1DA0FEBBBDFC7DCB67396567EA1E2493F
   ```

2. 把结果转换回普通的 ASCII 字符串。这条 `python3` 命令把十六进制字符串转换成文本。命令里的字符串是任务 2 的，把它换成你的程序打印的那一串：

   ```
   $ python3 -c 'print(bytes.fromhex("4120746f702073656372657421").decode("utf-8"))'
   A top secret!
   ```

3. 把明文以文本形式写进 `~/lab/task3.txt`。

> **Differs from SEED:** SEED 不要求写答案文件。这是 WebSeed 加的，好让检查能测试这个任务。

> **Check:** 只要 `~/lab/task3.txt` 里是正确的明文，检查就会通过。明文要写成文本，不能写成十六进制数。末尾有没有换行都没关系。
