user_pref("browser.startup.homepage", "http://www.cjlab.com/");
// WebSeed: Firefox ESR 153 does not let a page in a frame of another site move the top window
// unless the user has clicked in that frame (its framebusting intervention), so the frame buster
// of Task 3 would never run; SEED's Firefox let it. Turned off, as Task 3's box says.
user_pref("dom.security.framebusting_intervention.enabled", false);
// WebSeed: a zoom applies to its tab only, so the Checks' tabs open each site at 100% whatever
// zoom the student gives the sites (Firefox keeps a zoom per site, for every tab, by default).
user_pref("browser.zoom.siteSpecific", false);
