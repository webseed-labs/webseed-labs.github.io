In the previous task, the user has to click the button to set the temperature to the dangerously high value. Obviously, it is unlikely that users will do that. In this task, we need to do that automatically. We have already created a web page for that purpose. It can be accessed using the following URL:

```
http://www.attacker32.com
```

Once you have loaded this page into the user VM, you should be able to see a page with a timer, which goes down from 10 to 0. Once it reaches 0, the JavaScript code on this page will send the set-temperature request to `http://www.attacker32.com`, and then reset the timer value to 10. Students need to use the DNS rebinding technique, so once the timer reaches 0, the thermostat's temperature is set to 88 Celsius.

> **Differs from SEED:** **Check** plays the user, in two runs, because the attack takes longer than one run of a Check may.
>
> - The first run sets the thermostat back to 20 Celsius, empties the local DNS server's cache (`rndc flush`), and has the user open `http://www.attacker32.com/` in a hidden tab of your Firefox (not in the tab strip), with its own cookies and no proxy. It says "The victim is visiting the attacker's page." The user stays on the page for up to a minute: do the attack while it is there.
> - The next run, once the visit has ended, says how it went. It passes when, during the visit, the attacker's page that the user opened (from the attacker's web server) got the thermostat's password and set its temperature to 88 through `www.attacker32.com`, while the address that the local DNS server gives this machine for `www.attacker32.com` changed from the attacker's web server to the IoT device. A request made some other way (with `curl`, say, or with a setting of Firefox's) does not count.
> - The run after that starts a new visit.
>
> The user's tab is a tab of your Firefox that the tab strip does not show: leave it alone while it visits. If you switch to it, or it opens another page, the visit fails at once. Your own Firefox and the user's tab share Firefox's settings: leave its DNS and proxy settings as the lab sets them.
