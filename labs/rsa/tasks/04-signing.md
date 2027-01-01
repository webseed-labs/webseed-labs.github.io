A signature uses the keys the other way round: the private key makes it ([Digital signatures](#concepts-digital-signatures)). The keys are the same as in Task 2.

1. Generate a signature for this message. Sign the message itself, not its hash value, and turn it into a hex string first, as in Task 2:

   ```
   M = I owe you $2000.
   ```

2. Write the signature, in hexadecimal, to `~/lab/task4.txt`.
3. Make a slight change to the message, such as `$2000` to `$3000`, and sign the changed message.

> **Questions:** Compare the two signatures: how much do they have in common? What does that tell you about forging a signature for a changed message?

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task.

> **Check:** the Check passes when `~/lab/task4.txt` holds the right signature of the first message, `I owe you $2000.`, in hexadecimal. It does not look at the signature of the changed message. Case, a `0x` in front and whitespace do not matter.
