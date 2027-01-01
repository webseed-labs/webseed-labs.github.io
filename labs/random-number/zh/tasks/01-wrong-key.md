好的伪随机数必须从随机的东西开始，否则结果就很容易预测。`~/lab/keygen.c` 里的这个程序用当前时间给伪随机数生成器设种子，生成一个 128 位的密钥：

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

库函数 `time()` 返回的时间，是自纪元 `1970-01-01 00:00:00 +0000 (UTC)` 以来的秒数。

1. 用 `cd ~/lab && make` 编译程序，再用 `./keygen` 运行它。多运行几次。
2. 把标着 `(1)` 的那一行，也就是 `srand` 那一行，注释掉。
3. 再次运行 `make`，再多运行几次 `./keygen`。然后把 `srand` 那一行恢复：任务 2 要用到它。

> **Questions:** 保留 `srand` 那一行和去掉它时，每次运行之间各有什么变化？根据你看到的，`srand()` 和 `time()` 在这个程序里起什么作用？要得到同样的密钥，需要知道什么？

> **Differs from SEED:** SEED 的代码清单写的是 `void main()`，而 `~/lab/keygen.c` 写的是 `int main(void)`，还加了一行 `return 0;`；行标记写成 `// (1)`。GCC 14 对 `void main()` 只给出警告，但这样改能让编译干干净净。SEED 没有提供 `Makefile`；WebSeed 加了一个。
