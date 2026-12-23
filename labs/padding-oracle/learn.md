Some systems decrypt a ciphertext, check whether its padding is valid, and report an error if it is not. That looks harmless, but it lets an attacker work out the plaintext. This is a padding oracle attack. In this lab you look at the padding AES-CBC adds, then attack two oracle servers. Each holds a secret message, gives you its ciphertext, and tells you whether the padding of any ciphertext you send is valid. It never gives you the key or the plaintext. Your job is to find the secret message from those answers alone.

### CBC decryption

AES encrypts 16-byte blocks. The lab's oracles use it in CBC (Cipher Block Chaining) mode, which XORs each plaintext block with the previous ciphertext block before encrypting it. The first block is XORed with the initial vector (IV).

To decrypt, each ciphertext block goes through AES decryption with the key. This lab calls the result D: D2 comes from block C2. Then D is XORed with the previous ciphertext block: P2 = D2 ⊕ C1, and P1 = D1 ⊕ IV.

Only the AES step needs the key. The XOR step uses blocks anyone can see: the IV is not secret, and here it travels in front of the ciphertext.

### Padding

CBC encrypts whole blocks only, so a plaintext gets padding: bytes added before encryption to fill the last block. After decryption, the scheme lets the receiver recognise the padding and know how many bytes to remove. AES-CBC in OpenSSL uses PKCS#7 padding, PKCS#5's scheme extended to blocks longer than 8 bytes. Task 1 shows you the padding bytes.

Before removing the padding, the decryption code checks that it is well formed: that the scheme could have produced it. If not, it reports an error. In the lab's oracles, OpenSSL's `EVP_DecryptFinal_ex()` does this check.

### Padding oracles

A padding oracle answers one question: does this ciphertext decrypt to well-formed padding?

A real system can become one by accident. A server may send a different error, or answer at a different speed, when the padding is bad than when a later step fails.

Each answer is one bit. But the attacker can ask again and again, about ciphertexts they choose. The lab's oracles decrypt each ciphertext you send and reply `Valid` or `Invalid`.

![You send an IV, C1 and C2. Inside the oracle, AES decryption turns C2 into D2, D2 XOR C1 gives P2, and a padding check on P2 returns Valid or Invalid.](figures/cbc-oracle.svg "The oracle decrypts the last block, XORs it with the block before, and reveals only whether the padding is valid.")

### Steering the plaintext

Look again at P2 = D2 ⊕ C1. D2 depends only on C2 and the key. If you send C2 behind a different block, the receiver computes the same D2 and XORs it with your block instead.

XOR works bit by bit. Change byte 7 of the block in front, and only byte 7 of P2 changes, by exactly the bits you flipped. For example, XORing 0x20 into a byte of the block in front turns a lower-case ASCII letter in that byte of P2 into a capital.

So CBC alone does not protect integrity: without the key, you can flip chosen bits of a block's plaintext (the ciphertext block you change then decrypts to junk). A cipher that allows this is called malleable.

### Defences

The fix is to check that a ciphertext is genuine before decrypting it. With encrypt-then-MAC, the sender computes a message authentication code (MAC), such as HMAC, over the IV and ciphertext with a second key. The receiver checks the MAC first, so a changed ciphertext never reaches the padding check. Authenticated modes such as AES-GCM encrypt and authenticate in one step, and need no padding.

One error message for every failure helps, but it is fragile: if bad padding is rejected even slightly faster, the response time gives the answer away.

### Key terms

- **CBC (Cipher Block Chaining)**: a mode that XORs each plaintext block with the previous ciphertext block, or the IV, before encrypting it.
- **D1, D2**: this lab's names for AES decryption's output on C1 and C2, before the XOR.
- **Oracle**: a system that answers questions about secret data without revealing it.
- **Malleable**: a cipher is malleable if changing the ciphertext changes the plaintext in a predictable way.
- **MAC (message authentication code)**: a tag computed from a message and a secret key, showing whether the message was changed.

### Check yourself

```question
A session token is encrypted with AES-CBC. Its block P3 holds `admin=0`. Without the key, which ciphertext block would you change to alter that text, and why does the change land where you aim it?
---
C2, the block in front of it. The receiver computes P3 = D3 ⊕ C2, and D3 depends only on C3 and the key. XORing a value into a byte of C2 XORs it into the same byte of P3, and no other byte of P3 changes.
```

```question
A web server replies `500` when a cookie's padding is bad, and `403` when the padding is good but the cookie is not valid. Neither reply holds any plaintext. Why is this still a problem?
---
The replies tell anyone whether a ciphertext decrypts to well-formed padding, so the server is a padding oracle. An attacker can send as many altered cookies as they like and learn something from each reply.
```

```question
The same server now checks an HMAC over the IV and ciphertext before decrypting. Why does the padding oracle go away?
---
Without the MAC key, an attacker cannot make a valid HMAC for a changed ciphertext. Every altered ciphertext is rejected before decryption, so the reply is the same whatever its padding would have been.
```

Chapter 21 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers secret-key encryption and padding, but not this attack.
