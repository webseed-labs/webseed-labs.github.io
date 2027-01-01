`/dev/urandom` is the other way into the random pool, and it never blocks. Both devices make pseudo-random numbers from the pool's random data. On the older kernels SEED's handout describes, when the entropy is not sufficient, `/dev/random` pauses, while `/dev/urandom` keeps generating new numbers. Think of the data in the pool as the seed: from a seed, a generator can make as many pseudo-random numbers as you want. Here you test what `/dev/urandom` gives, and use it to make a key.

1. Read pseudo-random numbers from `/dev/urandom` with `cat`:

   ```
   $ cat /dev/urandom | hexdump
   ```

   SEED asks whether moving the mouse has any effect; there is no mouse here, so just watch what it prints. Stop `cat` with Ctrl+C.

2. Measure the quality of the numbers with `ent`, which is installed. Its manual says it "applies various tests to sequences of bytes stored in files and reports the results of those tests". It is useful for evaluating pseudo-random number generators for encryption and statistical sampling, among other uses. Save 1 MB from `/dev/urandom` in a file, and run `ent` on the file:

   ```
   $ head -c 1M /dev/urandom > output.bin
   $ ent output.bin
   ```

   For most results `ent` prints the ideal value too. For the chi square test, look at the percentage: below 1 or above 99, the bytes are almost certainly not random.

3. Make a key. In theory `/dev/random` is more secure, but in practice there is not much difference. The seed `/dev/urandom` uses is random and unpredictable, and it reseeds whenever new random data becomes available. A big problem with `/dev/random` is that its blocking can lead to denial-of-service attacks. So use `/dev/urandom` for random numbers. A program just reads from the device file, as this snippet does:

   ```c
     #define LEN 16  // 128 bits

     unsigned char *key = (unsigned char *) malloc(sizeof(unsigned char)*LEN);
     FILE* random = fopen("/dev/urandom", "r");
     fread(key, sizeof(unsigned char)*LEN, 1, random);
     fclose(random);
   ```

   The snippet is in `~/lab/urandom.c`, inside a `main()` with the `#include` lines it needs. Change it to generate a 256-bit encryption key, and print the key. Build it with `cd ~/lab && make`, and run it with `./urandom`.

> **Questions:** What does `ent` report about the numbers from `/dev/urandom`, and is their quality good? Which of its results show it?

> **Differs from SEED:** SEED gives only the snippet; WebSeed puts it in a `main()` with the `#include` lines it needs, so it compiles, and adds a `Makefile`. SEED's VM has a mouse; this machine has none.
