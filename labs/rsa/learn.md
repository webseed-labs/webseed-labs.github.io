RSA (Rivest–Shamir–Adleman) is one of the first public-key cryptosystems, and it is still widely used. In this lab you go through the steps of RSA on real numbers: you derive a private key, encrypt, decrypt, sign and verify. You write C programs that use the BIGNUM functions of the OpenSSL library, because RSA's numbers are far too big for ordinary integers. At the end you check by hand the signature on an X.509 certificate.

### Modular arithmetic

`a mod n` is the remainder when you divide `a` by `n`, so it is always between 0 and `n - 1`. For example, 15 mod 12 = 3, as on a clock.

You can reduce mod `n` after every multiplication and still get the same answer. So `a^b mod n` never needs the huge number `a^b`: square-and-multiply computes it with at most two multiplications per bit of `b`.

The inverse of `a` mod `n` is the number `b` with `a * b mod n = 1`. For example, 3 is the inverse of 7 mod 10, because 21 mod 10 = 1. An inverse exists only when `a` and `n` have no common factor except 1.

### RSA keys

To make a key pair:

1. Choose two large random primes, `p` and `q`.
2. Compute `n = p * q`.
3. Compute `φ(n) = (p - 1) * (q - 1)`.
4. Choose `e` with no common factor with `φ(n)`. 65537 is the usual choice.
5. Compute `d`, the inverse of `e` mod `φ(n)`.

The public key is `(e, n)`, and anyone may have it. The private key is `d`. Its owner keeps it secret, with `p`, `q` and `φ(n)`.

### Encryption and decryption

A message is first turned into a number `m`: its bytes, read as one big number. `m` must be smaller than `n`.

- To encrypt with the public key: `c = m^e mod n`.
- To decrypt with the private key: `m = c^d mod n`.

This works because `e * d = 1 + k * φ(n)` for some whole number `k`, and Euler's theorem says that `m^φ(n) mod n = 1` when `m` and `n` have no common factor. So `(m^e)^d mod n` is `m` again. In fact it works for every `m` below `n`.

This plain form is textbook RSA. Real systems add random padding before encrypting, so encrypting a message twice gives two different ciphertexts.

### Digital signatures

A signature uses the keys the other way round. The owner signs `m` with the private key: `s = m^d mod n`. Anyone with the public key computes `s^e mod n`. If the result equals `m`, the signature is valid: only someone who knows `d` could have made `s`.

In practice you sign a hash of the message, a short digest of fixed size, padded to the size of `n` in a standard format such as PKCS#1 v1.5. Tasks 4 and 5 leave out the hash.

An X.509 certificate holds a name, such as a web site's, and its public key, signed this way by its issuer, a certificate authority (CA).

![The secret primes p and q give n, in the public key (e, n), and with e they give the private key d. Encryption takes m to c with the public key and back with the private key; signing uses the keys the other way round.](figures/rsa-keys.svg "Each key undoes what the other does. The key's owner keeps the shaded values secret.")

### Why factoring protects d

All that is public is `e` and `n`. The owner computed `d` from `φ(n)`, which needs `p` and `q`, the factors of `n`. Anyone who factors `n` can do the same. Finding `d` from `e` and `n` alone is known to be as hard as factoring `n`.

Multiplying two primes is quick, but no known method factors a large `n` in any reasonable time. Current guidance is an `n` of 2048 bits or more, far beyond the largest RSA numbers anyone has factored. This lab's numbers are far smaller.

### Key terms

- **Public key**: `(e, n)`, which anyone may have, to encrypt to its owner or check the owner's signatures.
- **Private key**: `d`, which only its owner has, to decrypt and to sign.
- **Modulus**: `n`, the product of the primes `p` and `q`.
- **Digital signature**: a value only the private key's owner can make, which anyone can check with the public key.
- **BIGNUM**: OpenSSL's type for integers of any size.

### Check yourself

```question
Does 6 have an inverse mod 9? Does 2?
---
6 has none: 6 and 9 share the factor 3, so `6 * b mod 9` is always 0, 3 or 6. 2 has one, 5, because 10 mod 9 = 1. So `e` must have no common factor with `φ(n)`.
```

```question
A toy key has `n = 33`, `e = 3` and `d = 7`. Encrypt `m = 4`, then decrypt the result.
---
`c = 4^3 mod 33 = 64 mod 33 = 31`. Decrypting, `31^7 mod 33` is 4 again. Reducing after each step keeps the numbers small: `31^2 = 961`, and 961 mod 33 = 4.
```

```question
Bob wants to send Alice a secret. Alice wants to publish a statement that anyone can check came from her. Which key does each of them use?
---
Bob encrypts with Alice's public key: only her private key decrypts it. Alice signs with her private key, which only she has; anyone can check it with her public key.
```

```question
Why must the number `m` be smaller than `n`?
---
Every result mod `n` is between 0 and `n - 1`, so a message of `n` or more would decrypt to `m mod n`, a different number. For longer data, RSA usually encrypts a short secret key, which encrypts the data.
```

The SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers public-key cryptography in detail.
