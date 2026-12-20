#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#define KEYSIZE 16

/* WebSeed: "int main(void)" and "return 0" replace SEED's "void main()". GCC 14 accepts SEED's form only with a warning. */
int main(void)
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
  return 0;
}
