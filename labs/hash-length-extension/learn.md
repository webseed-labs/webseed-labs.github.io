In this lab you attack a web server that runs commands only if each request carries a MAC. The server makes its MACs as `hash(key:message)`. That looks safe, but it is not: a hash length extension attack lets you add to the message and still compute a valid MAC, without knowing the key. You send requests to the server, build the padding, forge a request that the server accepts, and then fix the server with HMAC.

### One-way hash functions

A one-way hash function maps a message of any length to a short, fixed-size digest. SHA-256's digest is 256 bits (32 bytes), which `sha256sum` prints as 64 hex digits. Change one bit of the message, and the digest looks completely different.

A good hash function is one-way: given a digest, you cannot find a message that has it. It is also collision resistant: you cannot find two messages with the same digest.

A hash has no key, so anyone can compute one. A digest sent with a message guards only against accidents: an attacker who changes the message computes its new digest.

### Blocks and padding

SHA-256 works on 64-byte blocks. It keeps a 256-bit internal state, which starts at the same fixed value for every message. A compression function mixes one block into the state, and SHA-256 runs it once per block, in order. This chain is the Merkle-Damgård construction; MD5 and SHA-1 use it too.

Before hashing, SHA-256 pads the message, as RFC 6234 defines: one byte `0x80`, then zero bytes, then the message's length in bits as an 8-byte big-endian number. There are just enough zero bytes to make the total a multiple of 64. Every message is padded, even one that already fills its last block. If the last block has fewer than 9 bytes free, the padding runs into one more block.

### Length extension

After the last block, SHA-256 outputs its whole state as the digest.

Say you know the digest of a message M and its length, but not M itself. You can load the digest back in as the state and run the compression function on more blocks. The result is the digest of a longer message: M, then M's padding, then your extra data, with new padding at the end. M's padding depends on M's length, and the new padding holds the length of the whole longer message: that is why you need M's length.

This is a length extension. You can only add to the end, and M's padding stays in the middle.

![From a fixed start, blocks 1 and 2 of a message M, with its padding, go through the compression function f in turn. The final state is the hash of M. From it, f runs on an extra block with new padding and gives a new valid hash.](figures/merkle-damgard.svg "SHA-256's hash is its final state, so anyone who has it can carry on hashing.")

### MACs, and hashing a key with the message

A message authentication code (MAC) is a short tag computed from a message and a secret key that the sender and the receiver share. The receiver computes the tag again and compares. Without the key, nobody should be able to make a valid tag for a new message.

The obvious MAC puts the key in front of the message and hashes both. With a Merkle-Damgård hash such as SHA-256, that tag is an ordinary digest, so length extension applies. Someone with one message and its tag, who knows or guesses the key's length, can compute a valid tag for that message with more data added. They never learn the key.

### HMAC

HMAC (RFC 2104) is the standard way to make a MAC from a hash function H. It hashes twice, with two keys derived from the secret key K:

```
inner = H((K ⊕ ipad) ‖ m)
HMAC(K, m) = H((K ⊕ opad) ‖ inner)
```

Here ‖ joins byte strings and ⊕ is XOR. K is padded with zero bytes to the block size (a longer key is hashed first). `ipad` and `opad` are the bytes `0x36` and `0x5c`, repeated to fill a block. HMAC-SHA256 uses SHA-256 as H; Python's `hmac` module computes it.

### Key terms

- **Digest**: a hash function's fixed-size output, also called the hash.
- **Compression function**: the step that mixes one block into a hash's internal state.
- **Padding**: bytes a hash adds to fill the last block; in SHA-256, `0x80`, zero bytes and the length in bits.
- **MAC**: a tag computed from a message and a shared secret key.
- **Length extension**: computing the hash of a message with data added, from the original hash and length alone.
- **HMAC**: the standard MAC built from a hash function, which hashes twice with two keys derived from the secret key.

### Check yourself

```question
How many bytes of padding does SHA-256 add to a 60-byte message?
---
68 bytes. The `0x80` byte and the 8-byte length need 9 bytes, but only 4 are free in the first block. So the padding fills a second block: `0x80`, 59 zero bytes, then the length, 480 bits (`0x1E0`).
```

```question
Two 128-byte messages differ only in their first byte. Which of SHA-256's compression steps get different inputs?
---
All three: two message blocks, then a whole block of padding. The first block differs, so the state after it differs, and each later step starts from a different state.
```

```question
An attacker has a message, its tag SHA-256(key followed by message), and the key's length. Can length extension give them a valid tag for a completely different message?
---
No. It gives a tag only for the original message, then its padding, then the attacker's data. So it works only where the receiver accepts a message with that padding inside it.
```

Chapter 22 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers one-way hash functions in detail.
