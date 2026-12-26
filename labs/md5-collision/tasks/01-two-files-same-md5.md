`md5collgen` takes a prefix file, which can hold anything you like, and writes two files that start with it and have the same MD5 hash. Here you make such a pair and look at where the two files differ.

1. In `~/lab`, make a prefix file, `prefix.txt`, with any content: a line of text will do.

2. Generate the two files, `out1.bin` and `out2.bin`:

   ```
   $ md5collgen -p prefix.txt -o out1.bin out2.bin
   ```

   In the browser this can take up to about three minutes. Wait for it to finish.

3. Check whether the files differ, and compare their MD5 hashes:

   ```
   $ diff out1.bin out2.bin
   $ md5sum out1.bin
   $ md5sum out2.bin
   ```

4. Look at the bytes. The files are binary, so `cat` and `more` are no use: open them with `hexedit out1.bin` (Ctrl+X leaves it) or `xxd out1.bin`.

5. Make a prefix file of exactly 64 bytes, and run `md5collgen` on it again.

> **Questions:** Compare the length of each output with the length of its prefix. What happens when the prefix is not a multiple of 64 bytes long, and when it is exactly 64? ([How MD5 reads a message](#concepts-how-md5-reads-a-message) helps here.) Are the 128 bytes that `md5collgen` generated completely different in the two files? Find every byte that differs.

> **Differs from SEED:** SEED uses the bless hex editor. Here you use `hexedit` or `xxd`. The Check is an extra.

> **Check:** the Check passes when two different files somewhere in `~/lab` (up to three folders deep) have the same MD5 hash.
