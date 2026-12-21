user_pref("browser.startup.homepage", "http://www.seed-server.com/");
// WebSeed: Firefox's default cookie policy (5, Total Cookie Protection) sends no cookie with a
// cross-site <img> request, as SEED's README says of newer Firefox; Task 2 needs it, so accept all cookies.
user_pref("network.cookie.cookieBehavior", 0);
