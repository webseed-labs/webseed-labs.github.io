For some block ciphers, when the size of a plaintext is not a multiple of the block size, padding may be required. The PKCS#5 padding scheme is widely used by many block ciphers. However, PKCS#5 is only defined for block sizes of 8 bytes. This is a problem for block ciphers with longer blocks, like AES. To fix this, the PKCS#7 padding scheme was invented. You will do the following experiments to understand how this padding works.

You can use `echo -n` to create a file. This example creates a file `P` with length 5. (Without the `-n` option the length is 6, because `echo` adds a newline.)

```
$ echo -n "12345" > P
```

Use `openssl enc -aes-128-cbc -e` to encrypt this file with 128-bit AES in CBC mode. To see what is added as padding during encryption, decrypt the ciphertext with `openssl enc -aes-128-cbc -d`. Decryption by default removes the padding, so you cannot see it. The command has an option `-nopad` that turns padding off. With it, decryption does not remove the padded data, so the decrypted data shows what was used as padding.

```
$ openssl enc -aes-128-cbc -e -in P -out C
$ openssl enc -aes-128-cbc -d -nopad -in C -out P_new
```

Padding data may not be printable, so you need a hex tool to display the content. This example shows a file in hexadecimal:

```
$ xxd P_new
00000000: 3132 3334 350b 0b0b 0b0b 0b0b 0b0b 0b0b  12345...........
```

Create three files that contain 5 bytes, 10 bytes and 16 bytes. Use the method above to find out what padding is added to each of the three files.

> **Questions:** When decrypting the 16-byte file, why do we see a full block of padding? Why is this necessary? Explain in your report.
