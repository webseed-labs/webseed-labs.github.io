Let `p`, `q` and `e` be three prime numbers. Let `n = p*q`. We use `(e, n)` as the public key. Calculate the private key `d`.

The hexadecimal values of `p`, `q` and `e` are:

```
p = F7E75FDC469067FFDC4E847C51F452DF
q = E85CED54AF57E53E092113E62F436F4F
e = 0D88C3
```

Although `p` and `q` are quite large numbers, they are not large enough to be secure. They are small on purpose, for simplicity. In practice they should be at least 512 bits long. These ones are only 128 bits.

`bn_sample.c` is SEED's example of the BIGNUM functions. Build it with `cd ~/lab && make` and run it with `./bn_sample`. Write your own program for this task, using the functions that the handout's Background section lists (`BN_mod_inverse`, `BN_mul`, `BN_sub` and the others). Remember that `d` is the inverse of `e` modulo `(p-1)(q-1)`.

Write the result `d`, in hexadecimal, to `~/lab/task1.txt`.

**Check:** passes when `~/lab/task1.txt` holds the right `d`. Upper or lower case, a `0x` in front and spaces or newlines do not matter.

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.
