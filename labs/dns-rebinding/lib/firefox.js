user_pref("browser.startup.homepage", "http://www.seediot32.com/");
// WebSeed: SEED's Step 1 (Configure the User VM): Firefox keeps the address of a name for 10 s, not 60.
// Set at every start of Firefox, so it is done for you. (Step 0, DNS over HTTPS off, is WebSeed's default.)
user_pref("network.dnsCacheExpiration", 10);
// WebSeed: Check 03 trusts what this Firefox sends for its victim's tab. These are Firefox's defaults,
// set again at every start: no fixed address for every name, no unsigned add-ons, and no privileged
// code from the Browser Console.
user_pref("network.dns.forceResolve", "");
user_pref("xpinstall.signatures.required", true);
user_pref("devtools.chrome.enabled", false);
