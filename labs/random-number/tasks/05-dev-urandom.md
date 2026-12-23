Linux provides another way to access the random pool via the `/dev/urandom` device, except that this device will not block. Both `/dev/random` and `/dev/urandom` use the random data from the pool to generate pseudo random numbers. When the entropy is not sufficient, `/dev/random` will pause, while `/dev/urandom` will keep generating new numbers. Think of the data in the pool as the "seed", and as we know, we can use a seed to generate as many pseudo random numbers as we want.

Let us see the behavior of `/dev/urandom`. We again use `cat` to get pseudo random numbers from this device. Please run the following command, and the describe whether moving the mouse has any effect on the outcome.

```
$ cat /dev/urandom | hexdump
```

> **Note:** There is no mouse on this machine, so there is nothing to move: describe what you see. Stop `cat` with Ctrl+C.

Let us measure the quality of the random number. We can use a tool called `ent`, which has already been installed in our VM. According to its manual, "`ent` applies various tests to sequences of bytes stored in files and reports the results of those tests. The program is useful for evaluating pseudo-random number generators for encryption and statistical sampling applications, compression algorithms, and other applications where the information density of a file is of interest". Let us first generate 1 MB of pseudo random number from `/dev/urandom` and save them in a file. Then we run `ent` on the file. Please describe your outcome, and analyze whether the quality of the random numbers is good or not.

```
$ head -c 1M /dev/urandom > output.bin
$ ent output.bin
```

Theoretically speaking, the `/dev/random` device is more secure, but in practice, there is not much difference, because the "seed" used by `/dev/urandom` is random and non-predictable (`/dev/urandom` does re-seed whenever new random data become available). A big problem of the blocking behavior of `/dev/random` is that blocking can lead to denial of service attacks. Therefore, it is recommended that we use `/dev/urandom` to get random numbers. To do that in our program, we just need to read directly from this device file. The following code snippet shows how.

```c
  #define LEN 16  // 128 bits

  unsigned char *key = (unsigned char *) malloc(sizeof(unsigned char)*LEN);
  FILE* random = fopen("/dev/urandom", "r");
  fread(key, sizeof(unsigned char)*LEN, 1, random);
  fclose(random);
```

Please modify the above code snippet to generate a 256-bit encryption key. Please compile and run your code; print out the numbers and include the screenshot in the report.

> **Note:** The snippet is in `~/lab/urandom.c`, inside a `main()` with the `#include` lines it needs. Build it with `cd ~/lab && make`, and run it with `./urandom`. Where the handout asks for a screenshot, Export saves a copy of your work, terminal transcripts included.

> **Differs from SEED:** SEED gives only the snippet; WebSeed puts it in a `main()` with the `#include` lines it needs, so it compiles, and adds a `Makefile`. SEED's VM has a mouse; this machine has none.
