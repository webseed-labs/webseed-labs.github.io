In this task you generate a valid MAC for a URL without knowing the MAC key. Assume that you know the MAC of a valid request `R`, and the size of the MAC key. Your job is to forge a new request based on `R`, and still compute its valid MAC.

First, here is how it works on an example. Take the message `M = "This is a test message"` and its MAC. You add the message `"Extra message"` to the end of the padded `M`, and compute the new MAC without the key:

```
$ echo -n "This is a test message" | sha256sum
6f3438001129a90c5b1637928bf38bf26e39e57c6e9511005682048bedbef906
```

The program below computes the MAC of the new message:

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

Compile it like this:

```
$ gcc length_ext.c -o length_ext -lcrypto
```

> **Note:** With GCC 14 and OpenSSL 3.5, `length_ext.c` compiles with deprecation warnings, because the low-level `SHA256_*` functions are deprecated. The program still works.

**Task.** First generate a valid MAC for this request. Take `<uid>` and the MAC key from `LabHome/key.txt`:

```
http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1&mac=<mac>
```

Based on this `<mac>`, construct a new request that includes the `download` command. You may not use the secret key this time. The URL looks like this:

```
http://www.seedlab-hashlen.com/?myname=<name>&uid=<uid>&lstcmd=1<padding>&download=secret.txt&mac=<new-mac>
```

Send the request to the server, and show that you get the content of `secret.txt`.

> **Note:** Send it with `curl`, and put the whole URL in single quotes.

> **Differs from SEED:** SEED sends the request from a browser. Here you use `curl`. SEED's VM has OpenSSL 1.1.1, which does not mark the `SHA256_*` functions deprecated.

> **Check:** the Check reads the server's log of requests, which only root can read. It passes when the server has sent back the content of `secret.txt` for a request whose query has `download=secret.txt` and a `%80` padding byte. It does not look at how you made the MAC.
