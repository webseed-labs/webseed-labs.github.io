In Task 3 you made two programs with the same MD5 hash and different output. They still run the same instructions, though. Only the data they print differs. In this task you aim for something more meaningful.

Suppose you write software that does good things. You send it to a trusted authority to be certified. The authority tests your software thoroughly and decides it does good things. It gives you a certificate that says your program is good. To stop you changing the program after you get the certificate, the certificate includes the MD5 hash of your program. The authority signs the certificate, so you cannot change the certificate or the program without breaking the signature.

You want a certificate for malicious software, but you have no chance if you send the malicious program to the authority. The authority uses MD5, though. So you prepare two programs. One always runs benign instructions and does good things. The other runs malicious instructions and does damage. You find a way to give them the same MD5 hash.

You send the benign version to the authority. It passes, and you get a certificate that contains its hash. Your malicious program has the same hash, so the certificate is valid for it too. You now hold a valid certificate for a malicious program. People who trust the authority will download it.

The objective of this task is to carry out this attack. Create two programs that share an MD5 hash. One always runs benign instructions. The other runs malicious instructions. What the instructions do is not important. It is enough to show that the two programs execute different instructions.

### Guidelines

Making two completely different programs with the same MD5 hash is quite hard. The two outputs of `md5collgen` must share a prefix. As Task 3 shows, any suffix you add must also be the same for both programs. Tools that accept two different prefixes exist, but they need far more computing power, so they are out of scope. You have to work within these limits.

There are many ways to do it. SEED suggests one, and you are encouraged to find your own. In SEED's approach you create two arrays, `X` and `Y`. The program compares their contents. If they are the same, it runs the benign code. Otherwise it runs the malicious code:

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

Fill `X` and `Y` with values that help you find them in the binary. Then change their contents to make two versions with the same MD5 hash. In one version `X` and `Y` have the same contents, so the benign code runs. In the other they differ, so the malicious code runs. This uses the same technique as Task 3. The only thing you change is the contents of the two arrays. The logic of the program stays the same.

This task has no Check of its own. A pair that passes Task 3's Check, with programs that behave differently, is the outcome this task asks for, so Task 3's Check cannot tell the two tasks apart. Show your two programs and what each one does in your report.

> **Differs from SEED:** none in the task itself. The Check on Task 3 covers the outcome of this task too.
