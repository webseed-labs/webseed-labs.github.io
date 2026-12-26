CSRF is not hard to defend against. The older way is a *secret token*. A site puts a secret in its own pages, and tells same-site requests from cross-site ones by whether they bring it back. The newer way is the browser's *SameSite cookie*, the subject of Task 5. This task tries the first: Elgg's own countermeasure, which SEED turned off to make your attacks work.

A request that lacks the token counts as cross-site, and does not get the privileges of a same-site request. Attackers cannot get the token, so their requests are easy to spot. Elgg adds two parameters to its requests, `__elgg_ts` and `__elgg_token`: to the message body of a POST request, and to the URL of a GET request. The server checks them before it handles a request.

**The token in Elgg's pages.** Every Elgg form that does something holds the timestamp and the token in two hidden fields, which go into the request when the form is submitted:

```html
<input type = "hidden" name = "__elgg_ts" value = "" />
<input type = "hidden" name = "__elgg_token" value = "" />
```

Elgg also puts them in JavaScript variables, for the scripts on the same page:

```javascript
elgg.security.token.__elgg_ts;
elgg.security.token.__elgg_token;
```

The module `vendor/elgg/elgg/views/default/input/securitytoken.php` adds them to each page:

```php
$ts = time();
$token = elgg()->csrf->generateActionToken($ts);

echo elgg_view('input/hidden', ['name' => '__elgg_token', 'value' => $token]);
echo elgg_view('input/hidden', ['name' => '__elgg_ts', 'value' => $ts]);
```

**Making the token.** The token is a hash value (md5 message digest) of the site's secret value (from the database), the timestamp, the user's session ID and a random session string. Elgg makes it in `vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php`:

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

**Checking the token.** Each user action calls the `validate` function in `Csrf.php`, which checks the token and timestamp. If they are missing or wrong, Elgg refuses the action and redirects the user. SEED added a `return` at the start of this function, which turns the check off:

```php
public function validate(Request $request) {
   return; // Added for SEED Labs (disabling the CSRF countermeasure)

   $token = $request->getParam('__elgg_token');
   $ts = $request->getParam('__elgg_ts');
   ... (code omitted) ...
}
```

### Task: turn on the countermeasure

> **Note:** When the edit-profile attack fails, Elgg sends the browser back to the page the request came from. On SEED's VM that is the attacker's page, which sends the forged POST request again, fails again, and so on: an endless loop that slows your computer down. So once you have seen the attack fail, close the tab. Firefox ESR 153 tells Elgg only the site's address (`http://www.attacker32.com/`), not the page, so here the failed attempt opens the attacker's home page instead, and there is no loop. Close the tab anyway if one starts.

1. Remove the `return` statement from `Csrf.php`, in the `/var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security` folder. The editor `nano` is installed:

   ```
   $ sudo nano /var/www/elgg/vendor/elgg/elgg/engine/classes/Elgg/Security/Csrf.php
   ```

   PHP uses the changed file within two seconds; you do not need to restart anything.

2. Repeat your attacks from Tasks 2 and 3. Do they still work?
3. With the Network tool (Task 1), find the secret tokens in the requests that Elgg's own pages send.

> **Questions:** Why can the attacker not put the secret tokens in a forged request? Elgg's pages hold them: what stops the attacker from reading them there? Compare your answer with [Defences](#concepts-defences).

> **Differs from SEED:** SEED's Elgg runs in a container, which you get into to edit the file. Here there is no container, and you edit the file on this machine with `sudo`, as above.

> **Check:** the Check logs in to Elgg as Alice with `curl` and saves her Edit Profile form three times, each time with a new display name: first with the secret token and timestamp from her own edit page, then with a made-up secret token, then without either. It passes when Elgg takes the first and turns down the other two. It puts her display name back afterwards.
