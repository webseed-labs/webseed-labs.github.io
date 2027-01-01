To forge a request, you need to know what the real one looks like: its URL, its method and its parameters. Firefox's Developer Tools show each request a page sends, and help you debug the JavaScript you write in Task 3.

### Guideline: using the Web Developer Tools to inspect HTTP headers

Open the Network tool in the Browser tab (the first time takes some seconds):

```
Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Network
```

1. With the Network tool open, log in to Elgg. The tool lists every request, 20 or more for a page: click **HTML** and **XHR**, above the list, to leave out images, styles and scripts. The POST request that logged you in, `/action/login`, is listed as `login`.
2. Click that request. Its details open in the right pane. The **Headers** tab shows the URL, the method, the cookie, and the request and response headers. The **Request** tab shows the parameters it sent, among them `username` and `password`.
3. Capture a GET request the same way: click a link in Elgg, and look at the request it sends. The bin icon empties the list.

To make the tool's small text bigger, click anywhere in it, then press `Ctrl` and `+`.

> **Questions:** Which parameters do your GET and POST requests carry? Where in each request are they?

### Guideline: JavaScript debugging

The **Console** tab of the same tools shows the errors in your JavaScript, and where they are. Select **Errors** in the filter buttons at the top, and **Warnings** too if you want warnings. Each error message names the line that caused it, on its right: click the line number to go to that place in the code.

> **Note:** Use Firefox's menu to open the tools: keyboard shortcuts such as `Ctrl+Shift+K` may be taken by your own browser before they reach Firefox in the Browser tab.

> **Differs from SEED:** SEED shows the tools in pictures. This text describes them, with the names Firefox ESR 153 uses: its Network tool calls the parameters tab **Request**, and the console's filters are buttons. SEED's handout names the "HTTP Header Live" add-on in Tasks 2 and 3. Here the machine has no Internet, so no add-on can be installed, and those tasks name the Network tool instead.
