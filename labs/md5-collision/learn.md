In this lab you make real MD5 collisions: different inputs with the same MD5 hash. You use Marc Stevens's fast collision generator, `md5collgen`, to make two different files with the same hash. You then use it to build two programs that share a hash but behave differently.

### Hash functions

A hash function turns an input of any length into a short value of fixed size, the hash. MD5's hash is 128 bits, which `md5sum` prints as 32 hexadecimal digits. The same input always gives the same hash, and changing one bit of the input gives a hash that looks unrelated.

So a hash can stand in for its input. A download page lists a file's hash so you can check your copy, and a digital signature signs a document's hash. Both rely on no one finding a second input with that hash.

### Three kinds of resistance

There are far more inputs than hashes, so inputs that share a hash must exist. A secure hash makes them infeasible to find:

- **Preimage resistance** (the one-way property): given a hash, you cannot find an input that has it.
- **Second-preimage resistance**: given one input, you cannot find a different input with the same hash.
- **Collision resistance**: you cannot find any two different inputs with the same hash.

Collisions are the easiest to find, because the attacker chooses both inputs. Among just 23 people, two probably share a birthday: the number of pairs grows quickly. In the same way, about 2⁶⁴ random tries give an MD5 collision, but a preimage needs about 2¹²⁸.

### How MD5 reads a message

MD5 pads the message to a multiple of 64 bytes: a 1 bit, zero bits, then the message's length in bits as a 64-bit number. It then processes the padded message in 64-byte blocks, one after another.

Its core, the compression function, mixes MD5's 128-bit state, the intermediate hash value (IHV), with one block into a new IHV. The first IHV, IHV₀, is a fixed constant, and the IHV after the last block is the hash. This chained design is the Merkle–Damgård construction. SHA-1 and SHA-256 use it too.

The state after a block depends only on the state before it and on the block. So if two inputs reach the same state after the same number of blocks, and everything after that, including the padding, is the same, they have the same hash.

![Two rows, file 1 and file 2. Both go from IHV₀ through the same prefix to state A, through P or Q to the same state B, and through the same suffix to hash H.](figures/same-state.svg "Same prefix, then P or Q, then the same state: any shared suffix keeps the hashes equal.")

### Breaking MD5's collision resistance

At the CRYPTO 2004 conference, Xiaoyun Wang and her co-authors showed a practical way to find MD5 collisions. Their method exploits weaknesses in MD5's compression function, and needs far less work than 2⁶⁴ random tries.

`md5collgen` makes identical-prefix collisions. You give it a prefix, and it writes two output files. Each starts with the prefix and ends with 128 bytes it computes, which the Tasks call P and Q. The two files have the same hash. A chosen-prefix collision, which starts from two different prefixes, needs far more computing power.

What broke is collision resistance: finding an input for a given MD5 hash is still out of reach. SHA-1's collision resistance fell too, to the SHAttered attack in 2017.

### What collisions enable

A signature on a hash is valid for every input with that hash. Someone who makes two colliding files, one harmless and one not, can have the harmless one approved and signed, then use the same signature on the other.

In 2008, researchers had a real certificate authority sign a website certificate whose MD5 hash matched that of a certificate for their own, rogue certificate authority. The signature was valid for both. The fix is a hash whose collision resistance holds, such as SHA-256.

### Key terms

- **Collision**: two different inputs with the same hash.
- **Compression function**: MD5's core, which mixes one 64-byte block into the 128-bit state.
- **Intermediate hash value (IHV)**: MD5's state between blocks. The last one is the hash.
- **Merkle–Damgård construction**: a hash design that feeds a padded message, block by block, through a compression function.
- **Identical-prefix collision**: two colliding inputs that start with the same prefix.

### Check yourself

```question
A toy hash has 32-bit hashes. Roughly how many random tries find a collision?
---
On the order of 2¹⁶, tens of thousands: the number of pairs grows with the square of the number of tries. A preimage needs on the order of 2³².
```

```question
A software site lists the MD5 hash of each download. An attacker wants to replace a file they did not make with malware that has the same hash. Do the known MD5 collision attacks let them?
---
No. That needs a second preimage: a new input matching a file that already exists. A collision attack makes two new inputs together, so it helps only someone who prepares both files.
```

```question
Two files collide under MD5. You add the same line of text to the start of both. Do they still collide?
---
Almost certainly not. The colliding blocks were computed for the state after the original prefix. The new line changes that state, and from another state the blocks no longer lead to equal states.
```

```question
SHA-256 also uses the Merkle–Damgård construction. Does that make it as weak as MD5?
---
No. The construction only makes a collision, once found, survive a shared suffix. Finding one depends on the compression function. MD5's has weaknesses; no one has found a collision for SHA-256.
```

Chapter 22 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers one-way hash functions in detail.
