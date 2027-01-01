Start where RSA starts, with the keys: the owner computes the private key from two secret primes ([RSA keys](#concepts-rsa-keys)).

Let `p`, `q` and `e` be three prime numbers, and `n = p*q`. `(e, n)` is the public key. In hexadecimal:

```
p = F7E75FDC469067FFDC4E847C51F452DF
q = E85CED54AF57E53E092113E62F436F4F
e = 0D88C3
```

`p` and `q` are large, but not large enough to be secure: they are only 128 bits, for simplicity. In practice they should be at least 512 bits long.

1. Build SEED's example of the BIGNUM functions, `bn_sample.c`, with `cd ~/lab && make`, and run it with `./bn_sample`. Read it to see how the functions are used: `BN_new()` makes a number, `ctx` is work space that some functions need, and `printBN` prints a number in hexadecimal. These are the functions this lab needs:

   ```c
   BN_hex2bn(&a, "2A3B4C55");      // a = a number written in hexadecimal
   BN_sub(res, a, b);              // res = a - b
   BN_mul(res, a, b, ctx);         // res = a * b
   BN_mod_exp(res, a, b, n, ctx);  // res = a^b mod n
   BN_mod_inverse(res, a, n, ctx); // res = the inverse of a mod n
   BN_value_one()                  // the number 1, as a BIGNUM to pass to the others
   ```

2. Write your own program, `task1.c`, that calculates the private key `d` with these functions. You can start from a copy of the sample. Compile it with `gcc task1.c -o task1 -lcrypto`, and run it with `./task1`.
3. Write `d`, in hexadecimal, to `~/lab/task1.txt`.

> **Questions:** Which values did you use that are not in the public key? Why can someone who has only `(e, n)` not calculate `d` the same way?

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task1.txt` holds the right `d`, in hexadecimal. Upper or lower case, a `0x` in front and spaces or newlines do not matter.
