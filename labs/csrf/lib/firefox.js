user_pref("browser.startup.homepage", "http://www.seed-server.com/");
// WebSeed: Firefox's default cookie policy (5, Total Cookie Protection) sends no cookie with a
// cross-site <img> request, as SEED's README says of newer Firefox; Task 2 needs it, so accept all cookies.
user_pref("network.cookie.cookieBehavior", 0);
// WebSeed: Elgg logs in with a script, then loads its home page. The Network tool empties its list at each
// page load by default, so the login request Task 1 looks for would be gone: keep the list ("Persist Logs").
user_pref("devtools.netmonitor.persistlog", true);
