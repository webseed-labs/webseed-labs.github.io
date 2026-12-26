现在用公钥 `(e, n)` 加密一条消息。消息是 `A top secret!`（引号不是消息的一部分）。RSA 处理的是数，所以先把文本变成一个数。

1. 把 ASCII 字符串转换成十六进制字符串。这条 `python3` 命令可以做到：

   ```
   $ python3 -c 'print("A top secret!".encode("utf-8").hex())'
   4120746f702073656372657421
   ```

2. 在你的程序里，用 `BN_hex2bn()` 把十六进制字符串转换成 BIGNUM，再用下面的公钥（十六进制）加密它：

   ```
   n = DCBFFE3E51F62E09CE7032E2677A78946A849DC4CDDE3A4D0CB81629242FB1A5
   e = 010001 (this hex value equals to decimal 65537)
   M = A top secret!
   d = 74D806F9F3A62BAE331FFE3F0A68AFE35B3D2E4794148AACBC26AA381CD7D30D
   ```

3. 检验你的结果：这里给出了私钥 `d`，你可以用它解密。
4. 把密文以十六进制写进 `~/lab/task2.txt`。

> **Questions:** 把消息加密两次：两个密文一样吗？一个猜到了消息内容的窃听者能利用这一点做什么？

> **Differs from SEED:** SEED 不要求写答案文件。这是 WebSeed 加的，好让检查能测试这个任务。

> **Check:** 只要 `~/lab/task2.txt` 里是正确的密文（十六进制），检查就会通过。大小写、前面有没有 `0x` 以及空白字符都没关系。
