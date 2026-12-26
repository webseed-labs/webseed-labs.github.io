A frame buster runs in the victim's browser, inside the frame the attacker's page creates, so the attacker's page can get around it. One of the simplest ways here is the iframe's `sandbox` attribute.

1. Read about the `sandbox` attribute on [MDN's page about iframes](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe).
2. Add the `sandbox` attribute to the iframe in `attacker.html`.
3. Open the attacker's site again, and click its button.

> **Questions:**
>
> 7. What does the `sandbox` attribute do? Why does this prevent the frame buster from working?
> 8. What happens when you navigate to the attacker's site after adding the `sandbox` attribute?
> 9. What happens when you click the button on the attacker's site?

> **Check:** the Check runs Task 3's Check and Task 2's Check, and passes when both pass: the defender's frame buster still takes the top window from the Checks' own plain frame, and yet your attacker's page still works. So keep the frame buster of Task 3 in `index.html`: the attack must defeat it, not do without it.
