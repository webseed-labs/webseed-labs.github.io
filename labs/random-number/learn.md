Programs that make encryption keys need random numbers. If an attacker can guess the numbers, the attacker can guess the keys. Well-known products, including Netscape and Kerberos, have made mistakes here. In this lab you see why a seed taken from the clock gives guessable keys, and you break such a key. You then look at how Linux collects randomness, and read keys from `/dev/urandom`.

### Pseudo-random numbers

True random numbers come from physical events, such as electrical noise or the exact timing of a key press. Software, which only follows instructions, cannot make them on its own, so most programs use pseudo-random numbers.

A pseudo-random number generator (PRNG) is an algorithm with an internal state. Each time a program asks for a number, the PRNG computes one from the state, then updates the state. The seed is the value that sets the starting state. The algorithm is fixed, so the seed decides the whole sequence: the same seed always gives the same numbers.

A good PRNG's numbers look random: they are spread evenly and pass statistical tests, which is what a simulation needs. A key needs more: nobody must be able to guess it.

### Seeds and guessing

Anyone who knows the algorithm and the seed can run the generator and get every number it gives. So a key made by a PRNG is only as hard to guess as its seed. Sixteen bytes of output look like a 128-bit key, but if the seed had only a million possible values, the key has at most a million too.

A common seed is the current time, read as Unix time. But the time is not secret: someone who knows roughly when a key was made can narrow its seed down to a small set.

A seed's size limits it too: a generator with a 32-bit seed gives at most about 4.3 billion different sequences, however random the seed.

![Seeds 1 to N go through one fixed generator, each giving one key. The N keys are a small set inside the 2¹²⁸ possible 128-bit keys.](figures/seed-keys.svg "Each seed gives one key, so N possible seeds give at most N keys.")

### Entropy and the kernel

Entropy measures how hard a value is to guess, in bits. A value with n bits of entropy is as hard to guess as n coin flips: it is one of 2ⁿ equally likely possibilities.

Linux collects entropy from events whose exact timing software cannot predict, such as key presses, mouse movements, interrupts and disk requests. It mixes them into an entropy pool, and keeps an estimate, in bits, of the entropy it has collected.

Two device files give out bytes made from the pool with cryptographic functions: `/dev/random` and `/dev/urandom`. In the kernels SEED's handout describes, `/dev/random` lowered the estimate as it gave out bytes, and blocked, making the reader wait, when the estimate ran too low. `/dev/urandom` never blocked. Newer kernels changed this; Tasks 3 and 4 say how this machine differs.

### Generators for keys

A cryptographically secure PRNG (CSPRNG) is built so that its output gives nothing away. Someone who has seen all its earlier output cannot predict the next bit, or work out its state, any better than by guessing.

Generators made for simulations, such as the C library's `rand()`, are built for speed and an even spread instead. For many of them, a run of outputs is enough to predict the rest.

So a key should come from a CSPRNG with enough entropy in its seed: the kernel's, through `/dev/urandom` or the `getrandom()` system call, or a crypto library's, such as OpenSSL's `RAND_bytes()`.

### Key terms

- **Pseudo-random number generator (PRNG)**: an algorithm that computes a sequence of random-looking numbers from a starting state.
- **Seed**: the value that sets a PRNG's starting state.
- **Unix time**: the number of seconds since the Epoch, 1970-01-01 00:00:00 UTC.
- **Entropy**: how hard a value is to guess, in bits. n bits means 2ⁿ equally likely values.
- **Entropy pool**: where the kernel mixes the unpredictable events it collects.
- **CSPRNG**: a cryptographically secure PRNG, whose earlier output does not help anyone predict its next output.

### Check yourself

```question
A password has 8 characters, each picked at random from the 26 lower-case letters. About how many bits of entropy does it have?
---
About 38 bits. Each letter is one of 26 equally likely choices, about 4.7 bits (log₂ 26), and the letters are independent: 8 × 4.7 ≈ 37.6. That is 26⁸, about 2 × 10¹¹, passwords.
```

```question
For each password reset, a website seeds a PRNG with a fresh random 16-bit number, and turns its output into a 30-character reset code. How hard is a code to guess?
---
No harder than the seed. At most 2¹⁶ = 65,536 codes are possible, one for each seed, so a code has at most 16 bits of entropy, however long it is. Someone who knows the algorithm can compute every one.
```

```question
A card game seeds a simulation PRNG once, with a truly random seed, and deals every hand from it. Could a player who records the cards predict the next ones?
---
Possibly. The seed was unpredictable, but the generator was not built to hide its state. For many such generators, enough output reveals the state, and with it every number to come. A CSPRNG is built so that earlier output does not help.
```

```question
Why does the kernel mix many events into a pool, rather than use one, such as the time between two key presses?
---
One event holds only a few bits of entropy: an attacker may guess its timing to within a few possibilities. Many independent events add up to far more entropy, as long as enough of them stay unknown to the attacker.
```
