// ==========================================================================
// AURELIA — full-page transition overlay
// Reveals (slide + rotate away) shortly after each page loads, and covers
// the screen again (slide + rotate back) before any internal navigation.
// ==========================================================================

const PTO_DURATION = 750;

function ptoEl(){ return document.getElementById("pageTransitionOverlay"); }

// Carry the current language along to the next page as a ?lang= param, so
// the choice survives navigation even where localStorage is unavailable.
function withLangParam(url){
  try{
    const u = new URL(url, location.href);
    if(typeof currentLang === "string" && currentLang) u.searchParams.set("lang", currentLang);
    return u.href;
  } catch(err){ return url; }
}

// Programmatic navigation helper — used by goToCheckout(), quick-size chips, etc.
function navigateWithTransition(url){
  url = withLangParam(url);
  const overlay = ptoEl();
  if(!overlay){ location.href = url; return; }
  overlay.classList.remove("pto-hidden");
  overlay.classList.add("pto-covering");
  window.setTimeout(() => { location.href = url; }, PTO_DURATION);
}

document.addEventListener("DOMContentLoaded", () => {
  const overlay = ptoEl();
  if(!overlay) return;

  // Reveal the page: let the covering panel sit for a beat, then slide it
  // away with a slight rotation.
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      overlay.classList.remove("pto-covering");
      overlay.classList.add("pto-hidden");
    }, 140);
  });

  // Intercept internal <a> clicks site-wide so navigation plays the
  // cover-the-screen animation first.
  document.addEventListener("click", (e) => {
    if(e.defaultPrevented) return;
    if(e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const a = e.target.closest("a[href]");
    if(!a) return;
    if(a.target === "_blank" || a.hasAttribute("download")) return;

    const href = a.getAttribute("href");
    if(!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;

    let url;
    try{ url = new URL(href, location.href); } catch(err){ return; }
    if(url.origin !== location.origin) return;

    // Same-page anchor jump (e.g. "#collection" on index.html) — let the
    // browser's native smooth scroll handle it, no transition needed.
    if(url.pathname === location.pathname && url.hash) return;

    e.preventDefault();
    navigateWithTransition(url.href);
  });
});
