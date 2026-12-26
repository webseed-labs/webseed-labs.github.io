Start where RSA starts, with the keys: the owner computes the private key from two secret primes ([RSA keys](#concepts-rsa-keys)).

Let `p`, `q` and `e` be three prime numbers, and `n = p*q`. `(e, n)` is the public key. In hexadecimal:

```
p = F7E75FDC469067FFDC4E847C51F452DF
q = E85CED54AF57E53E092113E62F436F4F
e = 0D88C3
```

`p` and `q` are large, but not large enough to be secure: they are only 128 bits, for simplicity. In practice they should be at least 512 bits long.

1. Build SEED's example of the BIGNUM functions, `bn_sample.c`, with `cd ~/lab && make`, and run it with `./bn_sample`. Read it to see how the functions are used.
2. Write your own program that calculates the private key `d`, with the BIGNUM functions (`BN_mod_inverse`, `BN_mul`, `BN_sub` and the others). Link it with `-lcrypto`, as the `Makefile` does for `bn_sample.c`.
3. Write `d`, in hexadecimal, to `~/lab/task1.txt`.

> **Questions:** Which values did you use that are not in the public key? Why can someone who has only `(e, n)` not calculate `d` the same way?

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task1.txt` holds the right `d`, in hexadecimal. Upper or lower case, a `0x` in front and spaces or newlines do not matter.
