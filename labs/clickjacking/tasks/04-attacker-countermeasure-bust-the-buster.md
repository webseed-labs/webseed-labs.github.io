**Disable the frame-busting script.** Now let's explore how an attacker can create a workaround for front-end clickjacking defenses like frame busting. There are multiple workarounds, but one of the simplest in the current scenario is to add the `sandbox` attribute to the malicious iframe. Read more about the `sandbox` attribute on [this page](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe) about iframes, then add the `sandbox` attribute to the iframe in `attacker.html` and answer the following questions.

**Questions:**

7. What does the `sandbox` attribute do? Why does this prevent the frame buster from working?
8. What happens when you navigate to the attacker's site after updating the iframe to use the `sandbox` attribute?
9. What happens when you click the button on the attacker's site?

> **Differs from SEED:** **Check** runs Task 3's Check and Task 2's Check, and passes when both pass: the defender's frame buster still takes the top window from the Checks' own plain frame, and yet your attacker's page still works. So keep the frame buster of Task 3 in `index.html`: the attack must defeat it, not do without it.
