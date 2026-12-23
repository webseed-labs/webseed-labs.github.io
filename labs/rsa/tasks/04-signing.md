The public and private keys in this task are the same as in Task 2. Generate a signature for the message below. Sign this message directly, not its hash value.

```
M = I owe you $2000.
```

Make a slight change to the message, such as changing `$2000` to `$3000`, and sign the modified message. Compare both signatures and describe what you observe.

Write the signature of the first message, `I owe you $2000.`, in hexadecimal, to `~/lab/task4.txt`.

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task4.txt` holds the right signature of the first message, `I owe you $2000.`, in hexadecimal. It does not look at the signature of the changed message. Case, a `0x` in front and whitespace do not matter.
