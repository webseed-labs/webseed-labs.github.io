user_pref("browser.startup.homepage", "http://www.seediot32.com/");
// WebSeed: SEED's Step 1 (Configure the User VM): Firefox keeps the address of a name for 10 s, not 60.
// Set at every start of Firefox, so it is done for you. (Step 0, DNS over HTTPS off, is WebSeed's default.)
user_pref("network.dnsCacheExpiration", 10);
