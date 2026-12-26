The later tasks forge HTTP requests like the ones Elgg's pages send, so first you need to see those requests. Firefox's Developer Tools show them, and point to the errors in your JavaScript.

### Guideline: inspecting HTTP headers

1. In the Browser tab, open the Network tool:

   ```
   Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Network
   ```

2. Log in to Elgg, as `samy` for example. The tool shows the HTTP POST request that logs you in (`/action/login`).
3. Click that request. Its details show in the right pane. The **Headers** tab shows the request and response headers, with the URL, the request method and the cookie. The **Request** tab shows the parameters sent, including `username` and `password`.

GET requests show the same way as POST requests.

**Font size.** The tool's text is small. To enlarge it, click anywhere in the Network tool, then press `Ctrl` and `+`.

### Guideline: JavaScript debugging

The console shows where your JavaScript fails.

1. Open the console:

   ```
   Click Firefox's top right menu (☰) --> More tools --> Web Developer Tools --> Console
   ```

2. Make sure **Errors** is selected in the filter buttons at the top. Select **Warnings** too if you want warning messages.

An error in your code shows as a message in the console, with the line that caused it on the message's right. Click the line number to go to that place in the code.

> **Note:** Use Firefox's menu to open the tools: keyboard shortcuts such as `Ctrl+Shift+K` may be taken by your own browser before they reach Firefox in the Browser tab.

> **Differs from SEED:** SEED's VM has the "HTTP Header Live" add-on; here the machine has no Internet, so no add-on can be installed, and you use the Network tool as above. SEED shows the tools in pictures; the text above describes them, with the names Firefox ESR 153 uses (its Network tool calls the parameters tab **Request**, and the console's filters are buttons).
