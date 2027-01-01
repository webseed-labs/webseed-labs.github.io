要看看错误在每种模式里怎样传播，按下面的步骤做：

1. 创建一个至少 1000 字节长的文本文件，例如 `head -c 1200 words.txt > long.txt`。
2. 用 AES-128 加密它，存成 `cipher.bin`。
3. 损坏加密后文件第 55 个字节中的一位。下面的命令翻转 `cipher.bin` 第 55 个字节（偏移量 54）的最低位：

   ```
   $ python3 -c '
   > import sys
   > data = bytearray(open(sys.argv[1], "rb").read())
   > data[54] ^= 0x01
   > open(sys.argv[1], "wb").write(data)
   > ' cipher.bin
   ```

4. 用正确的密钥和 IV 解密这个损坏的文件，再和原文件比较。`cmp -l FILE1 FILE2` 列出每个不同的字节。

> **Questions:** 如果模式是 ECB、CBC、CFB 或 OFB，你分别能恢复多少明文？动手之前先回答，再验证你的答案，并解释结果。

> **Differs from SEED:** SEED 建议在第 3 步用十六进制编辑器 bless。
