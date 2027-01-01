`openssl enc` 用来加密和解密文件。在 `~/lab` 里新建一个文件，用 CBC 模式的 AES 加密它：

```
$ echo "Any text you like" > plain.txt
$ openssl enc -aes-128-cbc -e -in plain.txt -out cipher.bin \
      -K 00112233445566778889aabbccddeeff \
      -iv 0102030405060708
```

要用别的密码算法和模式，把 `-aes-128-cbc` 换掉，例如换成 `-aes-128-cfb` 或 `-bf-cbc`。至少试三种，并把每个结果解密，确认能得到原来的文件。`openssl enc -list` 列出密码算法，`openssl enc -help` 列出选项。常用选项：

- `-in FILE`、`-out FILE`：输入文件和输出文件
- `-e`、`-d`：加密、解密
- `-K KEY`、`-iv IV`：密钥和 IV，用十六进制表示
- `-p`、`-P`：打印密钥和 IV（`-P` 打印后就退出）

AES 使用 16 字节的 IV。IV 更短时（比如上面那个 8 字节的），openssl 会用零补齐，并给出警告。

> **Note:** OpenSSL 3.5 只通过它的 legacy 提供程序（legacy provider）提供 Blowfish（`-bf-cbc`）这类旧密码算法。要使用它们，加上 `-provider legacy -provider default`。

> **Differs from SEED:** SEED 的虚拟机装的是 OpenSSL 1.1.1，在那里不加这些选项也能用 Blowfish。
