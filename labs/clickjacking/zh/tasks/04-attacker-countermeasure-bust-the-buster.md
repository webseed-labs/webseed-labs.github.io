框架破坏脚本运行在受害者的浏览器里，在攻击者页面创建的框架之内，所以攻击者的页面可以绕过它。这里最简单的办法之一是 iframe 的 `sandbox` 属性。

1. 阅读 [MDN 关于 iframe 的页面](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe)上对 `sandbox` 属性的说明。
2. 给 `attacker.html` 里的 iframe 加上 `sandbox` 属性。
3. 再次打开攻击者的网站，点它的按钮。

> **Questions:**
>
> 7. `sandbox` 属性有什么作用？为什么它能让框架破坏脚本失效？
> 8. 加上 `sandbox` 属性后，打开攻击者的网站会发生什么？
> 9. 点击攻击者网站上的按钮时会发生什么？

> **Check:** 检查依次运行任务 3 和任务 2 的检查，两个都通过才算通过：防御者的框架破坏脚本仍能把顶层窗口从检查自己的普通框架里转走，你的攻击者页面却照样有效。所以在 `index.html` 里保留任务 3 的框架破坏脚本：攻击必须打败它，而不是去掉它。
