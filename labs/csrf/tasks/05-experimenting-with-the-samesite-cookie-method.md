Most browsers have now implemented a mechanism called SameSite cookie, which is a property associated with cookies. When sending out requests, browsers will check this property, and decide whether to attach the cookie in a cross-site request. A web application can set a cookie as SameSite if it does not want the cookie to be attached to cross-site requests. For example, they can mark the session ID cookie as SameSite, so no cross-site request can use the session ID, and will therefore not be able to launch CSRF attacks.

To help you get an idea of how SameSite cookies can help defend against CSRF attacks, we have created a website called `www.example32.com`. Please visit the following URL (the host name is already mapped to `10.9.0.5` in the `/etc/hosts` file):

```
URL: http://www.example32.com/
```

Once you have visited this website once, three cookies will be set on your browser, `cookie-normal`, `cookie-lax`, and `cookie-strict`. As indicated by the name, the first cookie is just a normal one, the second and third cookies are SameSite cookies of two different types (`Lax` and `Strict` types). We have designed two sets of experiments to see which cookies will be attached when you send an HTTP request back to the server. Typically, all the cookies belonging to the server will be attached, but this is not the case if a cookie is a SameSite type.

Please follow the links for the two experiments. Link A points to a page on `example32.com`, while Link B points to a page on `attacker32.com`. Both pages are identical (except for the background colour), and they both send three different types of requests to `www.example32.com/showcookies.php`, which simply displays the cookies sent by the browser. By looking at the display results, you can tell which cookies were sent by the browser. Please do the following:

- Please describe what you see and explain why some cookies are not sent in certain scenarios.
- Based on your understanding, please describe how the SameSite cookies can help a server detect whether a request is a cross-site or same-site request.
- Please describe how you would use the SameSite cookie mechanism to help Elgg defend against CSRF attacks. You only need to describe general ideas, and there is no need to implement them.

**Bonus points.** Although it is not required, you are encouraged to modify the Elgg application, so that it can use the SameSite cookie mechanism to defend against CSRF attacks. We recommend instructors to give bonus points to the students who can do this. Check with your instructor about the bonus points.

> **Differs from SEED:** the defence site's files are in `/var/www/defense` (edit them with `sudo`), and Link B's page is `testing.html` in `~/lab/attacker`, which the attacker's site serves. Firefox here accepts all cookies (see Task 2); the SameSite attributes still work as this task describes. This task has no Check.
