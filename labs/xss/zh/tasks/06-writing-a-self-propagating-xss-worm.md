真正的蠕虫自己传播。有人查看被感染的个人资料时，蠕虫修改这个人的个人资料，还把自己复制进去。于是谁再查看那份资料，谁也被感染。查看被感染资料的人越多，它传得越快。Samy 蠕虫就是这样。它在 2005 年 10 月 4 日发布，20 小时内波及超过一百万用户，是史上传播最快的病毒之一。

编写这样一个*自我传播的跨站脚本蠕虫*。它把 Samy 加为查看者的好友，修改查看者的个人资料，并在那里放一份自己的副本，于是受害者也成了攻击者。

要把自己复制进受害者的个人资料，蠕虫得拿到自己的代码。常见的做法有两种。

**链接方式**：如果个人资料用 `<script>` 标签的 `src` 属性加载蠕虫（任务 1），蠕虫就好写得多。它只要把这个标签复制进受害者的个人资料，那份资料就会加载同一个蠕虫：

```html
<script type="text/javascript" src="http://www.example.com/xss_worm.js">
</script>
```

> **Note:** 没有 `www.example.com`：要放你自己的文件，就像任务 1 那样用 `/var/www/csp`。

**DOM 方式**：如果整个蠕虫都在个人资料里，它可以用 DOM API 从网页上取得自己的副本。下面的代码取得自己的副本，并在警告窗口里显示：

```html
<script id="worm">
   var headerTag = "<script id=\"worm\" type=\"text/javascript\">"; // ①
   var jsCode = document.getElementById("worm").innerHTML;          // ②
   var tailTag = "</" + "script>";                                  // ③

   var wormCode = encodeURIComponent(headerTag + jsCode + tailTag); // ④

   alert(jsCode);
</script>
```

`innerHTML`（第 ② 行）只给出元素里面的代码，不含外面的 `script` 标签。加上开始标签 `<script id="worm">`（第 ① 行）和结束标签 `</script>`（第 ③ 行），就得到一份完全相同的副本。

`Content-Type` 为 `application/x-www-form-urlencoded` 的 HTTP POST 请求（如任务 5 的代码），发送的数据必须做 URL 编码。URL 编码把每个非字母数字的字符换成 `%HH`：一个百分号加两个十六进制数字，表示它的 ASCII 码。第 ④ 行的 `encodeURIComponent()` 对字符串做 URL 编码。

两种方式都可以试，但这个任务要求用 DOM 方式：它更有挑战，也不依赖外部 JavaScript 代码。

> **Questions:** 第 ③ 行为什么用两个字符串拼出结束标签？如果它把 `</script>` 写成一个字符串，会出什么问题？

### Elgg 的防御措施

这部分只供了解，不用做什么。Elgg 内置了两种防御 XSS 的措施，SEED 把它们关掉了，好让攻击能成功。

第一种是定制的安全插件 HTMLawed，它验证用户输入，并去掉其中的标签。SEED 注释掉了 `vendor/elgg/elgg/engine/lib/` 下 `input.php` 里 `filter_tags()` 函数中对它的调用：

```php
function filter_tags($var) {
   // return elgg_trigger_plugin_hook('validate', 'input', null, $var);
   return $var;
}
```

第二种是 PHP 的内置方法 `htmlspecialchars()`，它对用户输入里的特殊字符编码，比如把 `<` 编码成 `&lt;`，把 `>` 编码成 `&gt;`。Elgg 在 `vendor/elgg/elgg/views/default/output/` 文件夹的 `dropdown.php`、`text.php` 和 `url.php` 里调用它；SEED 把这些调用注释掉了。

> **Note:** Elgg 在 `/var/www/elgg`，所以这些文件在 `/var/www/elgg/vendor/elgg/elgg/` 下；想试试这些防御措施，就用 `sudo` 编辑它们。

> **Check:** 这个检查要运行两次，因为它的访问可能要一分钟：第一次在后台启动访问并告诉你，大约一分钟后的下一次报告访问的结果。
>
> 访问先清空 Alice 和 Boby 的个人资料（清空每个字段，显示名改回 SEED 的，他们的个人资料页上不留小组件或留言板帖子）。接着把网站名改回 SEED 数据库里的名字，把 Samy 从 Boby 的好友里删掉。然后在你 Firefox 的隐藏标签页里以 Alice 登录，打开 Samy 的个人资料。她的个人资料一变，访问就再清掉她这次在个人资料页上留下的其他东西（小组件、留言板帖子、她创建的其他内容）。这样，那里的代码只在她的个人资料字段里。然后以 Boby 登录，打开 Alice 的个人资料（不是 Samy 的）。
>
> 通过的条件：之后 Boby 有了 Samy 这个好友，是他这次访问加的；他的个人资料里有她资料的副本（她填过的每个字段，他的同一字段完全相同）。这样，蠕虫也会从他那里传播。访问结束前不要使用 Elgg。检查分不清链接方式和 DOM 方式：这个任务要求的仍是 DOM 方式。
