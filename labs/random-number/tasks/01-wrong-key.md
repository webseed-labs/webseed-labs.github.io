Good pseudo-random numbers must start from something random; otherwise the outcome is quite predictable. This program, in `~/lab/keygen.c`, seeds the pseudo-random number generator with the current time, and makes a 128-bit key:

```c
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#define KEYSIZE 16

void main()
{
  int i;
  char key[KEYSIZE];

  printf("%lld\n", (long long) time(NULL));
  srand (time(NULL));       // (1)

  for (i = 0; i< KEYSIZE; i++){
     key[i] = rand()%256;
     printf("%.2x", (unsigned char)key[i]);
  }
  printf("\n");
}
```

The library function `time()` returns the time as the number of seconds since the Epoch, `1970-01-01 00:00:00 +0000 (UTC)`.

1. Build the program with `cd ~/lab && make`, and run it with `./keygen`. Run it a few times.
2. Comment out the line marked `(1)`, the `srand` line.
3. Run `make` again, and run `./keygen` a few times. Then put the `srand` line back: Task 2 needs it.

> **Questions:** What changes from one run to the next, with the `srand` line and without it? From what you saw, what do `srand()` and `time()` do in this program? What would someone need to know to get the same key?

> **Differs from SEED:** `~/lab/keygen.c` has `int main(void)` and a `return 0;` where SEED's listing has `void main()`, and the line marker is written `// (1)`. GCC 14 only warns about `void main()`, but the fix keeps the build clean. SEED gives no `Makefile`; WebSeed adds one.
