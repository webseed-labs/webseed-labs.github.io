The objective of this task is to embed a JavaScript program in your Elgg profile, such that when another user views your profile, the JavaScript program will be executed and an alert window will be displayed. JavaScript's `alert()` function displays an alert window. If you embed such a program in your profile (for example in the brief description field), then any user who views your profile will see the alert window.

In this case, the JavaScript code is short enough to be typed into the short description field. If you want to run a long JavaScript, but you are limited by the number of characters you can type in the form, you can store the JavaScript program in a standalone file, save it with the `.js` extension, and then refer to it using the `src` attribute in the `<script>` tag. See the following example:

```html
<script type="text/javascript"
        src="http://www.example.com/myscripts.js">
</script>
```

In the above example, the page will fetch the JavaScript program from `http://www.example.com`, which can be any web server.

> **Note:** Your profile is Samy's: log in as `samy` (password `seedsamy`). The machine has no Internet, so there is no `www.example.com`. To serve a file of your own, put it in `/var/www/csp` with `sudo`: `http://www.example60.com/` and `http://www.example70.com/` serve that folder (they are the CSP sites of Task 7).

> **Differs from SEED:** SEED's handout shows the JavaScript program for this task; WebSeed leaves the code out.

> **Check:** the Check logs in as Alice in a hidden tab of your Firefox and opens Samy's profile. It passes when an alert window opens in that tab.
