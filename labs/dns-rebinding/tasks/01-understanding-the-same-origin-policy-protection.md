The attack on the IoT device comes in steps. This first one shows the same-origin policy protection that browsers implement ([The same-origin policy and host names](#concepts-the-same-origin-policy-and-host-names)). Three pages take part:

```
URL 1:  http://www.seedIoT32.com
URL 2:  http://www.seedIoT32.com/change
URL 3:  http://www.attacker32.com/change
```

URL 1 shows the thermostat's current temperature setting, which it fetches from the IoT server once every second. URL 2 and URL 3 are identical pages: a button, under "Click the button to set the temperature to 99 ℃". One comes from the IoT server, and the other from the attacker's server. Each button sends the IoT server a request to raise the thermostat's temperature to `99` Celsius.

1. In Firefox, open the three URLs, each in its own tab. Keep URL 1 at hand, to watch the temperature.
2. Click the button on URL 2, then the one on URL 3.
3. To find out why one of them fails, open Firefox's Web Console in its tab, and click its button again. The console shows error messages, if any:

   ```
   Web Developer -> Web Console
   ```

> **Questions:** Which page can set the thermostat's temperature? What does the Web Console show for the other one? Why does the same-origin policy make that page fail?

> **Note:** The Browser tab shows Firefox's windows maximised to the pane, so three windows cannot be seen side by side: use three tabs, and switch between them. In Firefox ESR 153, the Web Console is under ☰ → More tools → Web Developer Tools (the Console panel). Use the menu: keyboard shortcuts such as `Ctrl+Shift+K` may be taken by your own browser before they reach Firefox in the Browser tab.

> **Differs from SEED:** SEED suggests three Firefox windows side by side; here the three pages are in three tabs. SEED's menu path, Web Developer → Web Console, is from an older Firefox.
