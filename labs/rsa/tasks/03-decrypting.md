Now go the other way: decrypt a ciphertext with the private key. The public and private keys are the same as in Task 2.

1. Decrypt this ciphertext, `C`:

   ```
   C = 8C0F971DF2F3672B28811407E2DABBE1DA0FEBBBDFC7DCB67396567EA1E2493F
   ```

2. Convert the result back to a plain ASCII string. This `python3` command converts a hex string to text. Put the one your program printed in place of this one, which is Task 2's:

   ```
   $ python3 -c 'print(bytes.fromhex("4120746f702073656372657421").decode("utf-8"))'
   A top secret!
   ```

3. Write the plaintext, as text, to `~/lab/task3.txt`.

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task3.txt` holds the right plaintext, as text, not as a hexadecimal number. A newline at the end does not matter.
