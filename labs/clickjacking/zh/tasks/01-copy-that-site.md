作为攻击者，先让你的页面尽可能像 Alice's Cupcakes：在页面里显示她的网站（[框架](#concepts-frames)）。

两个网站的文件在两个文件夹里。除了 `defender.css`，本实验里你会修改所有这些文件。

- `~/lab/defender`，Alice's Cupcakes：`index.html` 和 `defender.css`。
- `~/lab/attacker`，攻击者的网站：`attacker.html` 和 `attacker.css`。

HTML 内联框架元素（“iframe”）把一个 HTML 页面嵌进另一个页面。它的 `src` 属性指定要嵌入的网站，浏览器把那个网站载入 iframe。

1. 在 `attacker.html` 里加一个载入 `http://www.cjlab.com` 的 iframe。
2. 在 `attacker.css` 里，用 `height`、`width` 和 `position` 属性让 iframe 覆盖整个页面，并让按钮叠在 iframe 上面。让 iframe 没有边框。想一想 `position` 该用哪个值：'absolute' 还是 'relative'。
3. 打开攻击者的网站 `http://www.cjlab-attacker.com`，测试你的修改。

> **Note:** 两个网站原样提供 `~/lab/defender` 和 `~/lab/attacker`，所以保存的修改马上就会出现在网站上：Ctrl+Shift+R 会不用缓存重新载入页面。和 SEED 一样，攻击者的文件夹里还有 `hacked.html`，也就是攻击者的按钮转到的页面。这个任务没有检查；任务 2 的检查也需要这个框架。

> **Questions:**
>
> 1. 插入 iframe 后，攻击者的网站看起来是什么样？

> **Differs from SEED:** SEED 的文件夹是它虚拟机上的 `Labsetup/defender` 和 `Labsetup/attacker`，它把它们挂载进容器；这里是 `~/lab/defender` 和 `~/lab/attacker`。
