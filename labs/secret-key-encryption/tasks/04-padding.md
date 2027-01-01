Block ciphers need padding when the plaintext is not a multiple of the block size. The PKCS#5 padding scheme is widely used; Chapter 21.4 of the SEED book describes it.

1. Encrypt a file with ECB, CBC, CFB and OFB modes, with any cipher, and compare the sizes.

2. Create three files of 5, 10 and 16 bytes. `echo -n` adds no newline, so this file is 5 bytes long:

   ```
   $ echo -n "12345" > f1.txt
   ```

   Encrypt each with `openssl enc -aes-128-cbc -e`, with a key and an IV as in Task 2, and note the sizes of the encrypted files.

   To see the padding, decrypt them with `openssl enc -aes-128-cbc -d -nopad` and the same key and IV, into new files such as `p1.txt`. `-nopad` keeps the padding that decryption normally removes. Padding bytes are often not printable, so show them in hex:

   ```
   $ xxd p1.txt
   ```

   The middle columns are the bytes in hex. The right one shows them as text, with a dot for each byte that is not printable.

> **Questions:** Which modes use padding, and which do not? For those that do not, why not? What padding was added to each of the three files?
