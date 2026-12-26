防御 CSRF 并不难。较老的方法是*秘密令牌*。网站在自己的网页里放一个秘密，再看请求有没有把它带回来，以此区分同站请求和跨站请求。较新的方法是浏览器的 *SameSite Cookie*，这是任务 5 的主题。这个任务试的是第一种：Elgg 自己的防御措施。SEED 为了让你的攻击能成功，把它关掉了。

不带令牌的请求算作跨站请求，得不到同站请求的权限。攻击者拿不到令牌，所以他们的请求很容易认出来。Elgg 给它的请求加上两个参数，`__elgg_ts` 和 `__elgg_token`：POST 请求加在消息体里，GET 请求加在 URL 里。服务器在处理请求之前先检查它们。

**Elgg 网页里的令牌。** Elgg 每个执行操作的表单，都在两个隐藏字段里放着时间戳和令牌。提交表单时，它们会随请求发出：

```html
<input type = "hidden" name = "__elgg_ts" value = "" />
<input type = "hidden" name = "__elgg_token" value = "" />
```

Elgg 还把它们放进 JavaScript 变量，供同一网页上的脚本使用：

```javascript
elgg.security.token.__elgg_ts;
elgg.security.token.__elgg_token;
```

模块 `vendor/elgg/elgg/views/default/input/securitytoken.php` 把它们加到每个网页上：

```php
$ts = time();
$token = elgg()->csrf->generateActionToken($ts);

echo elgg_view('input/hidden', ['name' => '__elgg_token', 'value' => $token]);
echo elgg_view('input/hidden', ['name' => '__elgg_ts', 'value' => $ts]);
```

**生成令牌。** 令牌是一个哈希值（md5 消息摘要），由这几项算出：网站的秘密值（来自数据库）、时间戳、用户的会话 ID 和一个随机会话字符串。Elgg 在 `vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php` 里生成它：

```php
/**
 * Generate a token from a session token (specifying the user),
 * the timestamp, and the site key.
 */
public function generateActionToken($timestamp, $session_token = '') {
  if (!$session_token) {
          $session_token = $this->session->get('__elgg_session');
          if (!$session_token) {
                  return false;
          }
  }

  return $this->hmac
          ->getHmac([(int) $timestamp, $session_token], 'md5')
          ->getToken();
}
```

**检查令牌。** 每个用户操作都会调用 `Csrf.php` 里的 `validate` 函数，由它检查令牌和时间戳。如果它们缺失或不对，Elgg 就拒绝这个操作，并把用户重定向。SEED 在这个函数开头加了一个 `return`，把检查关掉了：

```php
public function validate(Request $request) {
   return; // Added for SEED Labs (disabling the CSRF countermeasure)

   $token = $request->getParam('__elgg_token');
   $ts = $request->getParam('__elgg_ts');
   ... (code omitted) ...
}
```

### 任务：打开防御措施

> **Note:** 修改资料的攻击失败时，Elgg 会把浏览器送回请求来自的网页。在 SEED 的虚拟机上，那就是攻击者的网页。它又发出伪造的 POST 请求，再次失败，如此反复。这个无尽的循环会拖慢你的电脑。所以一看到攻击失败，就关掉这个标签页。Firefox ESR 153 只把网站的地址（`http://www.attacker32.com/`）告诉 Elgg，不告诉具体网页。所以在这里，失败的尝试会打开攻击者网站的主页，不会形成循环。万一出现循环，照样关掉标签页。

1. 删掉 `/var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security` 文件夹里 `Csrf.php` 中的 `return` 语句。编辑器 `nano` 已经装好：

   ```
   $ sudo nano /var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php
   ```

   PHP 会在两秒内用上改过的文件；不需要重启任何东西。

2. 重做任务 2 和任务 3 的攻击。它们还能成功吗？
3. 用网络工具（任务 1），在 Elgg 自己的网页发出的请求里找到秘密令牌。

> **Questions:** 攻击者为什么不能把秘密令牌放进伪造的请求？Elgg 的网页里就有令牌：是什么阻止攻击者从那里读到它们？把你的答案和[防御](#concepts-defences)对照一下。

> **Differs from SEED:** SEED 的 Elgg 运行在容器里，你要进入容器编辑这个文件。这里没有容器，你像上面那样在这台机器上用 `sudo` 编辑文件。

> **Check:** 检查用 `curl` 以 Alice 身份登录 Elgg，把她的编辑资料表单保存三次，每次换一个新的显示名。第一次带着她自己编辑页面上的秘密令牌和时间戳，第二次带一个编造的秘密令牌，第三次两者都不带。如果 Elgg 接受第一次、拒绝另外两次，就通过。之后它会把她的显示名改回原样。
