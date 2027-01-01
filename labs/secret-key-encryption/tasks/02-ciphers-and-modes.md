`openssl enc` encrypts and decrypts files. In `~/lab`, make a file and encrypt it with AES in CBC mode:

```
$ echo "Any text you like" > plain.txt
$ openssl enc -aes-128-cbc -e -in plain.txt -out cipher.bin \
      -K 00112233445566778889aabbccddeeff \
      -iv 0102030405060708
```

For another cipher and mode, replace `-aes-128-cbc`, for example with `-aes-128-cfb` or `-bf-cbc`. Try at least three, and decrypt each result to check that you get your file back. `openssl enc -list` lists the ciphers, and `openssl enc -help` lists the options. Common options:

- `-in FILE`, `-out FILE`: the input and output files
- `-e`, `-d`: encrypt, decrypt
- `-K KEY`, `-iv IV`: the key and the IV, in hex
- `-p`, `-P`: print the key and IV (`-P` then exits)

AES uses a 16-byte IV, and openssl pads a shorter one, such as the 8-byte one above, with zeros and warns about it.

> **Note:** OpenSSL 3.5 provides old ciphers such as Blowfish (`-bf-cbc`) only through its legacy provider. Add `-provider legacy -provider default` to use them.

> **Differs from SEED:** SEED's VM has OpenSSL 1.1.1, where Blowfish works without these options.
