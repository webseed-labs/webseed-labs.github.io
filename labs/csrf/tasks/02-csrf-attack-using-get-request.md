Alice will not add Samy to her Elgg friends. So Samy, played by you, sends her a link to his site, `www.attacker32.com`, by email or in an Elgg post. When Alice opens it while logged in to Elgg, his page makes her browser send Elgg the request that adds Samy as her friend.

1. Find out what a real Add-Friend request looks like: with the Network tool open (Task 1), log in to Elgg as Samy, open another member's profile and click **Add friend**. It is a GET request. Its `friend` parameter is that member's user id, a number. It also carries two odd-looking parameters, `__elgg_ts` and `__elgg_token`, for Elgg's countermeasure against CSRF, which refuses a request without their correct values. SEED has turned the countermeasure off, so your forged request can leave them out.
2. Build the page in `addfriend.html` in `~/lab/attacker`. It must work as soon as Alice opens it, without a click, and it may not use JavaScript. Hint: an `img` tag makes the browser send a GET request by itself.
3. Try it as Alice: log in to Elgg as `alice`, then open the page, which the attacker's site serves as:

   ```
   http://www.attacker32.com/addfriend.html
   ```

   The page shows only its heading. To see whether the attack worked, open Samy's profile in Elgg as Alice: a friend's has a **Remove friend** button.

> **Questions:** Alice never asks for Samy as a friend. What in the forged request makes Elgg treat it as hers? See [Cross-site request forgery](#concepts-cross-site-request-forgery).

> **Note:** A recent Firefox holds back cookies from some cross-site requests, so a GET request forged with an image tag fails. SEED then suggests JavaScript, as in Task 3, or lifting the restriction, in the `Privacy & Security` page (`about:preferences#privacy`). WebSeed has already lifted it: this Firefox (ESR 153) accepts all cookies, so the image tag works, as on SEED's SEEDUbuntu 20.04 VM. A change you make in `about:preferences#privacy` lasts only until Firefox restarts.

> **Check:** the Check removes any friendship between Alice and Samy (either way), then logs in as Alice in a hidden tab of your Firefox and opens `http://www.attacker32.com/addfriend.html`. It passes when Samy is Alice's friend afterwards, added from that visit. Do not use Elgg while it runs: if anyone else uses it meanwhile, the Check cannot tell what its visit did, and fails.
