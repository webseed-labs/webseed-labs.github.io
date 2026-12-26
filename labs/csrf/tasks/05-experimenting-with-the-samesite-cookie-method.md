Most browsers now support SameSite cookies. SameSite is a property of a cookie, which the browser checks to decide whether to attach the cookie to a cross-site request. A web application that does not want a cookie sent with cross-site requests marks it SameSite. If it marks its session ID cookie that way, no cross-site request carries the session ID, so none can launch a CSRF attack. In this task you see how the browser treats three kinds of cookie.

1. Open the defence site, `www.example32.com`, in the Browser tab (`/etc/hosts` maps it to `10.9.0.5`):

   ```
   URL: http://www.example32.com/
   ```

   The visit sets three cookies: `cookie-normal`, a normal one, and `cookie-lax` and `cookie-strict`, SameSite cookies of the two types `Lax` and `Strict`. A request to a server usually carries all of its cookies, but a SameSite cookie may be left out.

2. Follow Link A, which opens a page on `example32.com`. The page has three ways to send a request to `www.example32.com/showcookies.php`: a link, a form that sends a GET request, and a form that sends a POST request. Try each: `showcookies.php` shows the cookies the browser sent with it.
3. Go back, follow Link B, which opens a page on `attacker32.com`, and try the same three requests. The page is the same as Link A's but for its background colour.

> **Note:** The defence site's files are in `/var/www/defense` (edit them with `sudo`), and Link B's page is `testing.html` in `~/lab/attacker`, which the attacker's site serves. Firefox here accepts all cookies (see Task 2); the SameSite attributes still work as this task describes.

> **Questions:**
>
> - Which cookies arrived with each request, and why were some left out?
> - How can SameSite cookies help a server tell whether a request is cross-site or same-site? See [Cross-site requests](#concepts-cross-site-requests).
> - How would you use SameSite cookies to help Elgg defend against CSRF? General ideas are enough: you do not need to implement them.

If you want to go further, change Elgg so that it uses SameSite cookies to defend against CSRF attacks.
