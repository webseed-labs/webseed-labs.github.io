`openssl enc` encrypts and decrypts files. Its general form is:

```
$ openssl enc -ciphertype -e -in plain.txt -out cipher.bin \
      -K 00112233445566778889aabbccddeeff \
      -iv 0102030405060708
```

Replace `-ciphertype` with a cipher and mode, such as `-aes-128-cbc`, `-bf-cbc` or `-aes-128-cfb`. Try at least three. `openssl enc -list` lists the ciphers, and `openssl enc -help` lists the options. Common options:

- `-in FILE`, `-out FILE`: the input and output files
- `-e`, `-d`: encrypt, decrypt
- `-K KEY`, `-iv IV`: the key and the IV, in hex
- `-p`, `-P`: print the key and IV (`-P` then exits)

AES uses a 16-byte IV, and openssl pads a shorter one, such as the 8-byte one above, with zeros and warns about it.

> **Note:** OpenSSL 3.5 provides old ciphers such as Blowfish (`-bf-cbc`) only through its legacy provider. Add `-provider legacy -provider default` to use them.

> **Differs from SEED:** SEED's VM has OpenSSL 1.1.1, where Blowfish works without these options.
