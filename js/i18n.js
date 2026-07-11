// ==========================================================================
// AURELIA — shared language switching + nav/reveal wiring
// Depends on I18N from data.js being loaded first.
// ==========================================================================

let currentLang = "en";

function i18nGet(path, t){
  return path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), t);
}

function applyLanguage(lang){
  if(!I18N[lang]) lang = "en";
  currentLang = lang;
  // Remember the choice so it survives navigation to other pages.
  // (try/catch: storage can be unavailable under file:// in some setups —
  // the ?lang= URL param added by transitions.js covers that case.)
  try{ localStorage.setItem("aurelia-lang", lang); } catch(err){}
  const t = I18N[lang];
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const val = i18nGet(el.dataset.i18n, t);
    if(val !== undefined) el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const val = i18nGet(el.dataset.i18nPlaceholder, t);
    if(val !== undefined) el.placeholder = val;
  });

  document.querySelectorAll(".lang-switch button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });

  // Page-specific dynamic re-render hook (product grids, galleries, order summary…)
  if(typeof onLanguageChange === "function") onLanguageChange(t, lang);
}

document.addEventListener("DOMContentLoaded", () => {
  const switchEl = document.getElementById("langSwitch");
  if(switchEl){
    switchEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lang]");
      if(!btn) return;
      applyLanguage(btn.dataset.lang);
    });
  }

  // Nav scroll shrink + burger menu (shared across all pages)
  const navEl = document.getElementById("nav");
  if(navEl){
    window.addEventListener("scroll", () => {
      navEl.classList.toggle("scrolled", window.scrollY > 30);
    }, { passive:true });

    const burgerBtn = navEl.querySelector(".burger");
    if(burgerBtn){
      burgerBtn.addEventListener("click", () => {
        const isOpen = navEl.classList.toggle("menu-open");
        burgerBtn.classList.toggle("is-open", isOpen);
      });
      navEl.querySelectorAll(".nav-links a, .nav-cta").forEach(a => {
        a.addEventListener("click", () => {
          navEl.classList.remove("menu-open");
          burgerBtn.classList.remove("is-open");
        });
      });
    }
  }

  // Page fade-in on load
  document.body.classList.add("page-ready");

  // Restore the visitor's language: URL param (set on every internal
  // navigation) wins, then the stored preference, then English.
  let savedLang = null;
  try{ savedLang = localStorage.getItem("aurelia-lang"); } catch(err){}
  const urlLang = new URLSearchParams(location.search).get("lang");
  applyLanguage(urlLang || savedLang || "en");
});
