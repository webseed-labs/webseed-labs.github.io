user_pref("browser.startup.homepage", "http://www.cjlab.com/");
// WebSeed: Firefox ESR 153 does not let a page in a frame of another site move the top window
// unless the user has clicked in that frame (its framebusting intervention), so the frame buster
// of Task 3 would never run; SEED's Firefox let it. Turned off, as Task 3's box says.
user_pref("dom.security.framebusting_intervention.enabled", false);
// WebSeed: a zoom applies to its tab only, so the Checks' tabs open each site at 100% whatever
// zoom the student gives the sites (Firefox keeps a zoom per site, for every tab, by default).
user_pref("browser.zoom.siteSpecific", false);
// WebSeed: no site isolation (Fission): the pages of every site share Firefox's content processes,
// so a click that a Check makes (over WebDriver BiDi) goes into a frame of another site as the
// student's own click does. With it on, Firefox ESR 153 gives such a click to the frame's element
// in the page around it instead. It also saves memory.
user_pref("fission.autostart", false);
