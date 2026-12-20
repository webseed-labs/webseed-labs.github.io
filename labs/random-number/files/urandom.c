#include <stdio.h>
#include <stdlib.h>

/* WebSeed: SEED's handout gives only the lines inside main(). The includes, main() and the return are WebSeed's, so the lines compile. */
int main(void)
{
  #define LEN 16  // 128 bits

  unsigned char *key = (unsigned char *) malloc(sizeof(unsigned char)*LEN);
  FILE* random = fopen("/dev/urandom", "r");
  fread(key, sizeof(unsigned char)*LEN, 1, random);
  fclose(random);

  return 0;
}
