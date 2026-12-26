The two programs from Task 3 share a hash and print different output, but they run the same instructions: only their data differs. Here you aim for something more meaningful: two programs with the same hash that run different code.

Suppose you write software that does good things, and send it to a trusted authority to be certified. The authority tests it thoroughly, decides that it does good things, and gives you a certificate that says so. So that you cannot change the program afterwards, the certificate includes the program's MD5 hash. The authority signs the certificate, so you cannot change the certificate or the program without breaking the signature.

You want a certificate for malicious software. Sending the malicious program to the authority has no chance. But the authority uses MD5, so you prepare two programs with the same MD5 hash. One always runs benign instructions and does good things; the other runs malicious instructions and does damage. You send the benign version, it passes, and you get a certificate that contains its hash. Your malicious program has the same hash, so the certificate is valid for it too. People who trust the authority will download it.

Carry out this attack. Create two programs that share an MD5 hash: one always runs benign instructions, and the other runs malicious instructions. What the instructions do is not important. It is enough to show that the two programs execute different instructions.

### Guidelines

Making two completely different programs with the same MD5 hash is quite hard. The two outputs of `md5collgen` must share a prefix, and, as Task 3 shows, any suffix you add must also be the same for both programs. Tools that accept two different prefixes exist, but they need far more computing power, so they are out of scope. You have to work within these limits.

There are many ways to do it. SEED suggests one; you are encouraged to find your own. In SEED's approach the program has two arrays, `X` and `Y`, and compares their contents. If they are the same, it runs the benign code. Otherwise it runs the malicious code:

```
Array X;
Array Y;

main()
{
  if(X's contents and Y's contents are the same)
      run benign code;
  else
      run malicious code;
  return;
}
```

Fill `X` and `Y` with values that help you find them in the binary. Then change their contents to make two versions with the same MD5 hash. In one, `X` and `Y` have the same contents, so the benign code runs. In the other they differ, so the malicious code runs. The technique is the same as in Task 3. Only the contents of the two arrays change; the program's logic stays the same.

This task has no Check of its own. A pair that passes Task 3's Check, with programs that behave differently, is the outcome this task asks for, so Task 3's Check cannot tell the two tasks apart.

> **Questions:** Which bytes differ between your benign and your malicious version? Why does the authority's signature still hold for the malicious one?
