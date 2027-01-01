Now the attack. You know a valid request `R`, its MAC and the size of the MAC key, but not the key. From these, forge a request that adds a `download` command, and compute its valid MAC.

#### An example

Take the message `M = "This is a test message"` and its MAC. Add the message `"Extra message"` after the padded `M`, and compute the new MAC without the key. `M`'s MAC is:

```
$ echo -n "This is a test message" | sha256sum
6f3438001129a90c5b1637928bf38bf26e39e57c6e9511005682048bedbef906
```

This program computes the MAC of the new message. It loads `M`'s MAC into SHA-256's state (`c.h[0]` to `c.h[7]`), then hashes `Extra message`. The 64 `*` bytes before that only make it count 64 bytes, the length of padded `M`; for a longer `M`, that is a larger multiple of 64. Save the program as `length_ext.c` in `~/lab`.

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

Compile it and run it like this:

```
$ cd ~/lab
$ gcc length_ext.c -o length_ext -lcrypto
$ ./length_ext
eb71f88b08909fa9fe582c994a6f620b739045287104bf44fad9a2d0e28d6bf3
```

This is the hash of the whole new message: padded `M` (Task 2), then `Extra message`. You can compute that directly, to see that the two agree:

```
$ printf 'This is a test message\x80\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xB0Extra message' | sha256sum
eb71f88b08909fa9fe582c994a6f620b739045287104bf44fad9a2d0e28d6bf3  -
```

> **Note:** With GCC 14 and OpenSSL 3.5, `length_ext.c` compiles with deprecation warnings, because the low-level `SHA256_*` functions are deprecated. The program still works.

#### The attack

1. Generate a valid MAC for this request, as in Task 1, with a `<uid>` and its MAC key from `LabHome/key.txt`. This is the last time you use the key.

   ```
   http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1&mac=<mac>
   ```

2. Starting from this `<mac>`, without the key, compute `<new-mac>` for a new request that adds the `download` command. `<padding>` is the padding of the first request's message, URL-encoded as in Task 2:

   ```
   http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1<padding>&download=secret.txt&mac=<new-mac>
   ```

3. Send the new request, and check that you get the content of `secret.txt`.

> **Note:** Send it with `curl`, and put the whole URL in single quotes. If the server says that your MAC is not valid, find out which part is wrong: you do have the key, so compute the hash of the whole new message directly, as in the example (an attacker cannot do that), and compare.

> **Questions:** What did you need to know about the key, and what did you never learn? Why does `<padding>` go between `lstcmd=1` and `&download=secret.txt`, and not at the end?

> **Differs from SEED:** SEED sends the request from a browser. Here you use `curl`. SEED's VM has OpenSSL 1.1.1, which does not mark the `SHA256_*` functions deprecated.

> **Check:** the Check reads the server's log of requests, which only root can read. It passes when the server has sent back the content of `secret.txt` for a request whose query has `download=secret.txt` and a `%80` padding byte. It does not look at how you made the MAC.
