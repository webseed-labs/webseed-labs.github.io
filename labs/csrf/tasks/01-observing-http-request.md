In Cross-Site Request Forgery attacks, we need to forge HTTP requests. Therefore, we need to know what a legitimate HTTP request looks like and what parameters it uses. We can use Firefox's built-in "Developer Tools" for this purpose. The goal of this task is to get familiar with this tool. Instructions on how to use it are in the guidelines below.

Please use this tool to capture an HTTP GET request and an HTTP POST request in Elgg. In your report, please identify the parameters used in these requests, if any.

### Guideline: using the Web Developer Tools to inspect HTTP headers

We can use the Web Developer Tools to inspect HTTP headers. Here we cover some of the important features of the tool. The Network tool can be opened this way, in the Browser tab:

```
Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Network
```

We use the user login page in Elgg as an example. Open the Network tool, then log in to Elgg: the tool shows the HTTP POST request that was used for login (`/action/login`).

To further see the details of the request, we can click on a particular HTTP request, and the tool shows the information in two panes. The details of the selected request are visible in the right pane. The **Headers** tab shows the details of the login request (including the URL, the request method and the cookie). One can observe both request and response headers in the right pane. To check the parameters involved in an HTTP request, we can use the **Request** tab, which shows the parameters sent in the login request to Elgg, including `username` and `password`. The tool can be used to inspect HTTP GET requests in a similar manner to HTTP POST requests.

**Font size.** The default font size of the Web Developer Tools window is quite small. It can be increased by clicking anywhere in the Network tool, and then using `Ctrl` and `+`.

### Guideline: JavaScript debugging

We may also need to debug our JavaScript code. Firefox's Developer Tools can also help debug JavaScript code. It can point us to the precise places where errors occur. To open the console:

```
Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Console
```

In the console, make sure that **Errors** is selected in the filter buttons at the top. If you are also interested in warning messages, select **Warnings** too.

If there are any errors in the code, a message is displayed in the console. The line that caused the error appears on the right side of the error message in the console. Click on the line number and you will be taken to the exact place that has the error.

> **Note:** Use Firefox's menu to open the tools: keyboard shortcuts such as `Ctrl+Shift+K` may be taken by your own browser before they reach Firefox in the Browser tab.

> **Differs from SEED:** SEED shows the tools in pictures; the text above describes them, with the names Firefox ESR 153 uses (its Network tool calls the parameters tab **Request**, and the console's filters are buttons). SEED's handout names the "HTTP Header Live" add-on in Tasks 2 and 3; here the machine has no Internet, so no add-on can be installed, and those tasks name the Network tool instead.
