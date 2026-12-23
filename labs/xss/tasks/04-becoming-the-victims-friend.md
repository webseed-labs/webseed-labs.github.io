In this and the next task, we will perform an attack similar to what Samy did to MySpace in 2005 (that is, the Samy Worm). We will write an XSS worm that adds Samy as a friend to any other user that visits Samy's page. This worm does not self-propagate; in Task 6, we will make it self-propagating.

In this task, we need to write a malicious JavaScript program that forges HTTP requests directly from the victim's browser, without the intervention of the attacker. The objective of the attack is to add Samy as a friend to the victim. We have already created a user called Samy on the Elgg server (the user name is `samy`).

To add a friend for the victim, we should first find out how a legitimate user adds a friend in Elgg. More specifically, we need to figure out what is sent to the server when a user adds a friend. Firefox's HTTP inspection tool can help us get the information. It can display the contents of any HTTP request message sent from the browser. From the contents, we can identify all the parameters in the request. The guidelines in the Preparation task explain how to use the tool.

> **Note:** Firefox's HTTP inspection tool is the Network tool of its Developer Tools.

Once we understand what the add-friend HTTP request looks like, we can write a JavaScript program to send out the same HTTP request. We provide a skeleton JavaScript code that aids in completing the task.

```html
<script type="text/javascript">
window.onload = function () {
  var Ajax=null;

  var ts="&__elgg_ts="+elgg.security.token.__elgg_ts;          // ①
  var token="&__elgg_token="+elgg.security.token.__elgg_token; // ②

  //Construct the HTTP request to add Samy as a friend.
  var sendurl=...;  //FILL IN

  //Create and send Ajax request to add friend
  Ajax=new XMLHttpRequest();
  Ajax.open("GET", sendurl, true);
  Ajax.send();
}
</script>
```

The above code should be placed in the "About Me" field of Samy's profile page. This field provides two editing modes: Editor mode (default) and Text mode. The Editor mode adds extra HTML code to the text typed into the field, while the Text mode does not. Since we do not want any extra code added to our attacking code, the Text mode should be enabled before entering the above JavaScript code. This can be done by clicking on "Edit HTML", which can be found at the top right of the "About Me" text field.

> **Questions:** Please answer the following questions:
>
> - **Question 1:** Explain the purpose of Lines ① and ②, why are they needed?
> - **Question 2:** If the Elgg application only provides the Editor mode for the "About Me" field, that is, you cannot switch to the Text mode, can you still launch a successful attack?

> **Check:** the Check removes Samy from Alice's friends, then logs in as Alice in a hidden tab of your Firefox and opens Samy's profile. It passes when Samy is Alice's friend afterwards, added from that visit. Do not use Elgg while it runs: if anyone else uses it meanwhile, the Check cannot tell what its visit did, and fails.
