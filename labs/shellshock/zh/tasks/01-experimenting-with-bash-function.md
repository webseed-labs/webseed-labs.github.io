现在 Linux 系统里的 bash 都已打过补丁，不再受 Shellshock 攻击影响。为了这个实验，系统装了一个有漏洞的 bash 版本 `/bin/bash_shellshock`，整个实验都用它。SEED 的实验文件里也有它，名叫 `bash_shellshock`。

1. 设计一个实验，判断某个 bash 是否有 Shellshock 漏洞（[解析漏洞](#concepts-the-parsing-bug)）。
2. 在有漏洞的 bash `/bin/bash_shellshock` 上运行这个实验。
3. 在打过补丁的版本 `/bin/bash` 上运行同样的实验。

> **Note:** 直接在这个终端里运行这两个程序。

> **Questions:** 对每个 bash，你的实验分别说明了什么？是什么造成了差别？

> **Differs from SEED:** SEED 让你在服务器的容器里或虚拟机上运行 `bash_shellshock`。这里没有容器。
