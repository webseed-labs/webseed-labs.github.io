给你一段明文和它的密文，你要找出密钥。你知道：

- 密码算法是 `aes-128-cbc`
- 密钥是一个不到 16 个字符的英文单词，用 `#`（十六进制 0x23）填充到 16 字节（128 位）

写一个程序找出密钥。可以用 `~/lab/words.txt`，它是一张英文单词表。

```
Plaintext (21 characters): This is a top secret.
Ciphertext (hex): 764aa26b55a4da654df6b19e4bce00f4ed05e09346fb0e762583cb7da2ac93a2
IV (hex):         aabbccddeeff00998877665544332211
```

几点说明：

- 如果你把明文存在文件里，确认它长 21 字节：编辑器可能会加一个换行符。`echo -n` 不会加：`echo -n "This is a top secret." > file`。
- 自己写一个调用密码库的程序。用 `openssl` 命令不算。OpenSSL 的手册页 [EVP_EncryptInit](https://docs.openssl.org/3.5/man3/EVP_EncryptInit/) 里有示例代码。
- 链接时加上 `-lcrypto`：`gcc -o myenc myenc.c -lcrypto`。

> **Check:** 只要 `~/lab/task7-key.txt` 里是你找到的密钥，检查就会通过。写那个单词即可，带不带 `#` 填充都行。
