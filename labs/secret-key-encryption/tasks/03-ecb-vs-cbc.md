`pic_original.bmp` is a simple picture. Encrypt it as in Task 2, once with ECB (Electronic Code Book) mode and once with CBC (Cipher Block Chaining) mode, into two files. Then:

1. Treat each encrypted file as a picture. The first 54 bytes of a BMP file are its header, which must be valid for the file to show as a picture, so put the original header in front of the encrypted body. If `ecb.bin` is the picture encrypted with ECB, these commands join the original's header and the data after byte 54 of `ecb.bin`:

   ```
   $ head -c 54 pic_original.bmp > header
   $ tail -c +55 ecb.bin > body
   $ cat header body > new.bmp
   ```

   Do the same for CBC, with another name for the result.

2. Show each encrypted picture with `seedview` next to the original. A wider terminal shows more detail.

   ```
   $ seedview pic_original.bmp
   $ seedview new.bmp
   ```

3. Repeat the experiment with another picture. `pic_shapes.bmp` is one you can use.

> **Questions:** Can you learn anything about the original picture from each encrypted one? Explain what you see.

> **Differs from SEED:** SEED shows pictures with the image viewer `eog` and edits headers with the bless hex editor. Here `seedview` shows pictures in the terminal, and the commands above replace the header. SEED asks you to choose your own second picture.

> **Check:** the Check passes when `~/lab`, or a folder in it, holds two pictures made from `pic_original.bmp` this way: one encrypted with ECB and one with CBC. Pictures made from `pic_shapes.bmp` do not count.
