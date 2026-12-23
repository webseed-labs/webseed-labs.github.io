We are ready to launch the attack on the IoT device. To help students understand how the attack works, we break down the attack into several incremental steps.

In this task, we will do some experiment to understand the same-origin policy protection implemented on browsers. On the user VM, we will browse the following three URLs. It is better to show these three pages on three different Firefox windows (instead of on three different tabs), so they are all visible.

```
URL 1:  http://www.seedIoT32.com
URL 2:  http://www.seedIoT32.com/change
URL 3:  http://www.attacker32.com/change
```

The first page lets us see the current temperature setting of the thermostat; it fetches the temperature value from the IoT server once every second. We should keep this page always visible, so we can see the temperature setting on the thermostat. The second and third pages are identical (a button, under "Click the button to set the temperature to 99 ℃"), except that one comes from the IoT server, and the other comes from the attacker's server. When we click the button on both pages, a request will be sent out to the IoT server to set its temperature. We are supposed to raise the thermostat's temperature to `99` Celsius.

Click the button on the second and third pages, and describe your observation. Which page can successfully set the thermostat's temperature? Please explain why. To find the reason, open Firefox's Web Console. A console window will appear, which displays error messages if any. Hint: the reason is related to the same-origin policy enforced by browsers. Please explain why this policy causes one of the pages to fail.

```
Web Developer -> Web Console
```

> **Note:** The Browser tab shows Firefox's windows maximised to the pane, so three windows cannot be seen side by side: open the three pages in three tabs, and switch between them. In Firefox ESR 153, the Web Console is under ☰ → More tools → Web Developer Tools (the Console panel). Use the menu: keyboard shortcuts such as `Ctrl+Shift+K` may be taken by your own browser before they reach Firefox in the Browser tab.

> **Differs from SEED:** SEED suggests three Firefox windows side by side; here the three pages are in three tabs. SEED's menu path, Web Developer → Web Console, is from an older Firefox.
