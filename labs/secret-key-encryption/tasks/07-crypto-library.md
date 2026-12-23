This task is for students who program. Check whether your course requires it.

You are given a plaintext and its ciphertext, and must find the key. You know that:

- the cipher is `aes-128-cbc`
- the key is an English word shorter than 16 characters, padded with `#` (hex 0x23) to 16 bytes (128 bits)

Write a program that finds the key. `~/lab/words.txt` is an English word list you can use.

```
Plaintext (21 characters): This is a top secret.
Ciphertext (hex): 764aa26b55a4da654df6b19e4bce00f4ed05e09346fb0e762583cb7da2ac93a2
IV (hex):         aabbccddeeff00998877665544332211
```

Notes:

- If you keep the plaintext in a file, check that it is 21 bytes long: editors may add a newline. `echo -n` does not: `echo -n "This is a top secret." > file`.
- Write your own program that calls the crypto library. Using the `openssl` command does not count. OpenSSL's manual page [EVP_EncryptInit](https://docs.openssl.org/3.5/man3/EVP_EncryptInit/) has example code.
- Link with `-lcrypto`: `gcc -o myenc myenc.c -lcrypto`.

> **Check:** the Check passes when `~/lab/task7-key.txt` holds the key you found: the word, with or without its `#` padding.
