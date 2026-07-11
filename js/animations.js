// ==========================================================================
// AURELIA — shared scroll/hover animation helpers
// Safe to call on every page; no-ops if relevant elements are absent.
// ==========================================================================

function initReveal(){
  const revealEls = document.querySelectorAll(".reveal");
  if(!revealEls.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting) e.target.classList.add("in"); });
  }, { threshold:0.12 });
  revealEls.forEach(el => io.observe(el));
}

// Staggers .reveal-stagger children of a container by index, via a CSS
// custom property (--d) each child's transition-delay reads from.
function initStagger(){
  document.querySelectorAll("[data-stagger]").forEach(container => {
    Array.from(container.children).forEach((child, i) => {
      child.classList.add("reveal", "reveal-up");
      child.style.setProperty("--d", `${Math.min(i, 10) * 70}ms`);
    });
  });
  initReveal();
}

// Counts a number up from 0 to its target once it scrolls into view.
// Target element text must be a plain integer (e.g. "40", "6", "2026").
function initCountUp(){
  const els = document.querySelectorAll("[data-count]");
  if(!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(!entry.isIntersecting) return;
      const el = entry.target;
      if(el.dataset.counted) return;
      el.dataset.counted = "1";
      const target = parseInt((el.textContent || "").replace(/[^\d]/g, ""), 10);
      if(isNaN(target)){ io.unobserve(el); return; }
      const duration = 1100;
      const start = performance.now();
      function tick(now){
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toString();
        if(p < 1) requestAnimationFrame(tick);
        else el.textContent = target.toString();
      }
      requestAnimationFrame(tick);
      io.unobserve(el);
    });
  }, { threshold:0.4 });
  els.forEach(el => io.observe(el));
}

// Subtle parallax drift on any [data-parallax] background layer as the
// user scrolls — moves slower than the page for a soft depth effect.
function initParallax(){
  const layers = document.querySelectorAll("[data-parallax]");
  if(!layers.length) return;
  let ticking = false;
  function update(){
    const y = window.scrollY;
    layers.forEach(layer => {
      const speed = parseFloat(layer.dataset.parallax) || 0.15;
      layer.style.transform = `translate3d(0, ${y * speed}px, 0)`;
    });
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if(!ticking){ requestAnimationFrame(update); ticking = true; }
  }, { passive:true });
  update();
}

// Cursor-follow soft glow on elements with [data-glow-cursor] (used on the
// hero). Purely decorative, ignored on touch devices.
function initCursorGlow(){
  const els = document.querySelectorAll("[data-glow-cursor]");
  if(!els.length || matchMedia("(hover:none)").matches) return;
  els.forEach(el => {
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initStagger();
  initReveal();
  initCountUp();
  initParallax();
  initCursorGlow();
});
