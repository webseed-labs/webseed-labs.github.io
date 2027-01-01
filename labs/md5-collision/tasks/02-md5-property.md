The next tasks rely on one property of MD5. Here you design an experiment that shows it.

MD5 splits its input into 64-byte blocks and hashes them one after another. Its core is a compression function, which takes a 64-byte block and the result of the previous round. It produces a 128-bit value, the Intermediate Hash Value (IHV), which goes into the next round; after the last round, the IHV is the hash. The IHV that goes into the first round (IHV₀) is a fixed value.

So if two inputs `M` and `N` have the same hash, `MD5(M) = MD5(N)`, then for any input `T`, `MD5(M ‖ T) = MD5(N ‖ T)`, where `‖` means concatenation. Adding the same suffix to two inputs with the same hash gives two outputs with the same hash. Many other hash algorithms have this property too.

Show it for MD5, with the two files from Task 1 as `M` and `N`. `cat` joins files; this puts the contents of `file2` after those of `file1`, in `file3` (use your own file names):

```
cat file1 file2 > file3
```

> **Questions:** Does the property hold for every suffix you tried, even one whose length is not a multiple of 64 bytes? Why, given that MD5 also pads its input?
