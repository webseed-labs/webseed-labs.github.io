The attack in the next tasks works on padding, so first look at the padding itself. A block cipher may need padding when a plaintext is not a multiple of the block size. The widely used PKCS#5 scheme is defined only for 8-byte blocks, so for ciphers with longer blocks, like AES, PKCS#7 was invented.

1. Create three files that contain 5 bytes, 10 bytes and 16 bytes. `echo -n` makes a file without a newline; this one, `P`, is 5 bytes long (without `-n` it would be 6):

   ```
   $ echo -n "12345" > P
   ```

2. Encrypt each file with 128-bit AES in CBC mode, then decrypt it with `-nopad`. Decryption normally removes the padding; `-nopad` turns that off, so the decrypted file shows the padding:

   ```
   $ openssl enc -aes-128-cbc -e -in P -out C
   $ openssl enc -aes-128-cbc -d -nopad -in C -out P_new
   ```

   `openssl` makes the key from a password, and asks for it three times: twice to encrypt, once to decrypt. Type any password, the same one each time; nothing appears as you type. Its warning about `deprecated key derivation` does not matter here.

3. Padding may not be printable, so show each decrypted file in hexadecimal:

   ```
   $ xxd P_new
   00000000: 3132 3334 350b 0b0b 0b0b 0b0b 0b0b 0b0b  12345...........
   ```

> **Questions:** What padding was added to each of the three files? What does the 16-byte file get, and why is that necessary? See [Padding](#concepts-padding).
