In this lab you make real MD5 collisions. A secure hash function should make it infeasible to find two different inputs with the same hash. MD5 does not. You use Marc Stevens's fast collision generator, `md5collgen`, to make two different files with the same MD5 hash. You then use it to build two programs that share a hash but behave differently.

Your work folder is `~/lab` (`/home/seed/lab`). It starts empty. `md5collgen`, `gcc`, `xxd`, `hexedit`, `head`, `tail`, `cat`, `diff` and `md5sum` are installed. The machine has no Internet access.

> **Differs from SEED:** this machine has no desktop, so view and edit binary files with `hexedit` or `xxd` instead of the bless hex editor. Press Ctrl+X to leave `hexedit`. `md5collgen` is SEED's own build for arm64. In the browser it takes much longer than on a normal computer: from about 7 seconds to about 3 minutes for one collision, depending on the prefix. Be patient, and do not interrupt it. The Check buttons are an extra: SEED has none.
