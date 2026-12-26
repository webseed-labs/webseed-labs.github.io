A real worm spreads itself. When someone views an infected profile, the worm changes their profile and also copies itself into it, so whoever views that profile is infected in turn. The more people view infected profiles, the faster it spreads. The Samy worm did this. Released on October 4, 2005, it reached over one million users within 20 hours, which made it one of the fastest spreading viruses of all time.

Write such a *self-propagating cross-site scripting worm*. It adds Samy as the viewer's friend, changes the viewer's profile, and puts a copy of itself there, so the victim becomes an attacker.

To copy itself into the victim's profile, the worm needs its own code. There are two common approaches.

**Link Approach:** If the profile loads the worm with the `src` attribute of the `<script>` tag (Task 1), the worm is much easier to write. It just copies the tag into the victim's profile, which then loads the same worm:

```html
<script type="text/javascript" src="http://www.example.com/xss_worm.js">
</script>
```

> **Note:** There is no `www.example.com`: for a file of your own, use `/var/www/csp`, as in Task 1.

**DOM Approach:** If the whole worm is in the profile itself, it can get a copy of itself from the page with DOM APIs. This code gets a copy of itself and shows it in an alert window:

```html
<script id="worm">
   var headerTag = "<script id=\"worm\" type=\"text/javascript\">"; // ①
   var jsCode = document.getElementById("worm").innerHTML;          // ②
   var tailTag = "</" + "script>";                                  // ③

   var wormCode = encodeURIComponent(headerTag + jsCode + tailTag); // ④

   alert(jsCode);
</script>
```

`innerHTML` (line ②) gives only the code inside the element, without the `script` tags around it. Adding the opening tag `<script id="worm">` (line ①) and the closing tag `</script>` (line ③) makes an identical copy.

Data sent in an HTTP POST request whose `Content-Type` is `application/x-www-form-urlencoded`, as in Task 5's code, must be URL-encoded. URL encoding replaces each non-alphanumeric character with `%HH`: a percent sign and two hexadecimal digits giving its ASCII code. `encodeURIComponent()`, in line ④, URL-encodes a string.

You can try both approaches, but the task requires the DOM approach: it is more challenging, and it does not rely on external JavaScript code.

> **Questions:** Why does line ③ build the closing tag from two strings? What would go wrong if it held `</script>` as one string?

### Elgg's Countermeasures

This part is for information only: there is nothing to do. Elgg has two built-in countermeasures against XSS, which SEED has turned off so that the attacks work.

The first is HTMLawed, a custom-built security plugin that validates user input and removes the tags from it. SEED commented out the call to it inside the `filter_tags()` function in `input.php`, in `vendor/elgg/elgg/engine/lib/`:

```php
function filter_tags($var) {
   // return elgg_trigger_plugin_hook('validate', 'input', null, $var);
   return $var;
}
```

The second is PHP's built-in method `htmlspecialchars()`, which encodes the special characters in user input, such as `<` to `&lt;` and `>` to `&gt;`. Elgg calls it in `dropdown.php`, `text.php` and `url.php`, in the `vendor/elgg/elgg/views/default/output/` folder; SEED commented those calls out.

> **Note:** Elgg is in `/var/www/elgg`, so these files are in `/var/www/elgg/vendor/elgg/elgg/`; edit them with `sudo` if you want to try the countermeasures.

> **Check:** the Check takes two runs, as its visits can take up to a minute: the first starts them in the background and says so, and the next one, about a minute later, reports how they went.
>
> The visits first empty Alice's and Boby's profiles (every field, their display names back to SEED's, and no widgets or message board posts on their profile pages), give the site back its name from SEED's database, and remove Samy from Boby's friends. Then, in a hidden tab of your Firefox, they log in as Alice and open Samy's profile. Once her profile has changed, they again remove anything else her visit put on her profile page (widgets, message board posts, other things she made), so the only code there is in her profile fields, and they log in as Boby and open Alice's profile (not Samy's).
>
> The Check passes when Boby then has Samy as a friend, from his visit, and his profile holds a copy of hers (each field she has filled in holds just the same in his), so it would spread from him too. Do not use Elgg until the visits are over. The Check cannot tell the Link approach from the DOM approach: the DOM approach is still the one this task asks for.
