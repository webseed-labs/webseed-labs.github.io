要伪造请求，你得知道真实的请求长什么样：它的 URL、方法和参数。Firefox 的开发者工具会显示网页发出的每个请求，也能帮你调试任务 3 里写的 JavaScript。这个任务让你熟悉它们。

### 指南：用 Web 开发者工具查看 HTTP 头部

在“浏览器”标签页里打开网络工具：

```
Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Network
```

1. 打开网络工具后，登录 Elgg。工具会列出让你登录的 POST 请求 `/action/login`。
2. 点击这个请求，右侧窗格会打开它的详细信息。**Headers** 标签页显示 URL、方法、Cookie，以及请求头和响应头。**Request** 标签页显示它发送的参数，其中有 `username` 和 `password`。
3. 用同样的方法捕获 GET 请求：在 Elgg 里点一个链接，看它发出的请求。

要放大工具里的小字，先在工具里任意位置点一下，再按 `Ctrl` 和 `+`。

> **Questions:** 你的 GET 请求和 POST 请求各带哪些参数？它们在请求的什么位置？

### 指南：调试 JavaScript

Firefox 的控制台会显示你写的 JavaScript 有哪些错误、错在哪里。打开它：

```
Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Console
```

在顶部的过滤按钮里选 **Errors**，想看警告的话再选 **Warnings**。每条错误消息的右侧写着引起错误的那一行：点击行号就能跳到代码里的那个位置。

> **Note:** 用 Firefox 的菜单打开这些工具。`Ctrl+Shift+K` 之类的快捷键可能先被你自己的浏览器截走，到不了“浏览器”标签页里的 Firefox。

> **Differs from SEED:** SEED 用图片展示这些工具。这里用文字描述，名称用 Firefox ESR 153 的：网络工具把参数标签页叫做 **Request**，控制台的过滤器是按钮。SEED 的讲义在任务 2 和任务 3 中提到“HTTP Header Live”插件。这里的机器没有互联网，装不了任何插件，所以这两个任务改用网络工具。
