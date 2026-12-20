In this task you look at a property of MD5 that the next tasks need. MD5 splits its input into blocks of 64 bytes and hashes them one after another. The core of MD5 is a compression function. It takes two inputs: a 64-byte block of data and the result of the previous round. It produces a 128-bit value, the Intermediate Hash Value (IHV), which goes into the next round. If the round is the last one, the IHV is the final hash. The IHV that goes into the first round (IHV₀) is a fixed value.

From this we get a property of MD5. Given two inputs `M` and `N`, if `MD5(M) = MD5(N)`, then for any input `T`, `MD5(M ‖ T) = MD5(N ‖ T)`, where `‖` means concatenation. In words: if two inputs have the same hash, adding the same suffix to both gives two outputs with the same hash. Many other hash algorithms have this property too.

Your job in this task is to design an experiment that shows this property for MD5. Use the two files from Task 1 as `M` and `N`.

You can join files with `cat`. This puts the contents of `file2` after the contents of `file1` and saves the result in `file3`:

```
$ cat file1 file2 > file3
```

This task has no Check. It is an observation, so describe your experiment and what you saw in your report.
