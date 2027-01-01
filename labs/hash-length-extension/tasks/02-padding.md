A length extension attack adds data after the original message's padding, so you must be able to build that padding yourself.

SHA-256's block size is 64 bytes, so it pads a message `M` to a multiple of 64 bytes. RFC 6234 defines the padding: one byte `\x80`, then as many `0` bytes as needed, then an 8-byte (64-bit) length field. The length is the number of **bits** in `M`.

Take `M = "This is a test message"`. It is 22 bytes long, so the padding is `64 - 22 = 42` bytes, including the 8 bytes of the length field. `M` is `22 * 8 = 176 = 0xB0` bits long. SHA-256 hashes this padded message:

```
"This is a test message"
"\x80"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\xB0"
```

The length field is big-endian. For a message of `0x012345` bits, it is:

```
"\x00\x00\x00\x00\x00\x01\x23\x45"
```

1. Write down the message the server hashes for a request to list files, with a `<key>` and its `<uid>` from `LabHome/key.txt`:

   ```
   <key>:myname=<name>&uid=<uid>&lstcmd=1
   ```

2. Construct its padding: `\x80`, the `0` bytes, and the length field.

3. Check that you have the right number of bytes. The terminal's `printf` turns `\x80` into that one byte, and `wc -c` counts bytes. For the example above:

   ```
   $ printf 'This is a test message\x80\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xB0' | wc -c
   64
   ```

   Your padded message must also give a multiple of 64.

4. Encode the padding for a URL: write every byte with `%` in place of `\x`, so `\x80` becomes `%80`. The server turns the encoded bytes back into binary bytes. For example:

   ```
   "\x80\x00\x00\x99" should be encoded as "%80%00%00%99"
   ```

> **Questions:** How long is your message, and how many `0` bytes does its padding need? The key does not appear in the padding: which parts of the padding still depend on it?
