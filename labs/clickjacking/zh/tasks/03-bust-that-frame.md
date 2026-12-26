现在保护 Alice 的网站。框架破坏让页面不能显示在别的网站的框架里，所以能阻止任务 2 的攻击（[防御](#concepts-defences)）。这里，防御者页面里的一段脚本确保页面不管显示在哪里，都是最上层的窗口，这样攻击者的按钮就盖不到它上面。

`~/lab/defender/index.html` 里是 Alice's Cupcakes 主页的代码。补全其中的 JavaScript 函数 `makeThisFrameOnTop()`。你的代码比较 `window.top` 和 `window.self`，看看顶层窗口和页面自己的窗口是不是同一个对象（本来应该是）。如果不是，就用 [Location 对象](https://developer.mozilla.org/en-US/docs/Web/API/Location)把顶层窗口的位置设成页面自己的位置。只需要几行代码。

然后用 Ctrl+Shift+R 跳过缓存，再次打开攻击者的网站，确认你的脚本能挡住点击劫持者。

> **Questions:**
>
> 5. 现在打开攻击者的网站，会发生什么？
> 6. 点击按钮时会发生什么？

> **Differs from SEED:** Firefox ESR 153 不允许别的网站框架里的页面移动顶层窗口，除非用户在那个框架里点击过（它的“framebusting intervention”）。所以 Firefox 本身就会挡住这个框架破坏脚本：攻击者的页面会保持原样，Firefox 的控制台（开发者工具）会说它拦截了这次导航。SEED 的 Firefox 没有这条规则。WebSeed 关掉了它，所以这个任务和在 SEED 虚拟机上一样能做：`about:config` 里的 `dom.security.framebusting_intervention.enabled` 是 `false`，每次 Firefox 启动时都会重新设置。

> **Check:** 检查在你的 Firefox 的一个隐藏标签页里打开检查自己的页面 `http://www.cjlab-attacker.com/webseed-check/frame.html`，这个页面只用框架显示 `http://www.cjlab.com/`，别的什么也没有。如果在这个页面载入后 4 秒内，标签页到了防御者的网站上，检查就通过：这说明框架里防御者的页面把顶层窗口转到了自己。做任务 3 和任务 4 时，先别加任务 5 的头部：有了它们，防御者的页面根本不会在框架里载入。
