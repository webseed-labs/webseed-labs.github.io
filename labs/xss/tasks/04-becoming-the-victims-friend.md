Tasks 4 to 6 rebuild the Samy worm, which spread across MySpace in 2005. Here, the script in Samy's profile forges an HTTP request from the viewer's own browser, with no help from the attacker ([What an injected script can do](#concepts-what-an-injected-script-can-do)). The request adds Samy, user name `samy`, as the viewer's friend. This script does not spread itself; Task 6 makes it self-propagating.

1. Find out what Elgg receives when a user adds a friend. Open the Network tool of Firefox's Developer Tools (see the Preparation task), add a friend, and read the request: its URL and all its parameters.
2. Write a script that sends the same request from the viewer's browser. This skeleton gets you started:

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

3. Put your script in the "About Me" field of Samy's profile. The field has two editing modes: Editor mode, the default, adds HTML code to what you type, and Text mode does not. So switch to Text mode first: click "Edit HTML", at the top right of the field.

> **Questions:**
>
> - **Question 1:** What are Lines ① and ② for, and why are they needed?
> - **Question 2:** If Elgg offered only Editor mode for the "About Me" field, with no Text mode, could you still launch a successful attack?

> **Check:** the Check removes Samy from Alice's friends, then logs in as Alice in a hidden tab of your Firefox and opens Samy's profile. It passes when Samy is Alice's friend afterwards, added from that visit. Do not use Elgg while it runs: if anyone else uses it meanwhile, the Check cannot tell what its visit did, and fails.
