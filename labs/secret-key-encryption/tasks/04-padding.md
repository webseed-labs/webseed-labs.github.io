Block ciphers need padding when the plaintext is not a multiple of the block size. The PKCS#5 padding scheme is widely used; Chapter 21.4 of the SEED book describes it.

1. Encrypt a file with ECB, CBC, CFB and OFB modes, with any cipher, and compare the sizes.

2. Create three files of 5, 10 and 16 bytes. `echo -n` adds no newline, so this file is 5 bytes long:

   ```
   $ echo -n "12345" > f1.txt
   ```

   Encrypt each with `openssl enc -aes-128-cbc -e`, and note the sizes of the encrypted files.

   To see the padding, decrypt them with `openssl enc -aes-128-cbc -d -nopad`. `-nopad` keeps the padding that decryption normally removes. Padding bytes are often not printable, so show them in hex:

   ```
   $ hexdump -C p1.txt
   00000000  31 32 33 34 35 36 37 38  39 49 4a 4b 4c 0a        |123456789IJKL.|
   $ xxd p1.txt
   00000000: 3132 3334 3536 3738 3949 4a4b 4c0a            123456789IJKL.
   ```

> **Questions:** Which modes use padding, and which do not? For those that do not, why not? What padding was added to each of the three files?
