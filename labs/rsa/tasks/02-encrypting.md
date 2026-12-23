Let `(e, n)` be the public key. Encrypt the message `A top secret!` (the quotation marks are not part of it).

Convert the ASCII string to a hex string, and then convert the hex string to a BIGNUM with `BN_hex2bn()`. This `python3` command converts a string to hex:

```
$ python3 -c 'print("A top secret!".encode("utf-8").hex())'
4120746f702073656372657421
```

The public key is below (hexadecimal). The private key `d` is there too, to help you check your encryption result.

```
n = DCBFFE3E51F62E09CE7032E2677A78946A849DC4CDDE3A4D0CB81629242FB1A5
e = 010001 (this hex value equals to decimal 65537)
M = A top secret!
d = 74D806F9F3A62BAE331FFE3F0A68AFE35B3D2E4794148AACBC26AA381CD7D30D
```

Write the ciphertext, in hexadecimal, to `~/lab/task2.txt`.

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task2.txt` holds the right ciphertext, in hexadecimal. Case, a `0x` in front and whitespace do not matter.
