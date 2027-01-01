Most modes need an initial vector (IV). If IVs are chosen carelessly, data encrypted with a strong cipher and mode can still be insecure. Chapter 21.5 of the SEED book explains this task in detail.

### Task 6.1: IV experiment

An IV must never be reused with the same key. Encrypt the same plaintext (1) with two different IVs and (2) with the same IV.

> **Questions:** How do the ciphertexts compare in each case? Why must an IV be unique?

### Task 6.2: Common mistake: using the same IV

You might argue that reusing an IV is safe if the plaintext never repeats. Take Output Feedback (OFB) mode. An attacker has a plaintext P1 and its ciphertext C1. Can they decrypt other messages if the IV is always the same? Find P2 from these values:

```
Plaintext  (P1): This is a known message!
Ciphertext (C1): a469b1c502c1cab966965e50425438e1bb1b5f9037a4c159
Plaintext  (P2): (unknown to you)
Ciphertext (C2): bf73bcd3509299d566c35b5d450337e1bb175f903fafc159
```

> **Questions:** If CFB (Cipher Feedback) mode replaced OFB, how much of P2 could be revealed? You only need to answer the question.

This is a known-plaintext attack: the attacker has a plaintext and its ciphertext. A scheme that reveals further secrets this way is not secure. `sample_code.py` shows how to XOR ASCII and hex strings in Python; read it, and run it with `./sample_code.py`.

### Task 6.3: Common mistake: using a predictable IV

For many schemes, IVs must also be unpredictable. Bob has just sent an encrypted message, and Eve knows it is either `Yes` or `No`. Eve can see the ciphertext and the IV, but AES is strong, so she cannot tell which. Bob, though, uses predictable IVs, and Eve knows the next one.

A good cipher must also withstand a chosen-plaintext attack, where the attacker can get the ciphertext of any plaintext they choose. Bob will encrypt any plaintext Eve gives him, with a new IV each time, but his IVs are predictable. Construct a message, have Bob encrypt it, and use the result to find out whether Bob's message is Yes or No.

An encryption oracle plays Bob, with 128-bit AES in CBC mode and the padding of Task 4. Talk to it in the second terminal tab, `seed@VM (2)`:

```
$ nc 10.9.0.80 3000
Bob's secret message is either "Yes" or "No", without quotations.
Bob's ciphertex: 54601f27c6605da997865f62765117ce
The IV used    : d27d724f59a84d9b61c0f2883efa7bbc

Next IV        : d34c739f59a84d9b61c0f2883efa7bbc
Your plaintext : 11223344aabbccdd
Your ciphertext: 05291d3169b2921f08fe34449ddc3611

Next IV        : cd9f1ee659a84d9b61c0f2883efa7bbc
Your plaintext : <your input>
```

After showing the next IV, the oracle asks for a plaintext in hex, encrypts it with that IV, and prints the ciphertext. The IV changes each time, but predictably; to keep the task simple, the oracle prints it. Press Ctrl+C to leave; Ctrl+D does not end the session.

Further reading: <https://defuse.ca/cbcmodeiv.htm>. What IVs need depends on the scheme. You are safe if you always use a new IV for each encryption, from a good random number generator, so that attackers cannot predict it.

> **Differs from SEED:** SEED runs the oracle in a container, which you start before this task. Here it is already running.
