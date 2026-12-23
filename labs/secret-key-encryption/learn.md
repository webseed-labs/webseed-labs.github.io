In this lab you work with secret-key encryption. You break a substitution cipher with frequency analysis, and encrypt files with different ciphers and modes. You also see what goes wrong when padding, corrupted ciphertext and initial vectors (IVs) are handled badly. The last task uses OpenSSL's crypto library from C.

### Secret-key encryption

In secret-key encryption, the sender and the receiver share one key. The sender encrypts the plaintext with it to get the ciphertext, and the receiver decrypts the ciphertext with the same key.

The algorithm is not secret: AES, today's standard cipher, is published for anyone to study. Kerckhoffs's principle says a cipher should stay secure even when the attacker knows everything about it except the key. For a good cipher, no known attack does much better than trying every key, so the key must come from a set far too large to search.

### Substitution ciphers

A monoalphabetic substitution cipher replaces each letter with another, always the same one. Its key is a shuffled alphabet. There are 26! such keys, about 4 × 10²⁶, far too many to try.

It is still easy to break, because it hides each letter but not how often it appears. In English, about one letter in eight is an e, and some pairs (bigrams) and triples (trigrams) of letters are far more common than others. A substitution keeps these counts. Frequency analysis compares them with the language's, guesses a few letters, and uses the words that start to appear to confirm or correct the guesses.

### Block ciphers

A block cipher encrypts fixed-size blocks. AES (the Advanced Encryption Standard) uses 128-bit (16-byte) blocks and a key of 128, 192 or 256 bits. OpenSSL names a cipher by algorithm, key size and mode: `aes-128-cbc` is AES with a 128-bit key in CBC mode.

For a given key, a block cipher is a fixed, reversible mapping: the same input block always gives the same output block. On its own, it encrypts one block. Real messages are longer, and rarely a multiple of 16 bytes.

### Modes of operation

A mode of operation says how to use a block cipher on a message of many blocks.

- **ECB** (Electronic Code Book) encrypts each block on its own, with the same key.
- **CBC** (Cipher Block Chaining) XORs each plaintext block with the previous ciphertext block, then encrypts the result. The first block is XORed with the IV instead.
- **CFB**, **OFB** and **CTR** (Cipher Feedback, Output Feedback and Counter) use the block cipher to make a keystream: bytes that look random. They XOR it with the plaintext, as a stream cipher does.

![In ECB, blocks P1 to P3 each go through AES with key K alone. In CBC, each plaintext block is first XORed with the IV or with the previous ciphertext block.](figures/ecb-cbc.svg "ECB encrypts each block alone; CBC chains each block to the one before.")

### Padding and initial vectors

A block cipher takes only whole blocks, so a plaintext may need padding: bytes added before encryption to fill the last block, and removed after decryption. The scheme lets the receiver recognise the padding, and so know how much to remove. Task 4 calls it PKCS#5, its name for 8-byte blocks; for AES's 16-byte blocks the same scheme is called PKCS#7.

Most modes also take an initial vector (IV): a block-sized value that starts the chain or the keystream. The IV is not secret: it is usually sent with the ciphertext. But an IV must never repeat under the same key, and in CBC an attacker must not be able to predict it. The safe habit is a new random IV for every encryption.

### Key terms

- **Plaintext, ciphertext**: a message before encryption, and after it.
- **Frequency analysis**: comparing the letter counts in a ciphertext with those of the language.
- **Block cipher**: a cipher that encrypts fixed-size blocks, 16 bytes for AES.
- **XOR**: exclusive or, bit by bit. A result bit is 1 where the two input bits differ.
- **Keystream**: bytes that look random, made with the key and XORed with the plaintext.
- **Initial vector (IV)**: a block-sized starting value for a mode. It is not secret.

### Check yourself

```question
A substitution cipher has about 4 × 10²⁶ possible keys. Why is it still weak?
---
You do not need to try keys. The cipher keeps the statistics of the language: the most common plaintext letter becomes the most common ciphertext letter. Matching these counts recovers the key a few letters at a time.
```

```question
A clinic stores patient records encrypted with AES in ECB mode. Each record has a blood-type field that fills exactly one 16-byte block. What can someone who sees only the ciphertext learn?
---
Which records share a blood type. ECB encrypts each block alone with the same key, so equal plaintext blocks give equal ciphertext blocks. If they learn one patient's blood type, they know it for every record with the same block.
```

```question
AES-256 has a longer key than AES-128. Does it also encrypt bigger blocks?
---
No. Every version of AES encrypts 128-bit (16-byte) blocks. Only the key length and the number of rounds change. A longer key makes trying every key harder.
```

Chapter 21 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers secret-key encryption in detail.
