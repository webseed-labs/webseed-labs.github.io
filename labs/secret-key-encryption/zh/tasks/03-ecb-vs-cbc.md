`pic_original.bmp` 是一张简单的图片。像任务 2 那样加密它两次，一次用 ECB（电子密码本）模式，一次用 CBC（密码分组链接）模式，存成两个文件。然后：

1. 把每个加密后的文件当作图片来看。BMP 文件的前 54 个字节是它的头部。头部有效，文件才能显示成图片，所以要把原来的头部放在加密后的数据前面。假设 `ecb.bin` 是用 ECB 加密后的图片，下面这几条命令把原图的头部和 `ecb.bin` 第 54 个字节之后的数据拼起来：

   ```
   $ head -c 54 pic_original.bmp > header
   $ tail -c +55 ecb.bin > body
   $ cat header body > new.bmp
   ```

   对 CBC 也这样做，结果用另一个文件名。

2. 用 `seedview` 显示每张加密后的图片，和原图对照着看。终端越宽，显示的细节越多。

   ```
   $ seedview pic_original.bmp
   $ seedview new.bmp
   ```

3. 换一张图片重复这个实验。可以用 `pic_shapes.bmp`。

> **Questions:** 从每张加密后的图片里，你能看出原图的什么信息吗？解释你看到的现象。

> **Differs from SEED:** SEED 用图片查看器 `eog` 显示图片，用十六进制编辑器 bless 修改头部。这里由 `seedview` 在终端里显示图片，由上面的命令替换头部。SEED 要你自己选第二张图片。

> **Check:** `~/lab` 或其中某个文件夹里要有两张这样由 `pic_original.bmp` 做出的图片，检查才会通过：一张用 ECB 加密，一张用 CBC 加密。由 `pic_shapes.bmp` 做出的图片不算。
