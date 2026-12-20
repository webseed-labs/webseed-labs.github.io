To carry out a hash length extension attack, you need to know how a one-way hash pads its input. The block size of SHA-256 is 64 bytes, so SHA-256 pads a message `M` to a multiple of 64 bytes. According to RFC 6234, the padding is one byte `\x80`, then as many `0` bytes as needed, then a 64-bit (8-byte) length field. The length is the number of **bits** in `M`.

Take the message `M = "This is a test message"`. It is 22 bytes long, so the padding is `64 - 22 = 42` bytes, and that includes the 8 bytes of the length field. The length of `M` in bits is `22 * 8 = 176 = 0xB0`. SHA-256 works on this padded message:

```
"This is a test message"
"\x80"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"
"\x00\x00\x00"
"\x00\x00\x00\x00\x00\x00\x00\xB0"
```

The length field is in big-endian byte order. If the length of the message is `0x012345`, the length field in the padding is:

```
"\x00\x00\x00\x00\x00\x01\x23\x45"
```

**Task.** Construct the padding for this message. Take the value of `<key>` and `<uid>` from `LabHome/key.txt`:

```
<key>:myname=<name>&uid=<uid>&lstcmd=1
```

In a URL, every byte of the padding must be written with `%` in place of `\x`. For example, `\x80` in the padding becomes `%80` in the URL. The server turns the encoded bytes back into binary bytes. For example:

```
"\x80\x00\x00\x99" should be encoded as "%80%00%00%99"
```

You can build the padding in a short Python program. `python3` is installed.

> **Differs from SEED:** none. The task is the same. This task has no Check.
