`pic_original.bmp` is a simple picture. Encrypt it with ECB (Electronic Code Book) mode and with CBC (Cipher Block Chaining) mode, then:

1. Treat each encrypted file as a picture. The first 54 bytes of a BMP file are its header, which must be valid for the file to show as a picture, so put the original header in front of the encrypted body. These commands take the header from `p1.bmp` and the data after it from `p2.bmp`, and join them:

   ```
   $ head -c 54 p1.bmp > header
   $ tail -c +55 p2.bmp > body
   $ cat header body > new.bmp
   ```

2. Show each encrypted picture with `seedview` next to the original. A wider terminal shows more detail.

   ```
   $ seedview pic_original.bmp
   $ seedview new.bmp
   ```

3. Repeat the experiment with another picture. `pic_shapes.bmp` is one you can use.

> **Questions:** Can you learn anything about the original picture from each encrypted one? Explain what you see.

> **Differs from SEED:** SEED shows pictures with the image viewer `eog` and edits headers with the bless hex editor. Here `seedview` shows pictures in the terminal, and the commands above replace the header. SEED asks you to choose your own second picture.

> **Check:** the Check passes when `~/lab`, or a folder in it, holds two pictures made from `pic_original.bmp` this way: one encrypted with ECB and one with CBC. Pictures made from `pic_shapes.bmp` do not count.
