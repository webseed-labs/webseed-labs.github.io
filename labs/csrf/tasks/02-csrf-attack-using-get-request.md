In this task, we need two people in the Elgg social network: Alice and Samy. Samy wants to become a friend to Alice, but Alice refuses to add him to her Elgg friend list. Samy decides to use the CSRF attack to achieve his goal. He sends Alice a URL (via an email or a posting in Elgg); Alice, curious about it, clicks on the URL, which leads her to Samy's web site: `www.attacker32.com`. Pretend that you are Samy, and describe how you can construct the content of the web page, so that as soon as Alice visits the web page, Samy is added to the friend list of Alice (assuming Alice has an active session with Elgg).

To add a friend to the victim, we need to identify what the legitimate Add-Friend HTTP request (a GET request) looks like. We can use Firefox's Network tool to do the investigation (see Task 1). In this task, you are not allowed to write JavaScript code to launch the CSRF attack. Your job is to make the attack successful as soon as Alice visits the web page, without even making any click on the page (hint: you can use the `img` tag, which automatically triggers an HTTP GET request).

Elgg has implemented a countermeasure to defend against CSRF attacks. In Add-Friend HTTP requests, you may notice that each request includes two weird-looking parameters, `__elgg_ts` and `__elgg_token`. These parameters are used by the countermeasure, so if they do not contain correct values, the request will not be accepted by Elgg. We have disabled the countermeasure for this lab, so there is no need to include these two parameters in the forged requests.

The page for this task is `addfriend.html` in `~/lab/attacker`, which the attacker's site serves as:

```
http://www.attacker32.com/addfriend.html
```

**Important note:** If you use a cloud VM or other non-SEED VMs, the Firefox version in your VM may be quite recent, and some restrictions may be placed on cross-site cookies. In the more recent versions, using the image tag to forge an HTTP GET request will not succeed in the attack. This is because the browser blocks the cross-site cookies for this type of request. If you encounter this situation, you can choose one of the following methods to make the attack work:

- Instead of using the image tag, use another way to generate the GET request. For example, in the next task, we use JavaScript to forge a POST request. We can use the same method to forge a GET request.
- Change the Firefox setting to lift the restriction. Figuring out which restriction should be lifted is left to the students as part of the task. The restriction is set in the `Privacy & Security` page, which can be displayed by typing `about:preferences#privacy` in the URL field.

If you are using SEED's SEEDUbuntu 20.04 VM, the image tag approach still works, unless you have upgraded Firefox to a more recent version.

> **Note:** Firefox here is a recent one (Firefox ESR 153), so the note above applies, but WebSeed has already lifted the restriction: Firefox accepts all cookies, so the image tag approach works, as on SEED's VM. WebSeed sets this again each time Firefox starts, so a change you make in `about:preferences#privacy` lasts only until Firefox restarts.

> **Differs from SEED:** SEED's handout uses the "HTTP Header Live" add-on to look at the request; this text names Firefox's Network tool instead.

> **Check:** the Check removes any friendship between Alice and Samy (either way), then logs in as Alice in a hidden tab of your Firefox and opens `http://www.attacker32.com/addfriend.html`. It passes when Samy is Alice's friend afterwards, added from that visit. Do not use Elgg while it runs: if anyone else uses it meanwhile, the Check cannot tell what its visit did, and fails.
