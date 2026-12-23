To generate good pseudo random numbers, we need to start with something that is random. Otherwise, the outcome will be quite predictable. The following program uses the current time as a seed for the pseudo random number generator. It is in `~/lab/keygen.c`.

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

The library function `time()` returns the time as the number of seconds since the Epoch, `1970-01-01 00:00:00 +0000 (UTC)`. Run the code above, and describe your observations. Then, comment out the line marked `(1)` (the `srand` line), run the program again, and describe your observations. Use the observations in both cases to explain the purpose of the `srand()` and `time()` functions in the code.

> **Note:** Build the program with `cd ~/lab && make`, and run it with `./keygen`. Run `make` again after you change `keygen.c`.

> **Differs from SEED:** `~/lab/keygen.c` has `int main(void)` and a `return 0;` where SEED's listing has `void main()`, and the line marker is written `// (1)`. GCC 14 only warns about `void main()`, but the fix keeps the build clean. SEED gives no `Makefile`; WebSeed adds one.
