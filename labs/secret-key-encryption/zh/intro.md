### 文件

你的文件在 `~/lab`（`/home/seed/lab`）里：`ciphertext.txt`、`freq.py`、`pic_original.bmp`、`pic_shapes.bmp`、`sample_code.py` 和 `words.txt`。`pic_shapes.bmp` 是给任务 3 的另一张图片。需要的软件都已装好。这台机器不能上网。

### 图片和字节

这台机器没有桌面。用 `seedview FILE.bmp` 在终端里显示图片；终端越宽，显示的细节越多。用 `xxd`、`dd` 或 Python 修改文件里的字节。

### 加密预言机

任务 6.3 的加密预言机已经在 `10.9.0.80` 的 3000 端口上运行，不用你启动。在第二个终端标签页 `seed@VM (2)` 里用 `nc 10.9.0.80 3000` 和它交互，在第一个标签页里算出你的下一个明文。

### 检查

任务 3 和任务 7 有检查按钮。每次检查都读取你在 `~/lab` 里的文件，不做任何改动。每个任务末尾的检查框写明了它的检查看什么。

> **Differs from SEED:** SEED 的虚拟机有桌面，带图片查看器 `eog` 和十六进制编辑器 bless。这里用 `seedview` 显示图片，用 `xxd`、`dd` 或 Python 修改字节。SEED 在容器里运行加密预言机，要你在任务 6.3 中自己启动。这里它运行在这台机器上，用的是那个容器的地址，而且一开始就在运行。SEED 要你为任务 3 自己选第二张图片；WebSeed 提供了 `pic_shapes.bmp`。检查按钮是额外加的：SEED 没有。
