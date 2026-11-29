/**
 * Returning children skip the landing page (D-051). This tiny script is inlined at the top of the landing page's
 * <head> so it runs before anything paints: if this device already finished onboarding (bz.v1 profile.step "done",
 * src/services/storage.ts), it replaces "/" with the ocean map at "/map". Only the step is read; nothing is sent.
 *
 * It stays on the landing page when:
 *  - the URL has ?landing (the grown-ups' way back: "/?landing"),
 *  - the visitor came from another BrainZippy page (same-origin referrer: the logo, "Home" links, the app),
 *  - storage is unavailable or empty (crawlers, first visits, private modes).
 * While the redirect is under way the page is hidden (html.bz-go, site.css), with a timer that shows it again
 * if navigation somehow doesn't happen.
 *
 * The CSP allows inline scripts only by hash: public/_headers lists sha256 of BOOT_JS exactly as written here,
 * and tests/unit/site.test.ts fails if the two drift. Edit this string → update the hash the test prints.
 */
export const BOOT_JS =
  '(function(){try{var d=document.documentElement,r=document.referrer;if(/[?&]landing(=|&|$)/.test(location.search)||(r&&r.indexOf(location.origin+"/")===0))return;var s=JSON.parse(localStorage.getItem("bz.v1")||"null");if(s&&s.profile&&s.profile.step==="done"){d.className+=" bz-go";setTimeout(function(){d.className=d.className.replace(" bz-go","")},3000);location.replace("/map")}}catch(e){}})()';
