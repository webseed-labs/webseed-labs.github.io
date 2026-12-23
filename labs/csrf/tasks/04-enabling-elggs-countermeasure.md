CSRF is not difficult to defend against. Initially, most applications put a secret token in their pages, and by checking whether the token is present in the request or not, they can tell whether a request is a same-site request or a cross-site request. This is called the *secret token* approach. More recently, most browsers have implemented a mechanism called *SameSite cookie*, which is intended to simplify the implementation of CSRF countermeasures. We will conduct experiments on both methods: this task and the next.

To defend against CSRF attacks, web applications can embed a secret token in their pages. All the requests coming from these pages must carry this token, or they will be considered as a cross-site request, and will not have the same privilege as the same-site requests. Attackers will not be able to get this secret token, so their requests are easily identified as cross-site requests.

Elgg uses this secret-token approach as its built-in countermeasure to defend against CSRF attacks. We have disabled the countermeasure to make the attack work. Elgg embeds two parameters, `__elgg_ts` and `__elgg_token`, in the request. The two parameters are added to the HTTP message body for the POST requests and to the URL string for the HTTP GET requests. The server will validate them before processing a request.

**Embedding secret token and timestamp to web pages.** Elgg adds a security token and timestamp to all the HTTP requests. The following HTML code is present in all the forms where user action is required. These are two hidden fields; when the form is submitted, these two hidden parameters are added to the request:

```html
<input type = "hidden" name = "__elgg_ts" value = "" />
<input type = "hidden" name = "__elgg_token" value = "" />
```

Elgg also assigns the values of the security token and timestamp to JavaScript variables, so they can be easily accessed by the JavaScript code on the same page.

```javascript
elgg.security.token.__elgg_ts;
elgg.security.token.__elgg_token;
```

The secret token and timestamp are added to Elgg's web pages by the `vendor/elgg/elgg/views/default/input/securitytoken.php` module. The code snippet below shows how they are dynamically added to web pages.

```php
$ts = time();
$token = elgg()->csrf->generateActionToken($ts);

echo elgg_view('input/hidden', ['name' => '__elgg_token', 'value' => $token]);
echo elgg_view('input/hidden', ['name' => '__elgg_ts', 'value' => $ts]);
```

**Secret token generation.** Elgg's security token is a hash value (md5 message digest) of the site secret value (retrieved from the database), the timestamp, the user session ID and a randomly generated session string. The code below shows the secret token generation in Elgg (in `vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php`).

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

**Secret token validation.** The Elgg web application validates the generated token and timestamp to defend against the CSRF attack. Every user action calls the `validate` function inside `Csrf.php`, and this function validates the tokens. If tokens are not present or invalid, the action will be denied and the user will be redirected. In our setup, we added a `return` at the beginning of this function, essentially disabling the validation.

```php
public function validate(Request $request) {
   return; // Added for SEED Labs (disabling the CSRF countermeasure)

   $token = $request->getParam('__elgg_token');
   $ts = $request->getParam('__elgg_ts');
   ... (code omitted) ...
}
```

### Task: turn on the countermeasure

To turn on the countermeasure, go to the `/var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security` folder and remove the `return` statement from `Csrf.php`. A simple editor called `nano` is available:

```
$ sudo nano /var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php
```

After making the change, repeat the attack again, and see whether your attack will be successful or not. Please point out the secret tokens in the captured HTTP requests. Please explain why the attacker cannot send these secret tokens in the CSRF attack; what prevents them from finding out the secret tokens from the web page?

**It should be noted (important)** that when we launch the edit-profile attack while the countermeasure is enabled, the failed attempt will cause the attacker's page to be reloaded, which will trigger the forged POST request again. This will lead to another failed attempt, so the page will be reloaded again and another forged POST request will be sent out. This endless loop will slow down your computer. Therefore, after verifying that the attack failed, kill the tab to stop the endless loop.

> **Note:** PHP uses the changed file within two seconds; you do not need to restart anything. About the endless loop: Elgg sends a refused request back to the page it came from, but Firefox ESR 153 tells Elgg only the site's address (`http://www.attacker32.com/`), not the page, so here the failed attempt opens the attacker's home page instead, and there is no loop. Close the tab anyway if one starts.

> **Differs from SEED:** SEED's Elgg runs in a container, which you get into to edit the file; here there is no container, and you edit the file on this machine with `sudo`, as above.

> **Check:** the Check logs in to Elgg as Alice with `curl` and saves her Edit Profile form three times, each time with a new display name: first with the secret token and timestamp from her own edit page, then with a made-up secret token, then without either. It passes when Elgg takes the first and turns down the other two. It puts her display name back afterwards.
