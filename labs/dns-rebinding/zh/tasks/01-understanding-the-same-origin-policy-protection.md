对 IoT 设备的攻击分好几步。第一步展示浏览器实现的同源策略保护（[同源策略和主机名](#concepts-the-same-origin-policy-and-host-names)）。三个网页参与其中：

```
URL 1:  http://www.seedIoT32.com
URL 2:  http://www.seedIoT32.com/change
URL 3:  http://www.attacker32.com/change
```

URL 1 显示恒温器当前的温度设置，它每秒从 IoT 服务器获取一次。URL 2 和 URL 3 是相同的网页：一行字“Click the button to set the temperature to 99 ℃”，下面一个按钮。其中一个来自 IoT 服务器，另一个来自攻击者的服务器。每个按钮都会向 IoT 服务器发送请求，把恒温器的温度升到 `99` 摄氏度。

1. 在 Firefox 中打开这三个 URL，每个一个标签页。让 URL 1 留在手边，用来观察温度。
2. 点击 URL 2 上的按钮，再点击 URL 3 上的按钮。
3. 为了弄清其中一个为什么失败，在它的标签页中打开 Firefox 的 Web 控制台，再点一次它的按钮。如果有错误，控制台会显示错误信息：

   ```
   Web Developer -> Web Console
   ```

> **Questions:** 哪个网页能设置恒温器的温度？对另一个网页，Web 控制台显示了什么？同源策略为什么会让那个网页失败？

> **Note:** “浏览器”标签页把 Firefox 的窗口最大化到整个窗格，所以三个窗口无法并排显示：用三个标签页，在它们之间切换。在 Firefox ESR 153 中，Web 控制台在 ☰ → More tools → Web Developer Tools（Console 面板）下。用菜单打开：你自己的浏览器可能会先截获 `Ctrl+Shift+K` 这类快捷键，它们就到不了“浏览器”标签页中的 Firefox。

> **Differs from SEED:** SEED 建议并排打开三个 Firefox 窗口；这里三个网页在三个标签页中。SEED 的菜单路径 Web Developer → Web Console 来自较旧的 Firefox。
