Elgg 向查看者显示个人资料时不做编码，所以 Samy 个人资料里的 JavaScript 会在每个查看者的浏览器里运行。这里它弹出一个警告窗口：JavaScript 的 `alert()` 函数能做到。以 `samy` 登录（密码 `seedsamy`），把你的脚本放进 Samy 的个人资料，比如放在 Brief description 字段里。

这个脚本很短，放得进 Brief description 字段。更长的脚本可能放不进表单，那就把它放进扩展名为 `.js` 的单独文件，再用 `<script>` 标签的 `src` 属性加载：

```html
<script type="text/javascript"
        src="http://www.example.com/myscripts.js">
</script>
```

网页会从 `http://www.example.com` 获取脚本，它可以是任何 Web 服务器。

> **Note:** 机器不能上网，所以没有 `www.example.com`。要提供你自己的文件，用 `sudo` 把它放进 `/var/www/csp`：`http://www.example60.com/` 和 `http://www.example70.com/` 提供的就是这个文件夹（它们是任务 7 的 CSP 网站）。

> **Differs from SEED:** SEED 的讲义给出了这个任务的 JavaScript 程序；WebSeed 不给出代码。

> **Check:** 检查在你 Firefox 的隐藏标签页里以 Alice 登录，打开 Samy 的个人资料。那个标签页里弹出警告窗口，就通过。
