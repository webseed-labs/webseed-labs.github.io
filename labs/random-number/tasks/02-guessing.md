A key seeded with the time is only as hard to guess as the time. Here you find a real key that way.

On April 17, 2018, Alice finished her tax return and saved it on her disk as a PDF file. To protect it, she encrypted the file with a key made by the Task 1 program, and wrote the key down in a notebook, which she keeps in a safe. A few months later, Bob broke into her computer and got a copy of the encrypted tax return. Alice is the CEO of a big company, so the file is very valuable.

Bob cannot get the key. But looking around Alice's computer, he saw the key generation program, and suspected that it made her key. He also noticed the encrypted file's timestamp, `"2018-04-17 23:08:49"`, and guessed that the key was made within the two hours before the file was created.

The file is a PDF, which starts with a header. The header begins with the version number, and around that time PDF-1.5 was the most common version: the header starts with `%PDF-1.5`, 8 bytes of data. The next 8 bytes are quite easy to predict as well, so Bob easily got the first 16 bytes of the plaintext. The encrypted file's metadata says it is encrypted with `aes-128-cbc`. AES has 128-bit blocks, so these 16 bytes are one block of plaintext, and Bob knows its ciphertext. He also knows the Initial Vector (IV) from the encrypted file (an IV is never encrypted). Here is what Bob knows:

```
Plaintext:  255044462d312e350a25d0d4c5d80a34
Ciphertext: d06bf9d0dab8e8ef880660d2af65aa82
IV:         09080706050403020100A2B2C2D2E2F2
```

Help Bob find Alice's key, so that he can decrypt the whole document.

1. Find the two-hour window as Unix times. `date` prints the number of seconds between a time you give it and the Epoch, `1970-01-01 00:00:00 +0000 (UTC)`:

   ```
   $ date -d "2018-04-15 15:00:00" +%s
   1523818800
   ```

2. Write a program that tries all the possible keys, and finds Alice's. Make the keys as `keygen.c` does, with C's `rand()`: Python's `random` module is a different generator. For AES, use OpenSSL in C, or the `Crypto` module in Python. The two languages can work together: a C program prints the keys to a file, and a Python program reads them. This Python program encrypts one block, with values that are not Alice's:

   ```python
   from Crypto.Cipher import AES
   key = bytes.fromhex("00112233445566778899aabbccddeeff")
   iv  = bytes.fromhex("000102030405060708090a0b0c0d0e0f")
   msg = bytes.fromhex("48656c6c6f2c20576f726c642121210a")
   print(AES.new(key, AES.MODE_CBC, iv).encrypt(msg).hex())
   # prints 68120faa5076899ff1585351512b4290
   ```

3. Write the key you find, as 32 hexadecimal digits, to `~/lab/key.txt`.

> **Note:** This machine's time zone is New York (`America/New_York`), so the `date` command gives the number in the example above, and the times in this task are New York times.

> **Questions:** How many keys did your program have to try? How many would it have to try if Alice's key had been generated properly, from a seed no one could guess?

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so the Check can test the task.

> **Check:** the Check passes when `~/lab/key.txt` holds Alice's key. Upper or lower case, a `0x` in front and spaces or newlines do not matter. It reads the file and changes nothing.
