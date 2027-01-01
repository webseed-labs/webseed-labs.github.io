现在开始攻击。你知道一个有效的请求 `R`、它的 MAC 和 MAC 密钥的长度，但不知道密钥。从这些出发，伪造一个追加了 `download` 命令的请求，并算出它的有效 MAC。

#### 一个例子

取消息 `M = "This is a test message"` 和它的 MAC。在填充后的 `M` 后面追加消息 `"Extra message"`，不用密钥算出新的 MAC。`M` 的 MAC 是：

```
$ echo -n "This is a test message" | sha256sum
6f3438001129a90c5b1637928bf38bf26e39e57c6e9511005682048bedbef906
```

下面的程序计算新消息的 MAC。它把 `M` 的 MAC 载入 SHA-256 的状态（`c.h[0]` 到 `c.h[7]`），再对 `Extra message` 做哈希。在这之前的 64 个 `*` 字节只是让它计入 64 字节，也就是填充后 `M` 的长度；`M` 更长时，这个数是 64 的更大的倍数。把程序保存为 `~/lab` 里的 `length_ext.c`。

```c
/* length_ext.c */
#include <stdio.h>
#include <arpa/inet.h>
#include <openssl/sha.h>

int main(int argc, const char *argv[])
{
  int i;
  unsigned char buffer[SHA256_DIGEST_LENGTH];
  SHA256_CTX c;

  SHA256_Init(&c);
  for(i=0; i<64; i++)
     SHA256_Update(&c, "*", 1);

  // MAC of the original message M (padded)
  c.h[0] = htole32(0x6f343800);
  c.h[1] = htole32(0x1129a90c);
  c.h[2] = htole32(0x5b163792);
  c.h[3] = htole32(0x8bf38bf2);
  c.h[4] = htole32(0x6e39e57c);
  c.h[5] = htole32(0x6e951100);
  c.h[6] = htole32(0x5682048b);
  c.h[7] = htole32(0xedbef906);

  // Append additional message
  SHA256_Update(&c, "Extra message", 13);
  SHA256_Final(buffer, &c);

  for(i = 0; i < 32; i++) {
     printf("%02x", buffer[i]);
  }
  printf("\n");
  return 0;
}
```

这样编译和运行它：

```
$ cd ~/lab
$ gcc length_ext.c -o length_ext -lcrypto
$ ./length_ext
eb71f88b08909fa9fe582c994a6f620b739045287104bf44fad9a2d0e28d6bf3
```

这是整条新消息的哈希：填充后的 `M`（任务 2），再加上 `Extra message`。你可以直接计算它，看看两者是否一致：

```
$ printf 'This is a test message\x80\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xB0Extra message' | sha256sum
eb71f88b08909fa9fe582c994a6f620b739045287104bf44fad9a2d0e28d6bf3  -
```

> **Note:** 用 GCC 14 和 OpenSSL 3.5 编译 `length_ext.c` 时会有弃用警告，因为底层的 `SHA256_*` 函数已经弃用。程序照样能用。

#### 攻击

1. 像任务 1 那样，用 `LabHome/key.txt` 里的一个 `<uid>` 和它的 MAC 密钥，为这个请求生成有效的 MAC。这是你最后一次用到密钥。

   ```
   http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1&mac=<mac>
   ```

2. 从这个 `<mac>` 出发，不用密钥，为追加了 `download` 命令的新请求算出 `<new-mac>`。`<padding>` 是第一个请求的消息的填充，像任务 2 那样做 URL 编码：

   ```
   http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1<padding>&download=secret.txt&mac=<new-mac>
   ```

3. 发送新请求，确认你拿到了 `secret.txt` 的内容。

> **Note:** 用 `curl` 发送，并把整个 URL 放在单引号里。如果服务器说你的 MAC 无效，就找出是哪一部分错了：你手里有密钥，所以可以像例子里那样直接计算整条新消息的哈希（攻击者做不到这一点），再比较。

> **Questions:** 关于密钥，你需要知道什么？又始终不知道什么？为什么 `<padding>` 放在 `lstcmd=1` 和 `&download=secret.txt` 之间，而不放在末尾？

> **Differs from SEED:** SEED 从浏览器发送请求。这里你用 `curl`。SEED 的虚拟机用 OpenSSL 1.1.1，它没有把 `SHA256_*` 函数标为弃用。

> **Check:** 检查读服务器的请求日志，这份日志只有 root 能读。如果某个请求的查询里有 `download=secret.txt` 和 `%80` 填充字节，而服务器为它返回了 `secret.txt` 的内容，检查就通过。它不看你是怎样算出 MAC 的。
