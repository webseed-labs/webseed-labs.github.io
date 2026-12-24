To see how an error spreads in each mode:

1. Create a text file at least 1000 bytes long.
2. Encrypt it with AES-128.
3. Corrupt one bit of the 55th byte of the encrypted file.
4. Decrypt the corrupted file with the correct key and IV.

> **Questions:** How much of the plaintext can you recover if the mode is ECB, CBC, CFB or OFB? Answer before you try it, then check your answer and explain the results.

One way to flip a bit without a hex editor: this flips the lowest bit of byte 55 (offset 54) of `cipher.bin`.

```
$ python3 -c '
> import sys
> data = bytearray(open(sys.argv[1], "rb").read())
> data[54] ^= 0x01
> open(sys.argv[1], "wb").write(data)
> ' cipher.bin
```

> **Differs from SEED:** SEED suggests the bless hex editor for step 3.
