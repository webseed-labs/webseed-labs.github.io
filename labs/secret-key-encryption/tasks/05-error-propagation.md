To see how an error spreads in each mode:

1. Create a text file at least 1000 bytes long, for example `head -c 1200 words.txt > long.txt`.
2. Encrypt it with AES-128, into `cipher.bin`.
3. Corrupt one bit of the 55th byte of the encrypted file. This flips the lowest bit of byte 55 (offset 54) of `cipher.bin`:

   ```
   $ python3 -c '
   > import sys
   > data = bytearray(open(sys.argv[1], "rb").read())
   > data[54] ^= 0x01
   > open(sys.argv[1], "wb").write(data)
   > ' cipher.bin
   ```

4. Decrypt the corrupted file with the correct key and IV, and compare the result with the original. `cmp -l FILE1 FILE2` lists each byte that differs.

> **Questions:** How much of the plaintext can you recover if the mode is ECB, CBC, CFB or OFB? Answer before you try it, then check your answer and explain the results.

> **Differs from SEED:** SEED suggests the bless hex editor for step 3.
