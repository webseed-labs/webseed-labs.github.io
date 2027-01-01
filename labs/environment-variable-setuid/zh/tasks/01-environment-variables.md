先从设置和删除环境变量的命令开始（[环境变量](#concepts-environment-variables)）。你在 `seed` 账户里使用 Bash。用户的默认 shell 在 `/etc/passwd` 中设定，就是每个条目的最后一个字段，`chsh` 可以修改它；做这个实验时不要修改它。

1. 用 `printenv` 或 `env` 命令打印环境变量。要查看某一个变量，例如 `PWD`，运行 `printenv PWD` 或 `env | grep PWD`。（那一大段代码是一个变量 `LS_COLORS`：`ls` 使用的颜色。）
2. 用 `export` 和 `unset` 设置和删除环境变量。这两个不是独立的程序：它们是 Bash 的内部命令，在 Bash 之外找不到它们。
