后面的任务要伪造 Elgg 网页发出的那种 HTTP 请求，所以先得看到这些请求。Firefox 的开发者工具能显示它们，还能指出你的 JavaScript 里的错误。

### 指南：查看 HTTP 头部

1. 在“浏览器”标签页里打开 Network 工具：

   ```
   Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Network
   ```

2. 登录 Elgg，比如以 `samy` 登录。工具会显示让你登录的 HTTP POST 请求（`/action/login`）。
3. 点这个请求，右侧窗格显示它的详情。**Headers** 标签页显示请求和响应的头部，包括 URL、请求方法和 Cookie。**Request** 标签页显示发送的参数，包括 `username` 和 `password`。

GET 请求的显示方式和 POST 请求一样。

**字号**：工具里的字很小。要放大，就在 Network 工具里随便点一下，再按 `Ctrl` 和 `+`。

### 指南：调试 JavaScript

控制台会显示你的 JavaScript 在哪里出错。

1. 打开控制台：

   ```
   Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Console
   ```

2. 确认顶部的过滤按钮里选中了 **Errors**。想看警告信息，就把 **Warnings** 也选上。

代码出错时，控制台显示一条消息，右边是出错的那一行。点行号就能跳到代码里的那个位置。

> **Note:** 用 Firefox 的菜单打开这些工具：`Ctrl+Shift+K` 这类快捷键，可能还没到达“浏览器”标签页里的 Firefox，就被你自己的浏览器截走了。

> **Differs from SEED:** SEED 的虚拟机装有“HTTP Header Live”插件；这里的机器不能上网，装不了插件，所以按上面那样用 Network 工具。SEED 用图片展示这些工具；上面用文字描述，用的是 Firefox ESR 153 里的名字（它的 Network 工具把参数标签页叫作 **Request**，控制台的过滤器是按钮）。
